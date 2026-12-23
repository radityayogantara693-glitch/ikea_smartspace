import type {
  ClearanceRule,
  FitCheckInput,
  FitCheckResult,
  Product,
  ProductFitDetail,
  RoomProfile,
} from "./types";

export const ROOM_LIMITS = {
  length: { min: 100, max: 2000 },
  width: { min: 100, max: 2000 },
  height: { min: 150, max: 600 },
  clearance: { min: 0, max: 300 },
} as const;

export const MIN_USABLE_CM = 100;

type NumberLike = number | string | null | undefined;

function toNumber(value: NumberLike): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const normalized = value.replace(",", ".").trim();
    if (!normalized) return NaN;
    return Number(normalized);
  }
  return NaN;
}

export interface RoomInputErrors {
  length_cm?: string;
  width_cm?: string;
  height_cm?: string;
  clearance_cm?: string;
  form?: string;
}

export interface RoomInputResult {
  ok: boolean;
  errors: RoomInputErrors;
  value?: FitCheckInput;
}

export function parseRoomInput(raw: Record<string, unknown>): RoomInputResult {
  const errors: RoomInputErrors = {};
  const length = toNumber(raw.length_cm as NumberLike);
  const width = toNumber(raw.width_cm as NumberLike);
  const height = toNumber(raw.height_cm as NumberLike);
  const clearance = toNumber(raw.clearance_cm as NumberLike);

  if (!Number.isFinite(length) || length < ROOM_LIMITS.length.min || length > ROOM_LIMITS.length.max) {
    errors.length_cm = `Panjang harus ${ROOM_LIMITS.length.min}–${ROOM_LIMITS.length.max} cm.`;
  }
  if (!Number.isFinite(width) || width < ROOM_LIMITS.width.min || width > ROOM_LIMITS.width.max) {
    errors.width_cm = `Lebar harus ${ROOM_LIMITS.width.min}–${ROOM_LIMITS.width.max} cm.`;
  }
  if (!Number.isFinite(height) || height < ROOM_LIMITS.height.min || height > ROOM_LIMITS.height.max) {
    errors.height_cm = `Tinggi harus ${ROOM_LIMITS.height.min}–${ROOM_LIMITS.height.max} cm.`;
  }
  if (
    !Number.isFinite(clearance) ||
    clearance < ROOM_LIMITS.clearance.min ||
    clearance > ROOM_LIMITS.clearance.max
  ) {
    errors.clearance_cm = `Clearance harus ${ROOM_LIMITS.clearance.min}–${ROOM_LIMITS.clearance.max} cm.`;
  }

  if (!errors.length_cm && !errors.width_cm && !errors.clearance_cm) {
    if (length - 2 * clearance < MIN_USABLE_CM) {
      errors.clearance_cm = `Dengan clearance ${clearance} cm, lebar bersih ruang kurang dari ${MIN_USABLE_CM} cm.`;
    } else if (width - 2 * clearance < MIN_USABLE_CM) {
      errors.clearance_cm = `Dengan clearance ${clearance} cm, kedalaman bersih ruang kurang dari ${MIN_USABLE_CM} cm.`;
    }
  }

  const ok = Object.keys(errors).length === 0;
  if (!ok) return { ok: false, errors };

  return {
    ok: true,
    errors: {},
    value: {
      length_cm: Math.round(length),
      width_cm: Math.round(width),
      height_cm: Math.round(height),
      clearance_cm: Math.round(clearance),
    },
  };
}

/**
 * Deterministic geometry. Room "length" maps to usable width and room "width"
 * maps to usable depth. Clearance is subtracted from both sides of each axis.
 */
export function runFitCheck(input: FitCheckInput): FitCheckResult {
  const usableWidth = Math.max(0, input.length_cm - 2 * input.clearance_cm);
  const usableDepth = Math.max(0, input.width_cm - 2 * input.clearance_cm);
  return {
    room_area_cm2: input.length_cm * input.width_cm,
    usable_width_cm: usableWidth,
    usable_depth_cm: usableDepth,
    max_height_cm: input.height_cm,
    extracted_notes: "",
    confidence: "high",
  };
}

export function defaultRuleFor(category: string, rules: ClearanceRule[]): ClearanceRule {
  const found = rules.find((r) => r.category.toLowerCase() === category.toLowerCase());
  if (found) return found;
  const fallback = rules.find((r) => r.category.toLowerCase() === "penyimpanan");
  return (
    fallback ?? {
      id: "fallback",
      category,
      front_clearance_cm: 45,
      side_clearance_cm: 5,
      notes: "Aturan bawaan untuk kategori tanpa aturan khusus.",
      updated_at: new Date(0).toISOString(),
    }
  );
}

