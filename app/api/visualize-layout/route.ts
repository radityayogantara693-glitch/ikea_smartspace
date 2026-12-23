import { NextResponse } from "next/server";
import { defaultRuleFor, evaluateProductFit, parseRoomInput, runFitCheck } from "@/lib/fit-check";
import { buildLayoutVisualization } from "@/lib/layout-visualization";
import { normalizeProductTypes, productMatchesProductTypes } from "@/lib/product-types";
import {
  getRoomPolicy,
  isProductAllowedForRoom,
  isRecommendationEligible,
  normalizeRoomType,
} from "@/lib/room-categories";
import { buildLocalRecommendations } from "@/lib/scoring";
import { getStore, isSupabaseConfigured } from "@/lib/store";
import { saveLayoutVisualization } from "@/lib/upload";
import type { LayoutItem, Product, RecommendationItem, RoomProfile, RoomRecommendation } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function num(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value.replace(",", ".").trim());
  return NaN;
}

function toLayoutItem(item: RecommendationItem): LayoutItem {
  return {
    sku: item.sku,
    product_id: item.product_id,
    name: item.name,
    category: item.category,
    style: item.style,
    width_cm: item.width_cm,
    depth_cm: item.depth_cm,
    height_cm: item.height_cm,
    fit_status: true,
    orientation: item.fit.orientation,
    placed_width_cm: item.fit.placed_width_cm,
    placed_depth_cm: item.fit.placed_depth_cm,
    required_width_cm: item.fit.required_width_cm,
    required_depth_cm: item.fit.required_depth_cm,
  };
}

interface RejectedItem {
  sku: string;
  reason: string;
}

