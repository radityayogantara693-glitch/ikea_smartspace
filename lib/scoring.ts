import { defaultRuleFor, evaluateProductFit } from "./fit-check";
import { formatIDR, formatNumber } from "./format";
import {
  filterProductsByProductTypes,
  getProductTypePriority,
  normalizeProductTypes,
  productMatchesProductTypes,
} from "./product-types";
import {
  explainRoomMatch,
  filterProductsForRoom,
  getRoomPolicy,
  isRecommendationEligible,
  type RoomPolicy,
} from "./room-categories";
import type {
  ClearanceRule,
  FitCheckResult,
  Product,
  RecommendationItem,
  RoomProfile,
  ScoreBreakdown,
} from "./types";

const STYLE_COMPATIBILITY: Record<string, string[]> = {
  Minimalis: ["Modern", "Scandinavian"],
  Modern: ["Minimalis", "Industrial"],
  Scandinavian: ["Minimalis", "Industrial"],
  Industrial: ["Modern", "Scandinavian"],
};

function sameText(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function scoreStyle(productStyle: string, roomStyle: string): { score: number; note: "exact" | "compatible" | "contrast" } {
  if (!roomStyle) return { score: 15, note: "compatible" };
  if (sameText(productStyle, roomStyle)) return { score: 25, note: "exact" };
  const compatible = STYLE_COMPATIBILITY[roomStyle] ?? [];
  if (compatible.some((s) => sameText(s, productStyle))) {
    return { score: 17, note: "compatible" };
  }
  return { score: 8, note: "contrast" };
}

export function scoreBudget(price: number, budget: number): number {
  if (!budget || budget <= 0) return 12;
  if (price <= budget) return 20;
  const ratio = price / budget;
  if (ratio <= 1.1) return 11;
  if (ratio <= 1.25) return 5;
  return 0;
}

export function scoreCategory(product: Product, room: RoomProfile): number {
  const selected = room.categories ?? [];
  if (selected.length > 0) {
    return selected.some((c) => sameText(c, product.category)) ? 15 : 2;
  }
  return product.room_types.some((t) => sameText(t, room.room_type)) ? 12 : 4;
}

export function scoreAvailability(stock: number): number {
  if (stock >= 3) return 10;
  if (stock >= 1) return 7;
  return 0;
}

function buildFitReason(
  product: Product,
  room: RoomProfile,
  fit: ReturnType<typeof evaluateProductFit>,
  breakdown: ScoreBreakdown,
  styleNote: "exact" | "compatible" | "contrast",
  withinBudget: boolean,
): string {
  if (!fit.fits) {
    const heightHint = fit.height_ok ? "" : " Pilih model yang lebih rendah atau periksa tinggi ruang.";
    return `Belum muat: ${fit.reasons.join(" ")}${heightHint} Coba kurangi clearance atau pilih ukuran yang lebih ringkas.`;
  }

  const orientation = fit.orientation === "rotated" ? " (diputar 90°)" : "";
  const lead = `${product.name} muat${orientation} untuk ${room.room_type}: butuh ${formatNumber(fit.required_width_cm)} × ${formatNumber(fit.required_depth_cm)} cm termasuk clearance, sisa ${formatNumber(fit.remaining_width_cm)} cm samping dan ${formatNumber(fit.remaining_depth_cm)} cm depan.`;
  const extras: string[] = [];

  if (styleNote === "exact") {
    extras.push("Gaya sejalan dengan tema ruang.");
  } else if (styleNote === "compatible") {
    extras.push(`Cocok dipadukan dengan tema ${room.style}.`);
  } else {
    extras.push(`Beda dari tema ${room.style}, cocok sebagai aksen kontras.`);
  }

  if (room.budget_idr > 0) {
    if (withinBudget) {
      extras.push("Harga masih di dalam anggaran.");
    } else {
      extras.push(`Harga ${formatIDR(product.price_idr)} di atas anggaran ${formatIDR(room.budget_idr)}.`);
    }
  }

  if (withinBudget && breakdown.category >= 12) {
    extras.push(`Sesuai kebutuhan ruang ${room.room_type}.`);
  }

  return `${lead} ${extras.join(" ")}`.trim();
}

export function scoreProduct(
  product: Product,
  room: RoomProfile,
  fitCheck: FitCheckResult,
  rules: ClearanceRule[],
): RecommendationItem {
  const roomMatch = explainRoomMatch(product, room.room_type);
  const rule = defaultRuleFor(product.category, rules);
  const fit = evaluateProductFit(product, fitCheck, rule);
  const withinBudget = !room.budget_idr || room.budget_idr <= 0 ? true : product.price_idr <= room.budget_idr;
  const productTypePriority = getProductTypePriority(product, room.product_types ?? [], room.room_type);
  const style = scoreStyle(product.style, room.style);
  const breakdown: ScoreBreakdown = {
    budget: scoreBudget(product.price_idr, room.budget_idr),
    style: style.score,
    dimension: fit.fits ? 30 : 0,
    category: roomMatch.allowed ? scoreCategory(product, room) : 0,
    availability: scoreAvailability(product.stock),
  };
  const rawScore =
    breakdown.budget + breakdown.style + breakdown.dimension + breakdown.category + breakdown.availability;
  const aiScore = roomMatch.allowed ? Math.max(0, Math.min(100, rawScore)) : 0;
  const eligible = roomMatch.allowed && fit.fits && withinBudget;

  return {
    sku: product.sku,
    product_id: product.id,
    name: product.name,
    category: product.category,
    style: product.style,
    color: product.color,
    price_idr: product.price_idr,
    stock: product.stock,
    width_cm: product.width_cm,
    depth_cm: product.depth_cm,
    height_cm: product.height_cm,
    fit_status: fit.fits,
    ai_score: aiScore,
    reason: roomMatch.allowed
      ? buildFitReason(product, room, fit, breakdown, style.note, withinBudget)
      : `Tidak direkomendasikan untuk ${room.room_type}: ${roomMatch.reason ?? "kategori tidak sesuai."}`,
    fit,
    score_breakdown: breakdown,
    room_allowed: roomMatch.allowed,
    room_roles: roomMatch.roles,
    within_budget: withinBudget,
    eligible,
    product_type_priority: productTypePriority,
  };
}

export function sortRecommendations(items: RecommendationItem[]): RecommendationItem[] {
  return [...items].sort((a, b) => {
    const aEligible = isRecommendationEligible(a);
    const bEligible = isRecommendationEligible(b);
    if (aEligible !== bEligible) return aEligible ? -1 : 1;
    // Optional Step-4 preference: matching product types rank first, but only
    // among items that already passed the room hard-filter & fit/budget checks.
    const aPriority = a.product_type_priority ?? 0;
    const bPriority = b.product_type_priority ?? 0;
    if (aPriority !== bPriority) return bPriority - aPriority;
    if (a.fit_status !== b.fit_status) return a.fit_status ? -1 : 1;
    if (b.ai_score !== a.ai_score) return b.ai_score - a.ai_score;
    if ((a.stock > 0) !== (b.stock > 0)) return a.stock > 0 ? -1 : 1;
    return a.price_idr - b.price_idr;
  });
}

function policySummary(policy: RoomPolicy | null, room: RoomProfile): string {
  if (!policy) return `jenis ruang ${room.room_type}`;
  return `${policy.roomType} (${policy.allowedRoleLabels.join(", ")})`;
}

export function buildLocalSummary(
  room: RoomProfile,
  fitCheck: FitCheckResult,
  items: RecommendationItem[],
): string {
  const policy = getRoomPolicy(room.room_type);
  const roomLabel = policy?.roomType ?? room.room_type;
  const sorted = sortRecommendations(items);
  const eligible = sorted.filter(isRecommendationEligible);
  const total = sorted.length;
  const focusTypes = normalizeProductTypes(room.product_types ?? []);
  const focusText = focusTypes.join(", ");
  const hasFocus = focusTypes.length > 0;

  if (total === 0) {
    if (hasFocus) {
      return `Tidak ada produk ${focusText} yang cocok untuk ${policySummary(policy, room)}. Tidak ada jenis produk lain yang diselipkan sebagai pengganti. Coba pilih Semua atau ubah jenis produk, ukuran, dan anggaran.`;
    }
    return `Belum ada furnitur di katalog yang sesuai untuk ${policySummary(policy, room)}. Tidak ada produk dari ruangan lain yang disarankan. Coba periksa katalog atau pilih jenis ruangan lain.`;
  }

  const fitsGeometry = sorted.filter((item) => item.fit_status).length;
  const aboveBudget = sorted.filter((item) => item.fit_status && item.within_budget === false).length;
  const tooBig = sorted.filter((item) => !item.fit_status).length;

  if (eligible.length === 0) {
    const reason =
      fitsGeometry === 0
        ? `Tidak ada yang lolos cek dimensi & clearance pada ruang bersih ${formatNumber(fitCheck.usable_width_cm)} × ${formatNumber(fitCheck.usable_depth_cm)} cm.`
        : aboveBudget > 0 && tooBig === 0
          ? `${aboveBudget} produk muat secara dimensi, tetapi semuanya di atas anggaran ${formatIDR(room.budget_idr)}.`
          : `${aboveBudget} muat tetapi di atas anggaran ${formatIDR(room.budget_idr)}, dan ${tooBig} lainnya belum muat secara dimensi.`;
    const subject = hasFocus ? `produk ${focusText} untuk ${roomLabel}` : `furnitur ${roomLabel}`;
    return `Tidak ada ${subject} yang cocok untuk ukuran dan anggaran ini. ${reason} Coba longgarkan anggaran, kurangi clearance, atau ubah filter jenis produk. Produk dari jenis atau ruangan lain tidak diselipkan.`;
  }

  const top = eligible[0];
  const budgetNote =
    room.budget_idr > 0
      ? `${eligible.length} produk muat dan masuk anggaran ${formatIDR(room.budget_idr)}.`
      : `${eligible.length} produk muat untuk ruangan ini.`;
  const focusNote = hasFocus ? `Semua kandidat sesuai jenis produk pilihan: ${focusText}.` : "";

  return `Dari ${total} furnitur yang sesuai untuk ${roomLabel}, ${budgetNote} ${top.name} memimpin dengan skor ${top.ai_score}/100 (ruang bersih ${formatNumber(fitCheck.usable_width_cm)} × ${formatNumber(fitCheck.usable_depth_cm)} cm, tinggi ${formatNumber(fitCheck.max_height_cm)} cm). ${focusNote} Kandidat dari ruangan atau jenis produk lain tidak diikutsertakan.`.replace(/\s+/g, " ").trim();
}

export interface LocalEngineResult {
  recommendations: RecommendationItem[];
  summary: string;
  /** Number of eligible items (room match + fit + budget). */
  fit_count: number;
  eligible_count: number;
  /** Number of catalog items that passed the Stage-1 room allowlist. */
  total_evaluated: number;
  room_matched_count: number;
  fit_pass_rate: number;
  room_type: string;
  allowed_categories: string[];
  product_types: string[];
  room_rule_version?: string;
}

/**
 * Deterministic engine pipeline:
 *   Stage 1 — hard-filter catalog to the selected room_type allowlist AND the
 *             selected product_types (empty/"Semua" = all types in the room).
 *   Stage 2 — fitEngine checks dimensions, clearance and budget.
 * Cross-room and cross-type products never enter the returned recommendations.
 */
export function buildLocalRecommendations(
  products: Product[],
  rules: ClearanceRule[],
  room: RoomProfile,
  fitCheck: FitCheckResult,
): LocalEngineResult {
  const policy = getRoomPolicy(room.room_type);
  const focusTypes = normalizeProductTypes(room.product_types ?? []);
  const roomProducts = filterProductsForRoom(products, room.room_type);
  // Hard-filter Stage 1: when specific product types are chosen, only those
  // types may proceed to fitEngine/AI/layout. No fallback to other types.
  const matchedProducts = filterProductsByProductTypes(roomProducts, focusTypes, policy?.roomType ?? room.room_type);
  const recommendations = sortRecommendations(
    matchedProducts.map((product) => scoreProduct(product, room, fitCheck, rules)),
  );
  const eligibleCount = recommendations.filter(isRecommendationEligible).length;
  const total = recommendations.length;
  return {
    recommendations,
    summary: buildLocalSummary(room, fitCheck, recommendations),
    fit_count: eligibleCount,
    eligible_count: eligibleCount,
    total_evaluated: total,
    room_matched_count: total,
    fit_pass_rate: total > 0 ? Math.round((eligibleCount / total) * 1000) / 10 : 0,
    room_type: policy?.roomType ?? room.room_type,
    allowed_categories: policy ? [...policy.allowedCategories] : [],
    product_types: focusTypes,
    room_rule_version: policy?.version,
  };
}

export interface SanitizedRecommendations {
  items: RecommendationItem[];
  removed: number;
  fit_count: number;
  total_evaluated: number;
  fit_pass_rate: number;
  summary: string;
}

/**
 * Defense-in-depth for stored or externally supplied items: drops every SKU
 * that is unknown or not allowed for the room, and recomputes Stage-2 flags
 * from the current catalog so stale/AI/cross-room items can never be shown.
 */
export function sanitizeRecommendationItems(
  items: RecommendationItem[],
  products: Product[],
  rules: ClearanceRule[],
  room: RoomProfile,
  fitCheck: FitCheckResult,
): SanitizedRecommendations {
  const productBySku = new Map(products.map((product) => [product.sku.trim().toUpperCase(), product]));
  const focusTypes = normalizeProductTypes(room.product_types ?? []);
  const kept: RecommendationItem[] = [];
  let removed = 0;

  for (const item of items) {
    const product = productBySku.get(String(item.sku || "").trim().toUpperCase());
    if (!product) {
      removed += 1;
      continue;
    }
    const roomMatch = explainRoomMatch(product, room.room_type);
    if (!roomMatch.allowed) {
      removed += 1;
      continue;
    }
    // Stage-1 strict product type guard: drop any item outside the selected
    // types, including items produced before this rule existed or by AI.
    if (focusTypes.length > 0 && !productMatchesProductTypes(product, focusTypes, room.room_type)) {
      removed += 1;
      continue;
    }
    const rule = defaultRuleFor(product.category, rules);
    const fit = evaluateProductFit(product, fitCheck, rule);
    const withinBudget = !room.budget_idr || room.budget_idr <= 0 ? true : product.price_idr <= room.budget_idr;
    const eligible = fit.fits && withinBudget;
    kept.push({
      ...item,
      product_id: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      style: product.style,
      color: product.color,
      price_idr: product.price_idr,
      stock: product.stock,
      width_cm: product.width_cm,
      depth_cm: product.depth_cm,
      height_cm: product.height_cm,
      fit_status: fit.fits,
      fit,
      room_allowed: true,
      room_roles: roomMatch.roles,
      within_budget: withinBudget,
      eligible,
      product_type_priority: getProductTypePriority(product, focusTypes, room.room_type),
      ai_score: eligible ? item.ai_score : Math.min(item.ai_score, 100),
    });
  }

  const sorted = sortRecommendations(kept);
  const eligibleCount = sorted.filter(isRecommendationEligible).length;
  const total = sorted.length;
  return {
    items: sorted,
    removed,
    fit_count: eligibleCount,
    total_evaluated: total,
    fit_pass_rate: total > 0 ? Math.round((eligibleCount / total) * 1000) / 10 : 0,
    summary: buildLocalSummary(room, fitCheck, sorted),
  };
}
