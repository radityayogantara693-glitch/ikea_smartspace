import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./store";
import type {
  AiLogInput,
  DataStore,
  ProjectInput,
  RecommendationInput,
  RecommendationLogInput,
  RecommendationVisualizationPatch,
  ReservationInput,
} from "./store";
import type { AiLog, ClearanceRule, Product, ProductInput, Reservation, RoomProject, RoomRecommendation } from "./types";

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  product_type: string;
  allowed_rooms: string[] | null;
  style: string;
  price_idr: number | string;
  width_cm: number;
  depth_cm: number;
  height_cm: number;
  description: string;
  color: string;
  created_at: string;
  updated_at: string;
}

/** Maps the new `products` schema (product_type/allowed_rooms, no stock) to the app Product shape. */
function mapProductRow(row: ProductRow): Product {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.product_type,
    style: row.style,
    width_cm: row.width_cm,
    depth_cm: row.depth_cm,
    height_cm: row.height_cm,
    price_idr: Number(row.price_idr),
    // Stock is intentionally not stored in Supabase (no stock feature); keep a
    // positive compatibility value for the local scoring availability helper.
    stock: 10,
    description: row.description ?? "",
    color: row.color ?? "Netral",
    room_types: Array.isArray(row.allowed_rooms) ? row.allowed_rooms : [],
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapProductPatch(patch: Partial<ProductInput & { updated_at: string }>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (patch.sku !== undefined) row.sku = patch.sku;
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.category !== undefined) row.product_type = patch.category;
  if (patch.style !== undefined) row.style = patch.style;
  if (patch.width_cm !== undefined) row.width_cm = patch.width_cm;
  if (patch.depth_cm !== undefined) row.depth_cm = patch.depth_cm;
  if (patch.height_cm !== undefined) row.height_cm = patch.height_cm;
  if (patch.price_idr !== undefined) row.price_idr = patch.price_idr;
  if (patch.description !== undefined) row.description = patch.description;
  if (patch.color !== undefined) row.color = patch.color;
  if (patch.room_types !== undefined) row.allowed_rooms = patch.room_types;
  if (patch.updated_at !== undefined) row.updated_at = patch.updated_at;
  // `stock` is deliberately ignored: the Supabase products table has no stock column.
  return row;
}

type DbResult<T> = { data: T | null; error: { message: string } | null };

function unwrap<T>(result: DbResult<T>, context: string): T {
  if (result.error) {
    throw new Error(`Supabase (${context}): ${result.error.message}`);
  }
  return result.data as T;
}

interface ReservationRow extends Omit<Reservation, "project_name"> {
  project_name?: string;
}

/**
 * Supabase-backed store. Uses the service-role key and must only ever be
 * imported from server-side modules (API routes, Server Components).
 */
export class SupabaseStore implements DataStore {
  readonly backend = "supabase" as const;
  private client: SupabaseClient;

