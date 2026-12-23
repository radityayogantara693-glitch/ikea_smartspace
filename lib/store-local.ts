import { promises as fs } from "node:fs";
import path from "node:path";
import { createSeedData } from "./seed-db";
import type { AiLogInput, DataStore, ProjectInput, RecommendationInput, ReservationInput, StoreData } from "./store";
import type { AiLog, ClearanceRule, Product, ProductInput, Reservation, RoomProject, RoomRecommendation } from "./types";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "store.json");

const globalStore = globalThis as unknown as { __roomfitLocalStore?: LocalStore };

function sortByCreatedDesc<T extends { created_at: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export class LocalStore implements DataStore {
  readonly backend = "local" as const;
  private data: StoreData | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly memoryOnly: boolean;

  static getInstance(): LocalStore {
    if (!globalStore.__roomfitLocalStore) {
      globalStore.__roomfitLocalStore = new LocalStore();
    }
    return globalStore.__roomfitLocalStore;
  }

  private constructor() {
    // Serverless filesystem is read-only; keep seeded data in memory for the lifetime of the instance.
    this.memoryOnly = Boolean(process.env.VERCEL) || process.env.ROOMFIT_MEMORY_STORE === "1";
  }

  private async load(): Promise<StoreData> {
    if (this.data) return this.data;
    if (!this.memoryOnly) {
      try {
        const raw = await fs.readFile(DATA_FILE, "utf8");
        const parsed = JSON.parse(raw) as StoreData;
        if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
          this.data = {
            products: parsed.products,
            rules: parsed.rules ?? [],
            projects: parsed.projects ?? [],
            recommendations: parsed.recommendations ?? [],
            reservations: parsed.reservations ?? [],
            aiLogs: parsed.aiLogs ?? [],
          };
          return this.data;
        }
      } catch {
        // Missing or unreadable file: re-seed below.
      }
    }
    this.data = createSeedData();
    await this.persist();
    return this.data;
  }

  private async persist(): Promise<void> {
    if (this.memoryOnly || !this.data) return;
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(DATA_FILE, JSON.stringify(this.data, null, 2), "utf8");
    } catch (error) {
      console.error("[roomfit] Gagal menulis store lokal:", error);
    }
  }

  private run<T>(operation: (data: StoreData) => T | Promise<T>): Promise<T> {
    const next = this.queue.then(async () => {
      const data = await this.load();
      return operation(data);
    });
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  listProducts(): Promise<Product[]> {
    return this.run((data) => structuredClone(data.products));
  }

  getProductById(id: string): Promise<Product | null> {
    return this.run((data) => {
      const found = data.products.find((p) => p.id === id);
      return found ? structuredClone(found) : null;
    });
  }

  getProductBySku(sku: string): Promise<Product | null> {
    return this.run((data) => {
      const found = data.products.find((p) => p.sku.toLowerCase() === sku.toLowerCase());
      return found ? structuredClone(found) : null;
    });
  }

  createProduct(product: Product): Promise<Product> {
    return this.run(async (data) => {
      data.products.push(structuredClone(product));
      await this.persist();
      return structuredClone(product);
    });
  }

  updateProduct(id: string, patch: Partial<ProductInput & { updated_at: string }>): Promise<Product | null> {
    return this.run(async (data) => {
      const index = data.products.findIndex((p) => p.id === id);
      if (index === -1) return null;
      const updated = { ...data.products[index], ...patch };
      data.products[index] = updated;
      await this.persist();
      return structuredClone(updated);
    });
  }

  deleteProduct(id: string): Promise<boolean> {
    return this.run(async (data) => {
      const index = data.products.findIndex((p) => p.id === id);
      if (index === -1) return false;
      data.products.splice(index, 1);
      await this.persist();
      return true;
    });
  }

  listRules(): Promise<ClearanceRule[]> {
    return this.run((data) => {
      const order = new Map(data.rules.map((r, i) => [r.category, i]));
      return structuredClone(data.rules).sort(
        (a, b) => (order.get(a.category) ?? 0) - (order.get(b.category) ?? 0),
      );
    });
  }

  updateRule(
    id: string,
    patch: { front_clearance_cm: number; side_clearance_cm: number; notes: string; updated_at: string },
  ): Promise<ClearanceRule | null> {
    return this.run(async (data) => {
      const index = data.rules.findIndex((r) => r.id === id);
      if (index === -1) return null;
      const updated = { ...data.rules[index], ...patch };
      data.rules[index] = updated;
      await this.persist();
      return structuredClone(updated);
    });
  }

  listProjects(): Promise<RoomProject[]> {
    return this.run((data) => structuredClone(sortByCreatedDesc(data.projects)));
  }

  getProject(id: string): Promise<RoomProject | null> {
    return this.run((data) => {
      const found = data.projects.find((p) => p.id === id);
      return found ? structuredClone(found) : null;
    });
  }

  createProject(project: ProjectInput): Promise<RoomProject> {
    return this.run(async (data) => {
      const now = new Date().toISOString();
      const stored: RoomProject = { ...structuredClone(project), created_at: now, updated_at: now };
      data.projects.push(stored);
      await this.persist();
      return structuredClone(stored);
    });
  }

  updateProject(
    id: string,
    patch: Partial<Pick<RoomProject, "recommendation_id" | "reservation_id" | "updated_at" | "name" | "room" | "fit_check">>,
  ): Promise<RoomProject | null> {
    return this.run(async (data) => {
      const index = data.projects.findIndex((p) => p.id === id);
      if (index === -1) return null;
      const updated = { ...data.projects[index], ...patch };
      data.projects[index] = updated;
      await this.persist();
      return structuredClone(updated);
    });
  }

  listRecommendations(): Promise<RoomRecommendation[]> {
    return this.run((data) => structuredClone(sortByCreatedDesc(data.recommendations)));
  }

  getRecommendation(id: string): Promise<RoomRecommendation | null> {
    return this.run((data) => {
      const found = data.recommendations.find((r) => r.id === id);
      return found ? structuredClone(found) : null;
    });
  }

  listRecommendationsByProject(projectId: string): Promise<RoomRecommendation[]> {
    return this.run((data) =>
      structuredClone(sortByCreatedDesc(data.recommendations.filter((r) => r.project_id === projectId))),
    );
  }

  createRecommendation(recommendation: RecommendationInput): Promise<RoomRecommendation> {
    return this.run(async (data) => {
      const stored: RoomRecommendation = {
        ...structuredClone(recommendation),
        created_at: new Date().toISOString(),
      };
      data.recommendations.push(stored);
      await this.persist();
      return structuredClone(stored);
    });
  }

  listReservations(): Promise<Reservation[]> {
    return this.run((data) => structuredClone(sortByCreatedDesc(data.reservations)));
  }

  getReservation(id: string): Promise<Reservation | null> {
    return this.run((data) => {
      const found = data.reservations.find((r) => r.id === id);
      return found ? structuredClone(found) : null;
    });
  }

  getReservationByCode(code: string): Promise<Reservation | null> {
    return this.run((data) => {
      const found = data.reservations.find((r) => r.code.toLowerCase() === code.toLowerCase());
      return found ? structuredClone(found) : null;
    });
  }

  createReservation(reservation: ReservationInput): Promise<Reservation> {
    return this.run(async (data) => {
      const now = new Date().toISOString();
      const stored: Reservation = { ...structuredClone(reservation), created_at: now, updated_at: now };
      data.reservations.push(stored);
      await this.persist();
      return structuredClone(stored);
    });
  }

  updateReservation(id: string, patch: Partial<Reservation>): Promise<Reservation | null> {
    return this.run(async (data) => {
      const index = data.reservations.findIndex((r) => r.id === id);
      if (index === -1) return null;
      const updated = { ...data.reservations[index], ...patch, updated_at: new Date().toISOString() };
      data.reservations[index] = updated;
      await this.persist();
      return structuredClone(updated);
    });
  }

  listAiLogs(filter?: { project_id?: string; recommendation_id?: string }): Promise<AiLog[]> {
    return this.run((data) => {
      let logs = data.aiLogs;
      if (filter?.project_id) logs = logs.filter((l) => l.project_id === filter.project_id);
      if (filter?.recommendation_id) logs = logs.filter((l) => l.recommendation_id === filter.recommendation_id);
      return structuredClone(sortByCreatedDesc(logs));
    });
  }

  createAiLog(log: AiLogInput): Promise<AiLog> {
    return this.run(async (data) => {
      const stored: AiLog = { ...structuredClone(log), created_at: new Date().toISOString() };
      data.aiLogs.push(stored);
      await this.persist();
      return structuredClone(stored);
    });
  }
}
