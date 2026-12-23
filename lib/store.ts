import type {
  AiLog,
  ClearanceRule,
  Product,
  ProductInput,
  Reservation,
  RoomProject,
  RoomRecommendation,
} from "./types";

export interface StoreData {
  products: Product[];
  rules: ClearanceRule[];
  projects: RoomProject[];
  recommendations: RoomRecommendation[];
  reservations: Reservation[];
  aiLogs: AiLog[];
}

export type ProjectInput = Omit<RoomProject, "created_at" | "updated_at">;
export type RecommendationInput = Omit<RoomRecommendation, "created_at">;
export type ReservationInput = Omit<Reservation, "created_at" | "updated_at">;
export type AiLogInput = Omit<AiLog, "created_at">;

export type VisualizationStatus = "pending" | "ready" | "failed" | "skipped";

export interface RecommendationLogInput {
  project_id: string | null;
  room_type: string;
  product_types: string[];
  length_cm: number;
  width_cm: number;
  height_cm: number;
  clearance_cm: number;
  style: string;
  budget_idr: number;
  recommendations: Array<{
    sku: string;
    product_id?: string;
    name: string;
    category: string;
    fit_status: boolean;
    fit_percent: number;
    ai_score: number;
    reason: string;
    eligible: boolean;
    within_budget?: boolean;
    product_type_priority?: number;
  }>;
  recommendation_skus: string[];
  fit_count: number;
  total_evaluated: number;
  fit_pass_rate: number;
  summary: string;
  engine: string;
  model: string;
  visualization_status?: VisualizationStatus;
  visualization_before_url?: string | null;
  visualization_after_url?: string | null;
  /** Original uploaded room photo URL (Supabase bucket room-photos). */
  room_photo_url?: string | null;
  /** AI-edited photo URL (Supabase bucket room-layouts). Nullable. */
  ai_visualization_url?: string | null;
  ai_visualization_status?: VisualizationStatus | null;
}

export interface RecommendationVisualizationPatch {
  status?: VisualizationStatus;
  before_url?: string | null;
  after_url?: string | null;
  room_photo_url?: string | null;
  ai_visualization_url?: string | null;
  ai_visualization_status?: VisualizationStatus | null;
}

export interface DataStore {
  readonly backend: "local" | "supabase";
  listProducts(): Promise<Product[]>;
  getProductById(id: string): Promise<Product | null>;
  getProductBySku(sku: string): Promise<Product | null>;
  createProduct(product: Product): Promise<Product>;
  updateProduct(id: string, patch: Partial<ProductInput & { updated_at: string }>): Promise<Product | null>;
  deleteProduct(id: string): Promise<boolean>;

  listRules(): Promise<ClearanceRule[]>;
  updateRule(
    id: string,
    patch: { front_clearance_cm: number; side_clearance_cm: number; notes: string; updated_at: string },
  ): Promise<ClearanceRule | null>;

  listProjects(): Promise<RoomProject[]>;
  getProject(id: string): Promise<RoomProject | null>;
  createProject(project: ProjectInput): Promise<RoomProject>;
  updateProject(
    id: string,
    patch: Partial<Pick<RoomProject, "recommendation_id" | "reservation_id" | "updated_at" | "name" | "room" | "fit_check">>,
  ): Promise<RoomProject | null>;

  listRecommendations(): Promise<RoomRecommendation[]>;
  getRecommendation(id: string): Promise<RoomRecommendation | null>;
  listRecommendationsByProject(projectId: string): Promise<RoomRecommendation[]>;
  createRecommendation(recommendation: RecommendationInput): Promise<RoomRecommendation>;

  listReservations(): Promise<Reservation[]>;
  getReservation(id: string): Promise<Reservation | null>;
  getReservationByCode(code: string): Promise<Reservation | null>;
  createReservation(reservation: ReservationInput): Promise<Reservation>;
  updateReservation(id: string, patch: Partial<Reservation>): Promise<Reservation | null>;

  listAiLogs(filter?: { project_id?: string; recommendation_id?: string }): Promise<AiLog[]>;
  createAiLog(log: AiLogInput): Promise<AiLog>;

  /** Optional Supabase-only audit helpers (local store simply omits them). */
  createRecommendationLog?(log: RecommendationLogInput): Promise<void>;
  updateRecommendationLogVisualization?(projectId: string, patch: RecommendationVisualizationPatch): Promise<void>;
}

function runtimeEnv(name: string): string {
  // Computed access keeps Next.js from inlining NEXT_PUBLIC_* at build time on
  // the server, so changing .env.local only needs a server restart.
  const env = process.env as Record<string, string | undefined>;
  return (env[name] ?? "").trim();
}

function looksLikeServiceRoleKey(key: string): boolean {
  if (!key) return false;
  // Legacy Supabase service_role JWT (three dot-separated segments) or new sb_secret_* key.
  if (key.startsWith("eyJ")) return key.split(".").length === 3 && key.length > 80;
  return key.startsWith("sb_secret_") && key.length > 20;
}

export interface SupabaseEnv {
  url: string;
  anonKey: string;
  serviceKey: string;
  configured: boolean;
}

export function getSupabaseEnv(): SupabaseEnv {
  const url = runtimeEnv("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = runtimeEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const serviceKey = runtimeEnv("SUPABASE_SERVICE_ROLE_KEY");
  const validUrl = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url);
  return {
    url: url.replace(/\/+$/, ""),
    anonKey,
    serviceKey,
    configured: Boolean(validUrl && looksLikeServiceRoleKey(serviceKey)),
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv().configured;
}

export async function getStore(): Promise<DataStore> {
  if (isSupabaseConfigured()) {
    const { SupabaseStore } = await import("./store-supabase");
    return new SupabaseStore();
  }
  const { LocalStore } = await import("./store-local");
  return LocalStore.getInstance();
}