/**
 * Stage 4 — Layout visualization.
 *
 * Only products that already pass Stage 1 (strict room allowlist), Stage 2
 * (dimensions + clearance + budget via fitEngine) and Stage 3 (eligible/ranked
 * recommendations) may be placed into the Before/After layout. Any cross-room,
 * unknown, over-budget, or non-fitting SKU sent by a caller is rejected.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Format permintaan tidak valid. Gunakan objek JSON." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid. Gunakan JSON." }, { status: 400 });
  }

  try {
    const store = await getStore();
    const limitRaw = Number(body.limit);
    const limit = Number.isInteger(limitRaw) ? Math.min(6, Math.max(1, limitRaw)) : 4;
    const activeSku = str(body.active_sku).toUpperCase();

    let roomInput: { length_cm: number; width_cm: number; height_cm: number; clearance_cm: number } | null = null;
    let roomType: ReturnType<typeof normalizeRoomType> = null;
    let budgetIdr: number | null = null;
    let roomName = "Ruang Visualisasi";
    let roomStyle = "Scandinavian";
    let productTypes: string[] = [];
    let storedRecommendation: RoomRecommendation | null = null;

    const projectId = str(body.project_id);
    if (projectId) {
      if (!UUID_PATTERN.test(projectId)) {
        return NextResponse.json({ error: "ID proyek tidak valid." }, { status: 422 });
      }
      const project = await store.getProject(projectId);
      if (!project) {
        return NextResponse.json({ error: "Proyek ruangan tidak ditemukan." }, { status: 404 });
      }
      const input = parseRoomInput({
        length_cm: project.room.length_cm,
        width_cm: project.room.width_cm,
        height_cm: project.room.height_cm,
        clearance_cm: project.room.clearance_cm,
      });
      if (!input.ok || !input.value) {
        return NextResponse.json({ error: "Ukuran ruangan pada proyek tidak valid.", errors: input.errors }, { status: 422 });
      }
      roomInput = input.value;
      roomType = normalizeRoomType(project.room.room_type);
      budgetIdr = Number.isFinite(project.room.budget_idr) && project.room.budget_idr > 0 ? project.room.budget_idr : null;
      roomName = project.name || project.room.name || roomName;
      roomStyle = project.room.style || roomStyle;
      productTypes = normalizeProductTypes(project.room.product_types ?? body.product_types);
      storedRecommendation = project.recommendation_id
        ? await store.getRecommendation(project.recommendation_id)
        : null;
      if (!storedRecommendation) {
        storedRecommendation = (await store.listRecommendationsByProject(project.id))[0] ?? null;
      }
    } else {
      const roomRaw =
        body.room && typeof body.room === "object" && !Array.isArray(body.room)
          ? (body.room as Record<string, unknown>)
          : body;
      const input = parseRoomInput(roomRaw);
      const normalized = normalizeRoomType(roomRaw.room_type);
      const errors: Record<string, string> = { ...input.errors };
      if (!normalized) {
        errors.room_type = "Jenis ruangan wajib diisi: Kamar Tidur, Ruang Tamu, Ruang Kerja, atau Dapur / Ruang Makan.";
      }
      if (Object.keys(errors).length > 0 || !input.value || !normalized) {
        return NextResponse.json({ error: "Data ruangan untuk visualisasi belum lengkap.", errors }, { status: 422 });
      }
      const budgetValue = num(roomRaw.budget_idr);
      if (roomRaw.budget_idr !== undefined && roomRaw.budget_idr !== null && roomRaw.budget_idr !== "") {
        if (!Number.isFinite(budgetValue) || budgetValue < 0) {
          return NextResponse.json({ errors: { budget_idr: "Anggaran tidak valid." } }, { status: 422 });
        }
        budgetIdr = budgetValue > 0 ? budgetValue : null;
      }
      roomInput = input.value;
      roomType = normalized;
      roomName = str(roomRaw.name) || roomName;
      roomStyle = str(roomRaw.style) || roomStyle;
      productTypes = normalizeProductTypes(roomRaw.product_types ?? body.product_types);
    }

    if (!roomType) {
      return NextResponse.json(
        { error: "Jenis ruangan tidak dikenal. Pilih Kamar Tidur, Ruang Tamu, Ruang Kerja, atau Dapur / Ruang Makan." },
        { status: 422 },
      );
    }
    const policy = getRoomPolicy(roomType)!;
    const fitCheck = runFitCheck(roomInput);

    const roomProfile: RoomProfile = {
      ...roomInput,
      name: roomName,
      room_type: policy.roomType,
      style: roomStyle,
      budget_idr: budgetIdr ?? 0,
      categories: [],
      product_types: productTypes,
    };

    const [products, rules] = await Promise.all([store.listProducts(), store.listRules()]);
    if (products.length === 0) {
      return NextResponse.json({ error: "Katalog furnitur masih kosong." }, { status: 409 });
    }

    const productBySku = new Map<string, Product>(products.map((product) => [product.sku.toUpperCase(), product]));
    const local = buildLocalRecommendations(products, rules, roomProfile, fitCheck);
    const eligibleBySku = new Map<string, RecommendationItem>();
    for (const item of local.recommendations) {
      if (isRecommendationEligible(item) && item.room_allowed !== false) {
        eligibleBySku.set(item.sku.toUpperCase(), item);
      }
    }

    // Determine requested order (explicit skus/recommendations) or fall back to
    // the deterministic Stage-3 eligible ranking.
    const hasBodySelection = Array.isArray(body.skus) || Array.isArray(body.recommendations);
    const hasExplicitSelection = hasBodySelection || Boolean(storedRecommendation);
    const requestedRaw: string[] = [];
    if (Array.isArray(body.skus)) {
      for (const entry of body.skus.slice(0, 40)) requestedRaw.push(str(entry).toUpperCase());
    }
    if (Array.isArray(body.recommendations)) {
      for (const entry of body.recommendations.slice(0, 40)) {
        if (typeof entry === "string") requestedRaw.push(entry.trim().toUpperCase());
        else if (entry && typeof entry === "object") {
          const sku = str((entry as Record<string, unknown>).sku).toUpperCase();
          if (sku) requestedRaw.push(sku);
        }
      }
    }
    if (!hasBodySelection && storedRecommendation) {
      for (const item of storedRecommendation.recommendations.slice(0, 40)) {
        if (item.sku) requestedRaw.push(item.sku.toUpperCase());
      }
    }
    const requestedSkus = Array.from(new Set(requestedRaw.filter(Boolean)));

    const rejected: RejectedItem[] = [];
    const rejectedSeen = new Set<string>();
    const reject = (sku: string, reason: string) => {
      const key = `${sku}:${reason}`;
      if (rejectedSeen.has(key) || rejected.length >= 30) return;
      rejectedSeen.add(key);
      rejected.push({ sku, reason });
    };

    const orderedEligible: RecommendationItem[] = [];
    if (hasExplicitSelection) {
      for (const sku of requestedSkus) {
        const product = productBySku.get(sku);
        if (!product) {
          reject(sku, "SKU tidak terdaftar di katalog.");
          continue;
        }
        const roomMatch = isProductAllowedForRoom(product, policy.roomType);
        if (!roomMatch) {
          reject(sku, `Tidak sesuai untuk ${policy.roomType}; produk lintas ruangan ditolak.`);
          continue;
        }
        if (productTypes.length > 0 && !productMatchesProductTypes(product, productTypes, policy.roomType)) {
          reject(sku, `Tidak sesuai jenis produk pilihan (${productTypes.join(", ")}).`);
          continue;
        }
        const rule = defaultRuleFor(product.category, rules);
        const fit = evaluateProductFit(product, fitCheck, rule);
        if (!fit.fits) {
          reject(sku, "Tidak lolos cek dimensi/clearance.");
          continue;
        }
        if (budgetIdr !== null && product.price_idr > budgetIdr) {
          reject(sku, "Harga di atas anggaran.");
          continue;
        }
        const eligible = eligibleBySku.get(sku);
        if (!eligible) {
          reject(sku, "Tidak lolos filter rekomendasi.");
          continue;
        }
        orderedEligible.push(eligible);
      }
    } else {
      for (const item of local.recommendations) {
        if (isRecommendationEligible(item) && item.room_allowed !== false) orderedEligible.push(item);
      }
    }

    // Bring the active/previewed SKU to the front so it is placed & highlighted.
    if (activeSku && orderedEligible.length > 1) {
      const index = orderedEligible.findIndex((item) => item.sku.toUpperCase() === activeSku);
      if (index > 0) {
        const [active] = orderedEligible.splice(index, 1);
        orderedEligible.unshift(active);
      }
    }

    const chosen = orderedEligible.slice(0, limit);
    const layoutCandidates = chosen.map(toLayoutItem);
    const highlightSku =
      activeSku && chosen.some((item) => item.sku.toUpperCase() === activeSku)
        ? chosen.find((item) => item.sku.toUpperCase() === activeSku)?.sku
        : chosen[0]?.sku;
    const visualization = buildLayoutVisualization({
      lengthCm: roomInput.length_cm,
      widthCm: roomInput.width_cm,
      clearanceCm: roomInput.clearance_cm,
      items: layoutCandidates,
      highlightSku,
      maxItems: limit,
    });

    const placedItems = visualization.after.items;
    const empty = placedItems.length === 0;

    // Stage-4 persistence: save the After SVG to Supabase Storage `room-layouts`
    // when configured, and record the URL/status in recommendation_logs.
    let visualizationStatus: "ready" | "failed" | "skipped" = "skipped";
    let visualizationAfterUrl: string | null = null;
    if (isSupabaseConfigured()) {
      const saved = await saveLayoutVisualization(visualization.after.svg);
      if (saved?.url) {
        visualizationStatus = "ready";
        visualizationAfterUrl = saved.url;
      } else {
        visualizationStatus = "failed";
      }
    }
    if (projectId && store.updateRecommendationLogVisualization) {
      try {
        await store.updateRecommendationLogVisualization(projectId, {
          status: visualizationStatus,
          before_url: null,
          after_url: visualizationAfterUrl,
        });
      } catch (logError) {
        console.error("[api/visualize-layout] Gagal memperbarui recommendation_logs:", logError);
      }
    }
    const message = empty
      ? hasExplicitSelection
        ? "Tidak ada produk yang lolos Tahap 1–3 untuk ditempatkan pada tata letak."
        : productTypes.length > 0
          ? `Tidak ada produk ${productTypes.join(", ")} untuk ${policy.roomType} yang cocok dengan ukuran${budgetIdr ? ` dan anggaran ${budgetIdr}` : ""} untuk divisualisasikan. Jenis produk atau ruangan lain tidak ditempatkan.`
          : `Belum ada furnitur ${policy.roomType} yang cocok dengan ukuran${budgetIdr ? ` dan anggaran ${budgetIdr}` : ""} untuk divisualisasikan. Produk dari ruangan lain tidak ditempatkan.`
      : `Menempatkan ${placedItems.length} produk ${productTypes.length > 0 ? productTypes.join(", ") : policy.roomType} yang sudah lolos filter ruangan, jenis produk, dimensi/clearance, dan anggaran.`;

    return NextResponse.json({
      ok: true,
      stage: "visualize-layout",
      room_type: policy.roomType,
      room_rule_version: policy.version,
      allowed_categories: [...policy.allowedCategories],
      allowed_roles: [...policy.allowedRoles],
      budget_idr: budgetIdr,
      product_types: productTypes,
      fit_check: fitCheck,
      layout_items: placedItems,
      placements: visualization.placements,
      before: visualization.before,
      after: visualization.after,
      visualization_status: visualizationStatus,
      visualization_after_url: visualizationAfterUrl,
      rejected,
      empty,
      message,
    });
  } catch (error) {
    console.error("[api/visualize-layout]", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyiapkan visualisasi tata letak. Coba lagi." },
      { status: 500 },
    );
  }
}
