import type { AdminStats, RequestHistoryItem } from "@/lib/admin-stats";
import type { ClearanceRule, Product } from "@/lib/types";

export interface AdminOverview {
  stats: AdminStats;
  requests: RequestHistoryItem[];
  products: Product[];
  rules: ClearanceRule[];
  meta: {
    ai_configured: boolean;
    store_backend: string;
    generated_at: string;
    project_count: number;
  };
}

export type AdminSection = "dashboard" | "products" | "analytics" | "settings";