interface OrientationAttempt {
  orientation: "as-is" | "rotated";
  requiredWidth: number;
  requiredDepth: number;
  placedWidth: number;
  placedDepth: number;
  widthOk: boolean;
  depthOk: boolean;
  deficit: number;
}

export function evaluateProductFit(
  product: Pick<Product, "width_cm" | "depth_cm" | "height_cm">,
  fitCheck: Pick<FitCheckResult, "usable_width_cm" | "usable_depth_cm" | "max_height_cm">,
  rule: Pick<ClearanceRule, "front_clearance_cm" | "side_clearance_cm">,
): ProductFitDetail {
  const front = Math.max(0, rule.front_clearance_cm);
  const side = Math.max(0, rule.side_clearance_cm);
  const heightOk = product.height_cm <= fitCheck.max_height_cm;

  const rawAttempts: OrientationAttempt[] = [
    {
      orientation: "as-is",
      placedWidth: product.width_cm,
      placedDepth: product.depth_cm,
      requiredWidth: product.width_cm + 2 * side,
      requiredDepth: product.depth_cm + front,
      widthOk: product.width_cm + 2 * side <= fitCheck.usable_width_cm,
      depthOk: product.depth_cm + front <= fitCheck.usable_depth_cm,
      deficit: 0,
    },
    {
      orientation: "rotated",
      placedWidth: product.depth_cm,
      placedDepth: product.width_cm,
      requiredWidth: product.depth_cm + 2 * side,
      requiredDepth: product.width_cm + front,
      widthOk: product.depth_cm + 2 * side <= fitCheck.usable_width_cm,
      depthOk: product.width_cm + front <= fitCheck.usable_depth_cm,
      deficit: 0,
    },
  ];
  const attempts: OrientationAttempt[] = rawAttempts.map((a) => ({
    ...a,
    deficit:
      Math.max(0, a.requiredWidth - fitCheck.usable_width_cm) +
      Math.max(0, a.requiredDepth - fitCheck.usable_depth_cm),
  }));

  const passing = attempts.find((a) => a.widthOk && a.depthOk && heightOk);
  const best = passing ?? [...attempts].sort((a, b) => a.deficit - b.deficit)[0];
  const fits = Boolean(passing);

  const reasons: string[] = [];
  if (!heightOk) {
    reasons.push(
      `Tinggi ${product.height_cm} cm melebihi tinggi ruang ${fitCheck.max_height_cm} cm.`,
    );
  }
  if (!best.widthOk) {
    reasons.push(
      `Lebar terpakai ${Math.round(best.requiredWidth)} cm (termasuk celah samping ${side} cm di kedua sisi) melebihi lebar bersih ${Math.round(fitCheck.usable_width_cm)} cm.`,
    );
  }
  if (!best.depthOk) {
    reasons.push(
      `Kedalaman terpakai ${Math.round(best.requiredDepth)} cm (termasuk ruang depan ${front} cm) melebihi kedalaman bersih ${Math.round(fitCheck.usable_depth_cm)} cm.`,
    );
  }

  const remainingWidth = fitCheck.usable_width_cm - best.requiredWidth;
  const remainingDepth = fitCheck.usable_depth_cm - best.requiredDepth;

  return {
    fits,
    orientation: fits ? best.orientation : null,
    placed_width_cm: best.placedWidth,
    placed_depth_cm: best.placedDepth,
    required_width_cm: Math.round(best.requiredWidth),
    required_depth_cm: Math.round(best.requiredDepth),
    remaining_width_cm: Math.round(remainingWidth),
    remaining_depth_cm: Math.round(remainingDepth),
    front_clearance_cm: front,
    side_clearance_cm: side,
    height_ok: heightOk,
    width_ok: fits ? true : best.widthOk,
    depth_ok: fits ? true : best.depthOk,
    reasons,
  };
}

export function roomProfileFromInput(
  input: FitCheckInput,
  extra: Partial<RoomProfile> = {},
): RoomProfile {
  return {
    ...input,
    name: extra.name?.trim() || "Ruang Baru",
    room_type: extra.room_type || "Ruang Tamu",
    style: extra.style || "Skandinavia",
    budget_idr: extra.budget_idr ?? 5_000_000,
    categories: extra.categories ?? [],
    layout_image_url: extra.layout_image_url,
    extracted_notes: extra.extracted_notes,
    confidence: extra.confidence ?? "high",
  };
}

export function usableArea(fitCheck: FitCheckResult): number {
  return fitCheck.usable_width_cm * fitCheck.usable_depth_cm;
}
