import { isRecommendationEligible } from "./room-categories";
import type { LayoutItem, Product, RecommendationItem, RoomProject, RoomRecommendation } from "./types";

export interface TrendPoint {
  date: string;
  label: string;
  count: number;
}

export interface TopProductStat {
  sku: string;
  product_id?: string;
  name: string;
  category: string;
  style: string;
  count: number;
  avg_score: number;
  fit_rate: number;
}

export interface RoomTypeStat {
  room_type: string;
  count: number;
  avg_fit_pass_rate: number;
  avg_budget: number;
}

export interface StyleStat {
  style: string;
  count: number;
}

export interface LowStockStat {
  id: string;
  sku: string;
  name: string;
  category: string;
  stock: number;
}

export interface AdminStats {
  total_products: number;
  total_recommendations: number;
  active_users: number;
  fit_pass_rate: number;
  fit_count: number;
  total_evaluated: number;
  avg_score: number;
  avg_budget: number;
  trend: TrendPoint[];
  top_products: TopProductStat[];
  room_types: RoomTypeStat[];
  styles: StyleStat[];
  low_stock: LowStockStat[];
}

export interface RequestHistoryItem {
  id: string;
  project_name: string;
  customer_name: string;
  created_at: string;
  room: RoomProject["room"];
  fit_check: RoomProject["fit_check"];
  fit_count: number;
  total_evaluated: number;
  fit_pass_rate: number;
  engine: string;
  model: string;
  summary: string;
  top_item_name: string;
  top_item_score: number;
  layout_items: LayoutItem[];
  recommendation_id: string;
}

const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function jakartaDateKey(iso: string | Date): string {
  return dateKeyFormatter.format(typeof iso === "string" ? new Date(iso) : iso);
}

function shortDateLabel(key: string): string {
  const date = new Date(`${key}T12:00:00.000Z`);
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(date);
}

export function layoutItemsFromRecommendation(items: RecommendationItem[], limit = 4): LayoutItem[] {
  return items
    .filter((item) => item.room_allowed !== false && isRecommendationEligible(item))
    .slice(0, limit)
    .map((item) => ({
      sku: item.sku,
      product_id: item.product_id,
      name: item.name,
      category: item.category,
      style: item.style,
      width_cm: item.width_cm,
      depth_cm: item.depth_cm,
      height_cm: item.height_cm,
      fit_status: item.fit_status,
      orientation: item.fit.orientation,
      placed_width_cm: item.fit.placed_width_cm,
      placed_depth_cm: item.fit.placed_depth_cm,
      required_width_cm: item.fit.required_width_cm,
      required_depth_cm: item.fit.required_depth_cm,
    }));
}

