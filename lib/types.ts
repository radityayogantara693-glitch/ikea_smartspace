export type Role = "customer" | "admin";

export const STYLES = ["Minimalis", "Modern", "Scandinavian", "Industrial"] as const;
export type StyleName = (typeof STYLES)[number];

export const ROOM_TYPES = ["Kamar Tidur", "Ruang Tamu", "Ruang Kerja", "Dapur"] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export const CATEGORIES = [
  "Sofa",
  "Kursi",
  "Meja Kopi",
  "Rak Buku",
  "Penyimpanan",
  "Meja Kerja",
  "Tempat Tidur",
  "Lemari",
  "Meja Makan",
  "TV Bench",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const RESERVATION_STATUSES = [
  "pending",
  "confirmed",
  "ready_for_pickup",
  "completed",
  "cancelled",
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const PICKUP_STORES = [
  "IKEA Alam Sutera",
  "IKEA Jakarta Garden City",
  "IKEA Sentul City",
  "IKEA Kota Baru Parahyangan",
] as const;

export type Confidence = "high" | "medium" | "low";

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: Category | string;
  style: StyleName | string;
  width_cm: number;
  depth_cm: number;
  height_cm: number;
  price_idr: number;
  stock: number;
  description: string;
  color: string;
  room_types: string[];
  created_at: string;
  updated_at: string;
}

export type ProductInput = Omit<Product, "id" | "created_at" | "updated_at">;

export interface ClearanceRule {
  id: string;
  category: Category | string;
  front_clearance_cm: number;
  side_clearance_cm: number;
  notes: string;
  updated_at: string;
}

export interface FitCheckInput {
  length_cm: number;
  width_cm: number;
  height_cm: number;
  clearance_cm: number;
}

export interface FitCheckResult {
  room_area_cm2: number;
  usable_width_cm: number;
  usable_depth_cm: number;
  max_height_cm: number;
  extracted_notes: string;
  confidence: Confidence;
}

export interface ExtractedDimensions {
  length_cm?: number;
  width_cm?: number;
  height_cm?: number;
  clearance_cm?: number;
}

export interface FitCheckResponse extends FitCheckResult {
  usable_area_cm2: number;
  layout_image_url?: string;
  extracted_dimensions?: ExtractedDimensions;
  extraction_source?: "vision" | "manual" | "none";
}

export interface ProductFitDetail {
  fits: boolean;
  orientation: "as-is" | "rotated" | null;
  placed_width_cm: number;
  placed_depth_cm: number;
  required_width_cm: number;
  required_depth_cm: number;
  remaining_width_cm: number;
  remaining_depth_cm: number;
  front_clearance_cm: number;
  side_clearance_cm: number;
  height_ok: boolean;
  reasons: string[];
  width_ok: boolean;
  depth_ok: boolean;
}

export interface ScoreBreakdown {
  budget: number;
  style: number;
  dimension: number;
  category: number;
  availability: number;
}

export interface RecommendationItem {
  sku: string;
  product_id?: string;
  name: string;
  category: string;
  style: string;
  color: string;
  price_idr: number;
  stock: number;
  width_cm: number;
  depth_cm: number;
  height_cm: number;
  fit_status: boolean;
  ai_score: number;
  reason: string;
  fit: ProductFitDetail;
  score_breakdown: ScoreBreakdown;
  /** Strict room-policy flags (Stage 1–2). Optional for legacy stored rows. */
  room_allowed?: boolean;
  room_roles?: string[];
  within_budget?: boolean;
  eligible?: boolean;
  /** Ranking priority for the optional "Jenis produk" preference (2 direct, 1 alias/role, 0 none). */
  product_type_priority?: number;
  engine_note?: string;
}

export interface LayoutItem {
  sku: string;
  product_id?: string;
  name: string;
  category: string;
  style?: string;
  width_cm: number;
  depth_cm: number;
  height_cm?: number;
  fit_status?: boolean;
  orientation?: "as-is" | "rotated" | null;
  placed_width_cm: number;
  placed_depth_cm: number;
  required_width_cm?: number;
  required_depth_cm?: number;
}

export interface RoomProfile extends FitCheckInput {
  name: string;
  room_type: string;
  style: string;
  budget_idr: number;
  categories: string[];
  /** Optional product-type focus from Step 4 (e.g. ["Kursi", "Meja"]). */
  product_types?: string[];
  layout_image_url?: string;
  extracted_notes?: string;
  confidence?: Confidence;
}

export interface RoomRecommendation {
  id: string;
  project_id: string;
  room: RoomProfile;
  fit_check: FitCheckResult;
  recommendations: RecommendationItem[];
  summary: string;
  fit_pass_rate: number;
  fit_count: number;
  total_evaluated: number;
  engine: "llm" | "deterministic";
  model: string;
  created_at: string;
}

export interface RoomProject {
  id: string;
  name: string;
  customer_name: string;
  room: RoomProfile;
  fit_check: FitCheckResult;
  recommendation_id?: string | null;
  reservation_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecommendResultData {
  projectId: string;
  projectName: string;
  customerName: string;
  createdAt: string;
  room: RoomProfile;
  fitCheck: FitCheckResult;
  recommendations: RecommendationItem[];
  summary: string;
  fitCount: number;
  totalEvaluated: number;
  fitPassRate: number;
  engine: string;
  model: string;
}

export interface ReservationItem {
  sku: string;
  name: string;
  qty: number;
  price_idr: number;
}

export interface TimelineEntry {
  status: ReservationStatus;
  note: string;
  at: string;
}

export interface Reservation {
  id: string;
  code: string;
  project_id: string;
  project_name?: string;
  customer_name: string;
  phone: string;
  pickup_store: string;
  pickup_date: string;
  items: ReservationItem[];
  total_idr: number;
  status: ReservationStatus;
  admin_note: string;
  timeline: TimelineEntry[];
  created_at: string;
  updated_at: string;
}

export interface AiLog {
  id: string;
  project_id: string;
  recommendation_id: string;
  engine: string;
  model: string;
  latency_ms: number;
  output_summary: string;
  raw_response?: unknown;
  created_at: string;
}

export interface SessionPayload {
  role: Role;
  exp: number;
  name?: string;
  email?: string;
}

export const STATUS_LABELS: Record<ReservationStatus, string> = {
  pending: "Menunggu konfirmasi",
  confirmed: "Dikonfirmasi",
  ready_for_pickup: "Siap diambil",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const STATUS_SHORT_LABELS: Record<ReservationStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  ready_for_pickup: "Ready for pickup",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ALLOWED_TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  pending: ["pending", "confirmed", "cancelled"],
  confirmed: ["confirmed", "ready_for_pickup", "cancelled"],
  ready_for_pickup: ["ready_for_pickup", "completed", "cancelled"],
  completed: ["completed"],
  cancelled: ["cancelled"],
};
