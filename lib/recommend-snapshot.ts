import { normalizeProductTypes } from "./product-types";
import type { LayoutItem, RecommendResultData } from "./types";

/**
 * Per-tab snapshot of the last recommendation result. Stored in sessionStorage
 * so returning from a product detail page (or reloading /recommend) restores
 * the full result without re-filling the wizard. Falls back silently when
 * storage is empty, blocked, or contains malformed data.
 */
export const RECOMMEND_SNAPSHOT_KEY = "smartspace_last_recommendation_v1";
export const RECOMMEND_SNAPSHOT_VERSION = 1;

export interface SnapshotInput {
  room_type: string;
  style: string;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  clearance_cm: number;
  budget_idr: number;
  plan_name: string;
  product_types: string[];
}

export interface SnapshotVisualization {
  before_url?: string;
  after_url?: string;
  active_sku?: string;
  layout_items?: LayoutItem[];
  /** Uploaded original room photo URL (only present when the user uploaded one). */
  ai_photo_before_url?: string;
  /** AI-edited room photo URL (only present when the user uploaded one). */
  ai_photo_url?: string;
  /** True when ai_photo_url was produced by the local staging fallback. */
  ai_photo_fallback?: boolean;
  /** Products actually staged in the generated image (for the legend below the image). */
  ai_photo_products?: Array<{ sku: string; name: string }>;
  /** Products that could not be staged; they remain in the recommendation list. */
  ai_photo_unplaced?: Array<{ sku: string; name: string; reason?: string }>;
}

export interface RecommendationSnapshot {
  version: typeof RECOMMEND_SNAPSHOT_VERSION;
  saved_at: string;
  input: SnapshotInput;
  result: RecommendResultData;
  visualization: SnapshotVisualization | null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isValidRecommendSnapshot(value: unknown): value is RecommendationSnapshot {
  if (!value || typeof value !== "object") return false;
  const snapshot = value as Partial<RecommendationSnapshot>;
  if (snapshot.version !== RECOMMEND_SNAPSHOT_VERSION) return false;
  const input = snapshot.input as Partial<SnapshotInput> | undefined;
  const result = snapshot.result as Partial<RecommendResultData> | undefined;
  if (!input || !result) return false;
  if (
    typeof input.room_type !== "string" ||
    typeof input.style !== "string" ||
    !isFiniteNumber(input.length_cm) ||
    !isFiniteNumber(input.width_cm) ||
    !isFiniteNumber(input.height_cm) ||
    !isFiniteNumber(input.clearance_cm) ||
    !isFiniteNumber(input.budget_idr)
  ) {
    return false;
  }
  if (typeof result.projectId !== "string" || !result.projectId) return false;
  if (input.product_types !== undefined && !Array.isArray(input.product_types)) return false;
  if (!result.room || !result.fitCheck) return false;
  if (!Array.isArray(result.recommendations)) return false;
  if (typeof result.summary !== "string") return false;
  if (
    !isFiniteNumber(result.room.length_cm) ||
    !isFiniteNumber(result.room.width_cm) ||
    !isFiniteNumber(result.room.height_cm) ||
    !isFiniteNumber(result.room.clearance_cm)
  ) {
    return false;
  }
  return true;
}

export function buildSnapshotInput(result: RecommendResultData): SnapshotInput {
  return {
    room_type: result.room.room_type,
    style: result.room.style,
    length_cm: Math.round(result.room.length_cm),
    width_cm: Math.round(result.room.width_cm),
    height_cm: Math.round(result.room.height_cm),
    clearance_cm: Math.round(result.room.clearance_cm),
    budget_idr: Math.round(result.room.budget_idr || 0),
    plan_name: result.projectName || result.room.name || "",
    product_types: normalizeProductTypes(result.room.product_types ?? []),
  };
}

export function createRecommendSnapshot(
  result: RecommendResultData,
  visualization: SnapshotVisualization | null = null,
): RecommendationSnapshot {
  return {
    version: RECOMMEND_SNAPSHOT_VERSION,
    saved_at: new Date().toISOString(),
    input: buildSnapshotInput(result),
    result,
    visualization,
  };
}

export function readRecommendSnapshot(): RecommendationSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(RECOMMEND_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isValidRecommendSnapshot(parsed)) {
      window.sessionStorage.removeItem(RECOMMEND_SNAPSHOT_KEY);
      return null;
    }
    return parsed;
  } catch {
    // Malformed JSON or blocked storage: clear bad data and fall back safely.
    try {
      window.sessionStorage.removeItem(RECOMMEND_SNAPSHOT_KEY);
    } catch {
      // Ignore storage access errors.
    }
    return null;
  }
}

export function writeRecommendSnapshot(snapshot: RecommendationSnapshot): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.sessionStorage.setItem(RECOMMEND_SNAPSHOT_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    // Private mode / quota exceeded: the page still works without persistence.
    return false;
  }
}

export function saveRecommendSnapshot(
  result: RecommendResultData,
  visualization: SnapshotVisualization | null = null,
): RecommendationSnapshot {
  const snapshot = createRecommendSnapshot(result, visualization);
  writeRecommendSnapshot(snapshot);
  return snapshot;
}

/** Keeps an existing visualization when re-saving the same project result. */
export function saveRecommendResultPreservingVisualization(result: RecommendResultData): RecommendationSnapshot {
  const existing = readRecommendSnapshot();
  const visualization =
    existing && existing.result.projectId === result.projectId ? existing.visualization : null;
  return saveRecommendSnapshot(result, visualization);
}

/**
 * Merges a visualization patch into the snapshot so the Stage-4 Before/After
 * SVGs and the conditional AI photo result never overwrite each other.
 */
export function updateRecommendSnapshotVisualization(
  projectId: string,
  patch: Partial<SnapshotVisualization>,
): RecommendationSnapshot | null {
  const current = readRecommendSnapshot();
  if (!current || current.result.projectId !== projectId) return null;
  const next: RecommendationSnapshot = {
    ...current,
    saved_at: new Date().toISOString(),
    visualization: { ...(current.visualization ?? {}), ...patch },
  };
  writeRecommendSnapshot(next);
  return next;
}

export function clearRecommendSnapshot(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(RECOMMEND_SNAPSHOT_KEY);
  } catch {
    // Storage unavailable — nothing to clear.
  }
}

/** Converts the Stage-4 server SVG into a self-contained data URL for snapshots. */
export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
