import type { Metadata } from "next";
import { RecommendWizard } from "@/components/recommend-wizard";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSession } from "@/lib/auth";
import { sanitizeRecommendationItems } from "@/lib/scoring";
import { getStore } from "@/lib/store";
import type { RecommendResultData } from "@/lib/types";

export const metadata: Metadata = {
  title: "SmartSpace — Rekomendasi Ruangan",
  description:
    "Form 4 langkah untuk mendapatkan rekomendasi furnitur yang muat, jarak aman clearance, persentase % Fit, dan perbandingan tata letak Before/After.",
};

export const dynamic = "force-dynamic";

function firstParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw || "").trim();
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RecommendPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string | string[]; room?: string | string[]; style?: string | string[] }>;
}) {
  const [session, params, store] = await Promise.all([getSession(), searchParams, getStore()]);

  const resultId = firstParam(params.result);
  const roomParam = firstParam(params.room);
  const styleParam = firstParam(params.style);

  let initialResult: RecommendResultData | null = null;
  if (UUID_PATTERN.test(resultId)) {
    try {
      const project = await store.getProject(resultId);
      if (project) {
        let rec = project.recommendation_id ? await store.getRecommendation(project.recommendation_id) : null;
        if (!rec) rec = (await store.listRecommendationsByProject(project.id))[0] ?? null;
        if (rec) {
          // Re-validate stored results against the current strict room policy
          // so legacy/cross-room items can never be rendered from an old link.
          const [products, rules] = await Promise.all([store.listProducts(), store.listRules()]);
          const sanitized = sanitizeRecommendationItems(
            rec.recommendations,
            products,
            rules,
            project.room,
            project.fit_check,
          );
          initialResult = {
            projectId: project.id,
            projectName: project.name,
            customerName: project.customer_name,
            createdAt: rec.created_at,
            room: project.room,
            fitCheck: project.fit_check,
            recommendations: sanitized.items,
            summary: sanitized.removed > 0 ? sanitized.summary : rec.summary,
            fitCount: sanitized.fit_count,
            totalEvaluated: sanitized.total_evaluated,
            fitPassRate: sanitized.fit_pass_rate,
            engine: rec.engine,
            model: rec.model,
          };
        }
      }
    } catch (error) {
      console.error("[recommend] Gagal memuat hasil tersimpan:", error);
    }
  }

  return (
    <>
      <SiteHeader session={session ? { role: session.role, name: session.name, email: session.email } : null} />
      <main id="main" tabIndex={-1}>
        <RecommendWizard initialResult={initialResult} initialRoomType={roomParam || undefined} initialStyle={styleParam || undefined} />
      </main>
      <SiteFooter />
    </>
  );
}
