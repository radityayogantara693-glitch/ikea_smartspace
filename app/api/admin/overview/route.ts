import { NextResponse } from "next/server";
import { buildRequestHistory, computeAdminStats } from "@/lib/admin-stats";
import { isAiConfigured } from "@/lib/ai";
import { getSession } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Sesi Catalog Admin diperlukan." }, { status: 401 });
  }

  try {
    const store = await getStore();
    const [products, rules, projects, recommendations] = await Promise.all([
      store.listProducts(),
      store.listRules(),
      store.listProjects(),
      store.listRecommendations(),
    ]);

    const stats = computeAdminStats(products, recommendations, projects);
    const requests = buildRequestHistory(projects, recommendations, 24);

    return NextResponse.json({
      stats,
      requests,
      products,
      rules,
      meta: {
        ai_configured: isAiConfigured(),
        store_backend: store.backend,
        generated_at: new Date().toISOString(),
        project_count: projects.length,
      },
    });
  } catch (error) {
    console.error("[api/admin/overview]", error);
    return NextResponse.json(
      { error: "Gagal memuat data admin. Periksa konfigurasi penyimpanan lalu coba lagi." },
      { status: 500 },
    );
  }
}
