import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BadgeCheck, ChevronDown, Ruler, Sparkles } from "lucide-react";
import { BackToRecommendation } from "@/components/back-to-recommendation";
import { ProductCard } from "@/components/product-card";
import { ProductGallery } from "@/components/product-gallery";
import { ProductInfoPanel } from "@/components/product-info-panel";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSession } from "@/lib/auth";
import { defaultRuleFor } from "@/lib/fit-check";
import { formatDate, formatNumber } from "@/lib/format";
import { productRating } from "@/lib/product-display";
import { getStore } from "@/lib/store";
import type { RecommendationItem, RoomRecommendation } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const store = await getStore();
  const product = (await store.getProductById(id)) ?? (await store.getProductBySku(id));
  if (!product) return { title: "Produk tidak ditemukan" };
  return {
    title: product.name,
    description: `${product.name} — ${product.category}, gaya ${product.style}.`,
  };
}

interface LatestFitNote {
  recommendation: RoomRecommendation;
  item: RecommendationItem;
}

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = await getStore();
  const product = (await store.getProductById(id)) ?? (await store.getProductBySku(id));
  if (!product) notFound();

  const [session, rules, recommendations, allProducts] = await Promise.all([
    getSession(),
    store.listRules(),
    store.listRecommendations(),
    store.listProducts(),
  ]);

  const rule = defaultRuleFor(product.category, rules);
  const rating = productRating(product);

  let latestFit: LatestFitNote | null = null;
  for (const rec of recommendations) {
    const item = rec.recommendations.find((candidate) => candidate.sku === product.sku);
    if (item) {
      latestFit = { recommendation: rec, item };
      break;
    }
  }

  const related = allProducts
    .filter((candidate) => candidate.id !== product.id)
    .map((candidate) => ({
      product: candidate,
      score: (candidate.category === product.category ? 2 : 0) + (candidate.style === product.style ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name))
    .slice(0, 4)
    .map((entry) => entry.product);

  const requiredWidth = product.width_cm + 2 * rule.side_clearance_cm;
  const requiredDepth = product.depth_cm + rule.front_clearance_cm;

  return (
    <>
      <SiteHeader session={session ? { role: session.role, name: session.name, email: session.email } : null} />
      <main id="main" tabIndex={-1}>
        <div className="ss-pdp-shell">
          <div className="container stack-l">
            <div className="ss-pdp-top">
              <BackToRecommendation />
            </div>

            <div className="ss-pdp-grid">
              <ProductGallery product={product} />
              <ProductInfoPanel product={product} rule={rule} rating={rating} />
            </div>

            <div className="ss-pdp-accordions">
              <details className="ss-details">
                <summary>
                  <span>
                    <Ruler size={17} aria-hidden="true" /> Detail ukuran
                  </span>
                  <ChevronDown size={18} className="ss-details-chevron" aria-hidden="true" />
                </summary>
                <div className="ss-details-body stack-m">
                  <div className="ss-dimension-block">
                    <div>
                      <span>P</span>
                      <strong>{formatNumber(product.width_cm)}</strong>
                      <small>cm</small>
                    </div>
                    <span className="ss-dim-times" aria-hidden="true">
                      ×
                    </span>
                    <div>
                      <span>L</span>
                      <strong>{formatNumber(product.depth_cm)}</strong>
                      <small>cm</small>
                    </div>
                    <span className="ss-dim-times" aria-hidden="true">
                      ×
                    </span>
                    <div>
                      <span>T</span>
                      <strong>{formatNumber(product.height_cm)}</strong>
                      <small>cm</small>
                    </div>
                  </div>
                  <div className="ss-chip-row">
                    <span className="ss-spec-chip">
                      Lebar bersih min. {formatNumber(requiredWidth)} cm
                    </span>
                    <span className="ss-spec-chip">
                      Kedalaman bersih min. {formatNumber(requiredDepth)} cm
                    </span>
                    <span className="ss-spec-chip">
                      Clearance {rule.front_clearance_cm} cm depan · {rule.side_clearance_cm} cm samping
                    </span>
                  </div>
                </div>
              </details>

              <details className="ss-details">
                <summary>
                  <span>
                    <Sparkles size={17} aria-hidden="true" /> Catatan AI
                  </span>
                  <ChevronDown size={18} className="ss-details-chevron" aria-hidden="true" />
                </summary>
                <div className="ss-details-body stack-s">
                  {latestFit ? (
                    <>
                      <div className="ss-chip-row">
                        <span className="ss-spec-chip ss-spec-chip-strong">
                          <BadgeCheck size={14} aria-hidden="true" />
                          {latestFit.item.fit_status
                            ? `Muat ${latestFit.item.ai_score}%`
                            : "Belum muat di cek terakhir"}
                        </span>
                        <span className="ss-spec-chip">{latestFit.recommendation.room.name}</span>
                        <span className="ss-spec-chip">{formatDate(latestFit.recommendation.created_at)}</span>
                      </div>
                      <p className="ss-details-text">{latestFit.item.reason}</p>
                      <p className="meta">
                        Ruang bersih {formatNumber(latestFit.recommendation.fit_check.usable_width_cm)} ×{" "}
                        {formatNumber(latestFit.recommendation.fit_check.usable_depth_cm)} cm ·{" "}
                        {latestFit.recommendation.fit_count}/{latestFit.recommendation.total_evaluated} furnitur muat.
                      </p>
                      <Link
                        href={`/recommend?result=${latestFit.recommendation.project_id}`}
                        className="ss-text-link"
                      >
                        Buka hasil rekomendasi <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </>
                  ) : (
                    <>
                      <p className="ss-details-text">
                        Belum ada cek ruangan untuk produk ini. Untuk kategori {product.category}, ruang bersih minimal{" "}
                        {formatNumber(requiredWidth)} × {formatNumber(requiredDepth)} cm.
                      </p>
                      <Link href="/recommend" className="ss-text-link">
                        Cek di ruangan saya <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </>
                  )}
                </div>
              </details>
            </div>

            {related.length > 0 ? (
              <section className="stack-m" aria-labelledby="related-title">
                <div className="ss-line-head">
                  <h2 id="related-title" className="display display-sm">
                    Lainnya untuk ruanganmu
                  </h2>
                </div>
                <div className="ss-product-grid">
                  {related.map((item) => (
                    <ProductCard key={item.id} product={item} />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