  constructor() {
    const { url, serviceKey, configured } = getSupabaseEnv();
    if (!configured || !url || !serviceKey) throw new Error("Supabase belum dikonfigurasi dengan kredensial yang valid.");
    this.client = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async listProducts(): Promise<Product[]> {
    const result = await this.client.from("products").select("*").order("product_type").order("name");
    const rows = (unwrap(result, "listProducts") as ProductRow[] | null) ?? [];
    return rows.map(mapProductRow);
  }

  async getProductById(id: string): Promise<Product | null> {
    const result = await this.client.from("products").select("*").eq("id", id).maybeSingle();
    const row = unwrap(result, "getProductById") as ProductRow | null;
    return row ? mapProductRow(row) : null;
  }

  async getProductBySku(sku: string): Promise<Product | null> {
    const result = await this.client.from("products").select("*").ilike("sku", sku).maybeSingle();
    const row = unwrap(result, "getProductBySku") as ProductRow | null;
    return row ? mapProductRow(row) : null;
  }

  async createProduct(product: Product): Promise<Product> {
    const rules = await this.listRules().catch(() => [] as ClearanceRule[]);
    const rule = rules.find((item) => item.category.toLowerCase() === product.category.toLowerCase());
    const row = {
      ...mapProductPatch(product),
      front_clearance_cm: rule?.front_clearance_cm ?? 45,
      side_clearance_cm: rule?.side_clearance_cm ?? 5,
      clearance_notes: rule?.notes ?? "Aturan clearance bawaan kategori.",
    };
    const result = await this.client.from("products").insert(row).select("*").single();
    const created = unwrap(result, "createProduct") as ProductRow;
    return mapProductRow(created);
  }

  async updateProduct(id: string, patch: Partial<ProductInput & { updated_at: string }>): Promise<Product | null> {
    const result = await this.client
      .from("products")
      .update(mapProductPatch(patch))
      .eq("id", id)
      .select("*")
      .maybeSingle();
    const row = unwrap(result, "updateProduct") as ProductRow | null;
    return row ? mapProductRow(row) : null;
  }

  async deleteProduct(id: string): Promise<boolean> {
    const result = await this.client.from("products").delete().eq("id", id).select("id");
    const rows = unwrap(result, "deleteProduct") as Array<{ id: string }> | null;
    return (rows?.length ?? 0) > 0;
  }

  async listRules(): Promise<ClearanceRule[]> {
    const result = await this.client.from("clearance_rules").select("*").order("category");
    return unwrap(result, "listRules") as ClearanceRule[];
  }

  async updateRule(
    id: string,
    patch: { front_clearance_cm: number; side_clearance_cm: number; notes: string; updated_at: string },
  ): Promise<ClearanceRule | null> {
    const result = await this.client.from("clearance_rules").update(patch).eq("id", id).select("*").maybeSingle();
    return unwrap(result, "updateRule") as ClearanceRule | null;
  }

  private async attachProjectNames(rows: ReservationRow[] | null): Promise<Reservation[]> {
    if (!rows || rows.length === 0) return [];
    const projectIds = Array.from(new Set(rows.map((r) => r.project_id)));
    const projects = await this.client.from("room_projects").select("id,name").in("id", projectIds);
    const projectRows = (unwrap(projects, "attachProjectNames") as Array<{ id: string; name: string }> | null) ?? [];
    const names = new Map(projectRows.map((p) => [p.id, p.name]));
    return rows.map((row) => ({ ...row, project_name: names.get(row.project_id) ?? "Proyek ruangan" })) as Reservation[];
  }

  async listProjects(): Promise<RoomProject[]> {
    const result = await this.client.from("room_projects").select("*").order("created_at", { ascending: false });
    return unwrap(result, "listProjects") as RoomProject[];
  }

  async getProject(id: string): Promise<RoomProject | null> {
    const result = await this.client.from("room_projects").select("*").eq("id", id).maybeSingle();
    return unwrap(result, "getProject") as RoomProject | null;
  }

  async createProject(project: ProjectInput): Promise<RoomProject> {
    const now = new Date().toISOString();
    const result = await this.client
      .from("room_projects")
      .insert({ ...project, created_at: now, updated_at: now })
      .select("*")
      .single();
    return unwrap(result, "createProject") as RoomProject;
  }

  async updateProject(
    id: string,
    patch: Partial<Pick<RoomProject, "recommendation_id" | "reservation_id" | "updated_at" | "name" | "room" | "fit_check">>,
  ): Promise<RoomProject | null> {
    const result = await this.client.from("room_projects").update(patch).eq("id", id).select("*").maybeSingle();
    return unwrap(result, "updateProject") as RoomProject | null;
  }

  async listRecommendations(): Promise<RoomRecommendation[]> {
    const result = await this.client.from("room_recommendations").select("*").order("created_at", { ascending: false });
    return unwrap(result, "listRecommendations") as RoomRecommendation[];
  }

  async getRecommendation(id: string): Promise<RoomRecommendation | null> {
    const result = await this.client.from("room_recommendations").select("*").eq("id", id).maybeSingle();
    return unwrap(result, "getRecommendation") as RoomRecommendation | null;
  }

  async listRecommendationsByProject(projectId: string): Promise<RoomRecommendation[]> {
    const result = await this.client
      .from("room_recommendations")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });
    return unwrap(result, "listRecommendationsByProject") as RoomRecommendation[];
  }

  async createRecommendation(recommendation: RecommendationInput): Promise<RoomRecommendation> {
    const result = await this.client
      .from("room_recommendations")
      .insert({ ...recommendation, created_at: new Date().toISOString() })
      .select("*")
      .single();
    return unwrap(result, "createRecommendation") as RoomRecommendation;
  }

  async listReservations(): Promise<Reservation[]> {
    const result = await this.client.from("reservations").select("*").order("created_at", { ascending: false });
    return this.attachProjectNames(unwrap(result, "listReservations") as ReservationRow[] | null);
  }

  async getReservation(id: string): Promise<Reservation | null> {
    const result = await this.client.from("reservations").select("*").eq("id", id).maybeSingle();
    const rows = await this.attachProjectNames(
      result.error ? null : ((result.data as ReservationRow | null) ? [result.data as ReservationRow] : []),
    );
    if (result.error) unwrap(result, "getReservation");
    return rows[0] ?? null;
  }

  async getReservationByCode(code: string): Promise<Reservation | null> {
    const result = await this.client.from("reservations").select("*").ilike("code", code).maybeSingle();
    if (result.error) unwrap(result, "getReservationByCode");
    if (!result.data) return null;
    const rows = await this.attachProjectNames([result.data as ReservationRow]);
    return rows[0] ?? null;
  }

  async createReservation(reservation: ReservationInput): Promise<Reservation> {
    const now = new Date().toISOString();
    const { project_name: _projectName, ...row } = reservation;
    void _projectName;
    const result = await this.client
      .from("reservations")
      .insert({ ...row, created_at: now, updated_at: now })
      .select("*")
      .single();
    const created = unwrap(result, "createReservation") as ReservationRow;
    const project = await this.client.from("room_projects").select("name").eq("id", created.project_id).maybeSingle();
    return { ...created, project_name: (project.data as { name?: string } | null)?.name ?? "Proyek ruangan" };
  }

  async updateReservation(id: string, patch: Partial<Reservation>): Promise<Reservation | null> {
    const { project_name: _projectName, ...row } = patch;
    void _projectName;
    const result = await this.client.from("reservations").update(row).eq("id", id).select("*").maybeSingle();
    if (result.error) unwrap(result, "updateReservation");
    if (!result.data) return null;
    const rows = await this.attachProjectNames([result.data as ReservationRow]);
    return rows[0] ?? null;
  }

  async listAiLogs(filter?: { project_id?: string; recommendation_id?: string }): Promise<AiLog[]> {
    let query = this.client.from("ai_logs").select("*").order("created_at", { ascending: false });
    if (filter?.project_id) query = query.eq("project_id", filter.project_id);
    if (filter?.recommendation_id) query = query.eq("recommendation_id", filter.recommendation_id);
    const result = await query;
    return unwrap(result, "listAiLogs") as AiLog[];
  }

  async createAiLog(log: AiLogInput): Promise<AiLog> {
    const result = await this.client
      .from("ai_logs")
      .insert({ ...log, created_at: new Date().toISOString() })
      .select("*")
      .single();
    return unwrap(result, "createAiLog") as AiLog;
  }

  async createRecommendationLog(log: RecommendationLogInput): Promise<void> {
    const payload = {
      ...log,
      visualization_status: log.visualization_status ?? "pending",
    };
    const first = await this.client.from("recommendation_logs").insert(payload);
    if (!first.error) return;

    // If the optional AI-room-visualization migration has not been run yet,
    // keep audit logging alive by retrying with the legacy columns only.
    if (/room_photo_url|ai_visualization_url|ai_visualization_status/i.test(first.error.message)) {
      const {
        room_photo_url: _roomPhotoUrl,
        ai_visualization_url: _aiVisualizationUrl,
        ai_visualization_status: _aiVisualizationStatus,
        ...legacyPayload
      } = payload;
      void _roomPhotoUrl;
      void _aiVisualizationUrl;
      void _aiVisualizationStatus;
      const retry = await this.client.from("recommendation_logs").insert(legacyPayload);
      if (!retry.error) return;
      console.error("[store-supabase] createRecommendationLog:", retry.error.message);
      return;
    }
    // Audit logging must not break the user-facing recommendation response.
    console.error("[store-supabase] createRecommendationLog:", first.error.message);
  }

  async updateRecommendationLogVisualization(projectId: string, patch: RecommendationVisualizationPatch): Promise<void> {
    const update: Record<string, unknown> = {};
    if (patch.status !== undefined) update.visualization_status = patch.status;
    if (patch.before_url !== undefined) update.visualization_before_url = patch.before_url;
    if (patch.after_url !== undefined) update.visualization_after_url = patch.after_url;
    if (patch.room_photo_url !== undefined) update.room_photo_url = patch.room_photo_url;
    if (patch.ai_visualization_url !== undefined) update.ai_visualization_url = patch.ai_visualization_url;
    if (patch.ai_visualization_status !== undefined) update.ai_visualization_status = patch.ai_visualization_status;
    if (Object.keys(update).length === 0) return;
    const { error } = await this.client.from("recommendation_logs").update(update).eq("project_id", projectId);
    if (error) {
      console.error("[store-supabase] updateRecommendationLogVisualization:", error.message);
    }
  }
}