export function computeAdminStats(
  products: Product[],
  recommendations: RoomRecommendation[],
  projects: RoomProject[],
): AdminStats {
  const totalEvaluated = recommendations.reduce((sum, rec) => sum + rec.total_evaluated, 0);
  const fitCount = recommendations.reduce((sum, rec) => sum + rec.fit_count, 0);
  const allItems = recommendations.flatMap((rec) => rec.recommendations);
  const avgScore = allItems.length > 0 ? allItems.reduce((sum, item) => sum + item.ai_score, 0) / allItems.length : 0;

  const activeUsers = new Set(
    projects.map((project) => project.customer_name.trim().toLowerCase()).filter(Boolean),
  ).size;

  const avgBudget =
    recommendations.length > 0
      ? recommendations.reduce((sum, rec) => sum + (rec.room.budget_idr || 0), 0) / recommendations.length
      : 0;

  // 7-day usage trend based on recommendation timestamps (Asia/Jakarta calendar days).
  const dayKeys: string[] = [];
  const todayKey = jakartaDateKey(new Date());
  const [y, m, d] = todayKey.split("-").map(Number);
  for (let offset = 6; offset >= 0; offset -= 1) {
    dayKeys.push(new Date(Date.UTC(y, m - 1, d - offset)).toISOString().slice(0, 10));
  }
  const countByDate = new Map<string, number>();
  for (const rec of recommendations) {
    const key = jakartaDateKey(rec.created_at);
    countByDate.set(key, (countByDate.get(key) ?? 0) + 1);
  }
  const trend: TrendPoint[] = dayKeys.map((key) => ({
    date: key,
    label: shortDateLabel(key),
    count: countByDate.get(key) ?? 0,
  }));

  // Most frequently recommended products.
  const productMap = new Map<
    string,
    { sku: string; product_id?: string; name: string; category: string; style: string; count: number; score: number; fit: number }
  >();
  for (const item of allItems) {
    const existing = productMap.get(item.sku);
    if (existing) {
      existing.count += 1;
      existing.score += item.ai_score;
      existing.fit += item.fit_status ? 1 : 0;
    } else {
      productMap.set(item.sku, {
        sku: item.sku,
        product_id: item.product_id,
        name: item.name,
        category: item.category,
        style: item.style,
        count: 1,
        score: item.ai_score,
        fit: item.fit_status ? 1 : 0,
      });
    }
  }
  const topProducts: TopProductStat[] = Array.from(productMap.values())
    .map((entry) => ({
      sku: entry.sku,
      product_id: entry.product_id,
      name: entry.name,
      category: entry.category,
      style: entry.style,
      count: entry.count,
      avg_score: Math.round((entry.score / entry.count) * 10) / 10,
      fit_rate: Math.round((entry.fit / entry.count) * 1000) / 10,
    }))
    .sort((a, b) => b.count - a.count || b.avg_score - a.avg_score || a.name.localeCompare(b.name))
    .slice(0, 6);

  // Room type + style distribution from recommendation requests.
  const roomMap = new Map<string, { count: number; fitRate: number; budget: number }>();
  const styleMap = new Map<string, number>();
  for (const rec of recommendations) {
    const roomType = rec.room.room_type || "Lainnya";
    const roomEntry = roomMap.get(roomType) ?? { count: 0, fitRate: 0, budget: 0 };
    roomEntry.count += 1;
    roomEntry.fitRate += rec.fit_pass_rate;
    roomEntry.budget += rec.room.budget_idr || 0;
    roomMap.set(roomType, roomEntry);

    const style = rec.room.style || "Lainnya";
    styleMap.set(style, (styleMap.get(style) ?? 0) + 1);
  }
  const roomTypes: RoomTypeStat[] = Array.from(roomMap.entries())
    .map(([room_type, value]) => ({
      room_type,
      count: value.count,
      avg_fit_pass_rate: Math.round((value.fitRate / value.count) * 10) / 10,
      avg_budget: Math.round(value.budget / value.count),
    }))
    .sort((a, b) => b.count - a.count || a.room_type.localeCompare(b.room_type));
  const styles: StyleStat[] = Array.from(styleMap.entries())
    .map(([style, count]) => ({ style, count }))
    .sort((a, b) => b.count - a.count || a.style.localeCompare(b.style));

  const lowStock: LowStockStat[] = products
    .filter((product) => product.stock <= 5)
    .sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name))
    .slice(0, 6)
    .map((product) => ({
      id: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      stock: product.stock,
    }));

  return {
    total_products: products.length,
    total_recommendations: recommendations.length,
    active_users: activeUsers,
    fit_pass_rate: totalEvaluated > 0 ? Math.round((fitCount / totalEvaluated) * 1000) / 10 : 0,
    fit_count: fitCount,
    total_evaluated: totalEvaluated,
    avg_score: Math.round(avgScore * 10) / 10,
    avg_budget: Math.round(avgBudget),
    trend,
    top_products: topProducts,
    room_types: roomTypes,
    styles,
    low_stock: lowStock,
  };
}

export function buildRequestHistory(
  projects: RoomProject[],
  recommendations: RoomRecommendation[],
  limit = 20,
): RequestHistoryItem[] {
  const recById = new Map(recommendations.map((rec) => [rec.id, rec]));
  const recByProject = new Map<string, RoomRecommendation>();
  for (const rec of recommendations) {
    if (!recByProject.has(rec.project_id)) recByProject.set(rec.project_id, rec);
  }

  const items: RequestHistoryItem[] = [];
  const sortedProjects = [...projects].sort((a, b) => b.created_at.localeCompare(a.created_at));

  for (const project of sortedProjects) {
    const rec =
      (project.recommendation_id ? recById.get(project.recommendation_id) : undefined) ?? recByProject.get(project.id);
    if (!rec) continue;
    const eligible = rec.recommendations.filter(
      (item) => item.room_allowed !== false && isRecommendationEligible(item),
    );
    const top = eligible.find((item) => item.stock > 0) ?? eligible[0] ?? null;
    items.push({
      id: project.id,
      project_name: project.name,
      customer_name: project.customer_name,
      created_at: rec.created_at,
      room: project.room,
      fit_check: project.fit_check,
      fit_count: rec.fit_count,
      total_evaluated: rec.total_evaluated,
      fit_pass_rate: rec.fit_pass_rate,
      engine: rec.engine,
      model: rec.model,
      summary: rec.summary,
      top_item_name: top?.name ?? "Belum ada kandidat sesuai",
      top_item_score: top?.ai_score ?? 0,
      layout_items: layoutItemsFromRecommendation(rec.recommendations, 4),
      recommendation_id: rec.id,
    });
    if (items.length >= limit) break;
  }
  return items;
}
