"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  RotateCcw,
  Ruler,
  ScanSearch,
  Sparkles,
  XCircle,
} from "lucide-react";
import { AiRoomVisualization } from "@/components/ai-room-visualization";
import { BeforeAfterSlider } from "@/components/before-after-slider";
import { FavoriteButton } from "@/components/favorite-button";
import { ProductImage } from "@/components/product-image";
import { formatCompactIDR, formatDate, formatIDR, formatNumber } from "@/lib/format";
import { getProductImage } from "@/lib/product-images";
import { normalizeProductTypes } from "@/lib/product-types";
import { svgToDataUrl, type SnapshotVisualization } from "@/lib/recommend-snapshot";
import { isRecommendationEligible } from "@/lib/room-categories";
import type { LayoutItem, RecommendationItem, RecommendResultData, RoomProfile } from "@/lib/types";

function toLayoutItem(item: RecommendationItem): LayoutItem {
  return {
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
  };
}

function scoreTone(score: number): string {
  if (score >= 85) return "is-high";
  if (score >= 65) return "is-mid";
  return "is-low";
}

function meters(cm: number): string {
  return (cm / 100).toLocaleString("id-ID", { maximumFractionDigits: 1 });
}

function microReason(item: RecommendationItem, room: RoomProfile): string {
  if (item.fit_status) {
    const rotated = item.fit.orientation === "rotated";
    const fitLabel = rotated ? "Muat diputar 90°" : "Muat";
    const remaining = Math.max(0, item.fit.remaining_width_cm);
    if (item.within_budget === false) {
      return `${fitLabel} secara dimensi · harga di atas anggaran · sisa ${formatNumber(remaining)} cm samping`;
    }
    const budget = item.price_idr <= room.budget_idr ? "dalam anggaran" : "di atas anggaran";
    return `${fitLabel} · sisa ${formatNumber(remaining)} cm samping · ${budget}`;
  }
  return `Butuh ${formatNumber(item.fit.required_width_cm)} × ${formatNumber(item.fit.required_depth_cm)} cm · ruang bersih ${formatNumber(room.length_cm - 2 * room.clearance_cm)} × ${formatNumber(room.width_cm - 2 * room.clearance_cm)} cm`;
}

function shortReason(summary: string): string {
  const first = summary.split(". ")[0]?.trim() || summary;
  return first.endsWith(".") ? first : `${first}.`;
}

/**
 * "Ringkasan lengkap" only shows the main summary paragraph up to the closing
 * sentence "...tidak diikutsertakan." — extra trailing text is not rendered.
 */
function mainSummaryParagraph(summary: string): string {
  const text = summary.trim();
  if (!text) return "";
  const marker = /tidak diikutsertakan\./i.exec(text);
  if (marker && marker.index !== undefined) {
    return text.slice(0, marker.index + marker[0].length).trim();
  }
  return text;
}

function photoAlt(item: RecommendationItem): string {
  return `Foto ${item.name} — ${item.category} IKEA, warna ${item.color}`;
}

export function RecommendResults({
  data,
  onRestart,
  onShowAllTypes,
  onEditFilters,
  onVisualization,
  initialVisualization = null,
  visualizationReady = true,
}: {
  data: RecommendResultData;
  onRestart: () => void;
  onShowAllTypes?: () => void | Promise<void>;
  onEditFilters?: () => void;
  onVisualization?: (projectId: string, visualization: Partial<SnapshotVisualization>) => void;
  initialVisualization?: SnapshotVisualization | null;
  visualizationReady?: boolean;
}) {
  // Only items that pass the strict room allowlist AND fit + clearance + budget
  // belong in the recommended ("Sesuai") list. Room-matched alternatives that
  // fail geometry or budget stay visible in the second tab for transparency.
  const fitItems = useMemo(
    () => data.recommendations.filter((item) => item.room_allowed !== false && isRecommendationEligible(item)),
    [data.recommendations],
  );
  const unfitItems = useMemo(
    () => data.recommendations.filter((item) => item.room_allowed !== false && !isRecommendationEligible(item)),
    [data.recommendations],
  );
  // Always land on the "Sesuai" tab: when nothing fits the room + size + budget
  // the friendly empty state with quick suggestions must be the first thing seen.
  const [tab, setTab] = useState<"fit" | "unfit">("fit");
  const [visibleCount, setVisibleCount] = useState(6);
  const [activeSku, setActiveSku] = useState<string>(fitItems[0]?.sku ?? "");

  useEffect(() => {
    setTab("fit");
    setVisibleCount(6);
    setActiveSku(fitItems[0]?.sku ?? "");
  }, [data.projectId, fitItems, unfitItems]);

  const activeItem = fitItems.find((item) => item.sku === activeSku) ?? fitItems[0] ?? null;
  const focusProductTypes = useMemo(
    () => normalizeProductTypes(data.room.product_types ?? []),
    [data.room.product_types],
  );
  const fallbackLayoutItems = useMemo(() => {
    if (!activeItem) return [];
    return [activeItem, ...fitItems.filter((item) => item.sku !== activeItem.sku)].slice(0, 4).map(toLayoutItem);
  }, [activeItem, fitItems]);

  // Stage 4: ask the server layout endpoint to validate and place only items
  // that already passed Stage 1–3. While it loads/fails we keep the equivalent
  // client fallback so the slider never blocks or flashes empty.
  const [apiLayoutItems, setApiLayoutItems] = useState<LayoutItem[] | null>(null);
  useEffect(() => {
    setApiLayoutItems(null);
    if (!data.projectId) return;
    const controller = new AbortController();
    let alive = true;
    (async () => {
      try {
        const response = await fetch("/api/visualize-layout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            project_id: data.projectId,
            active_sku: activeItem?.sku ?? undefined,
            product_types: focusProductTypes,
            limit: 4,
          }),
          signal: controller.signal,
        });
        if (!response.ok) return;
        const payload = (await response.json().catch(() => ({}))) as {
          layout_items?: LayoutItem[];
          before?: { svg?: string };
          after?: { svg?: string };
        };
        if (!alive) return;
        if (Array.isArray(payload.layout_items) && payload.layout_items.length > 0) {
          setApiLayoutItems(payload.layout_items);
        }
        // Save the validated Before/After images in the recommendation snapshot
        // so the layout survives reloads and product-detail round trips.
        if (typeof payload.before?.svg === "string" && typeof payload.after?.svg === "string") {
          onVisualization?.(data.projectId, {
            before_url: svgToDataUrl(payload.before.svg),
            after_url: svgToDataUrl(payload.after.svg),
            active_sku: activeItem?.sku,
            layout_items: payload.layout_items ?? [],
          });
        }
      } catch {
        // Network/abort errors keep the strict local fallback.
      }
    })();
    return () => {
      alive = false;
      controller.abort();
    };
  }, [data.projectId, activeItem?.sku, focusProductTypes, onVisualization]);

  const layoutItems = apiLayoutItems && apiLayoutItems.length > 0 ? apiLayoutItems : fallbackLayoutItems;
  const shownItems = tab === "fit" ? fitItems.slice(0, visibleCount) : unfitItems;
  const room = data.room;
  const fitCheck = data.fitCheck;
  const bestFit = fitItems[0] ?? null;
  const noRoomCandidates = data.recommendations.length === 0;
  const focusLabel = focusProductTypes.join(", ");
  const hasFocus = focusProductTypes.length > 0;
  // Conditional AI photo visualization: ONLY when the customer uploaded a room
  // photo (layout_image_url exists) and the session snapshot is hydrated.
  const hasUploadedRoomPhoto = Boolean(room.layout_image_url && visualizationReady);

  return (
    <div className="ss-results stack-l">
      {/* Match summary banner */}
      <section className="ss-result-banner" aria-label="Ringkasan kecocokan rekomendasi">
        <span className="ss-result-banner-icon" aria-hidden="true">
          <CheckCircle2 size={24} />
        </span>
        <div className="ss-result-banner-copy">
          <h1>
            Rekomendasi ini disesuaikan dengan ukuran {meters(room.length_cm)} m × {meters(room.width_cm)} m, gaya{" "}
            {room.style}, dan budget {formatCompactIDR(room.budget_idr)}.
          </h1>
          <p>{shortReason(data.summary)}</p>
          <div className="ss-chip-row">
            <span className="ss-spec-chip ss-spec-chip-strong">{data.projectName}</span>
            <span className="ss-spec-chip">{room.room_type}</span>
            <span className="ss-spec-chip">
              {data.fitCount} dari {data.totalEvaluated} kandidat sesuai filter
            </span>
            {focusProductTypes.length > 0 ? (
              <span className="ss-spec-chip ss-spec-chip-brand">Fokus produk: {focusProductTypes.join(", ")}</span>
            ) : null}
            <span className="ss-spec-chip">Pass rate {formatNumber(data.fitPassRate)}%</span>
            <span className="ss-spec-chip">{formatDate(data.createdAt)}</span>
          </div>
        </div>
        <button type="button" className="btn btn-secondary ss-result-restart" onClick={onRestart}>
          <RotateCcw size={16} aria-hidden="true" /> Ubah Kebutuhan
        </button>
      </section>

      <div className="ss-results-layout">
        <aside
          className="ss-results-left stack-m"
          aria-label="Perbandingan tata letak Before dan After"
          data-has-ai-photo={hasUploadedRoomPhoto ? "true" : undefined}
        >
          {hasUploadedRoomPhoto && room.layout_image_url ? (
            <AiRoomVisualization
              projectId={data.projectId}
              roomPhotoUrl={room.layout_image_url}
              activeSku={activeItem?.sku}
              fallbackContext={{
                room: {
                  name: room.name,
                  room_type: room.room_type,
                  style: room.style,
                  length_cm: room.length_cm,
                  width_cm: room.width_cm,
                  height_cm: room.height_cm,
                  clearance_cm: room.clearance_cm,
                  budget_idr: room.budget_idr,
                  categories: room.categories,
                  product_types: room.product_types ?? [],
                },
                skus: [
                  ...(activeItem ? [activeItem.sku] : []),
                  ...fitItems.filter((item) => item.sku !== activeItem?.sku).map((item) => item.sku),
                ],
                room_photo_url: room.layout_image_url,
              }}
              products={fitItems.slice(0, 4).map((item) => ({ sku: item.sku, name: item.name }))}
              savedImageUrl={initialVisualization?.ai_photo_url}
              savedFallback={initialVisualization?.ai_photo_fallback}
              savedProducts={initialVisualization?.ai_photo_products}
              savedUnplaced={initialVisualization?.ai_photo_unplaced}
              visualizationReady={visualizationReady}
              onReady={(visualization) =>
                onVisualization?.(data.projectId, {
                  ai_photo_before_url: visualization.room_photo_url,
                  ai_photo_url: visualization.ai_photo_url,
                  ai_photo_fallback: Boolean(visualization.fallback),
                  ai_photo_products: visualization.products,
                  ai_photo_unplaced: visualization.unplaced,
                })
              }
            />
          ) : null}

          <section className="ss-ba-panel">
            <div className="ss-ba-panel-head">
              <div>
                <span className="ss-eyebrow">Before / After</span>
                <h2>Tata Letak Ruangan</h2>
              </div>
              <span className="ss-spec-chip">{layoutItems.length} furnitur</span>
            </div>

            {fitItems.length > 0 ? (
              <BeforeAfterSlider
                lengthCm={room.length_cm}
                widthCm={room.width_cm}
                clearanceCm={room.clearance_cm}
                items={layoutItems}
                highlightSku={activeItem?.sku}
              />
            ) : (
              <div className="ss-plan-empty">
                <span className="empty-icon" aria-hidden="true">
                  <Ruler size={24} />
                </span>
                <p>
                  {noRoomCandidates
                    ? `Belum ada furnitur yang sesuai untuk ${room.room_type}.`
                    : "Belum ada furnitur yang muat sekaligus masuk anggaran untuk ditata."}
                </p>
              </div>
            )}

            <p className="ss-ba-note">
              {activeItem ? (
                <>
                  <strong>{activeItem.name}</strong> ·{" "}
                  {activeItem.fit.orientation === "rotated" ? "diputar 90°" : "orientasi normal"} · butuh{" "}
                  {formatNumber(activeItem.fit.required_width_cm)} × {formatNumber(activeItem.fit.required_depth_cm)} cm
                </>
              ) : (
                "Hanya furnitur yang sesuai jenis ruangan, muat, dan masuk anggaran yang ditempatkan di sini."
              )}
            </p>
          </section>

          <section className="ss-result-stats" aria-label="Ringkasan kecocokan">
            <div className="ss-stat-pill">
              <span>Muat</span>
              <strong>
                {data.fitCount}
                <small>/{data.totalEvaluated}</small>
              </strong>
            </div>
            <div className="ss-stat-pill">
              <span>Pass rate</span>
              <strong>{formatNumber(data.fitPassRate)}%</strong>
            </div>
            <div className="ss-stat-pill">
              <span>Skor tertinggi</span>
              <strong>{bestFit ? `${bestFit.ai_score}%` : "—"}</strong>
            </div>
            <div className="ss-stat-pill">
              <span>Ruang bersih</span>
              <strong>
                {formatNumber(fitCheck.usable_width_cm)}×{formatNumber(fitCheck.usable_depth_cm)}
              </strong>
            </div>
          </section>

          <details className="ss-details">
            <summary>
              <span>
                <Sparkles size={17} aria-hidden="true" /> Ringkasan lengkap
              </span>
              <ChevronDown size={18} className="ss-details-chevron" aria-hidden="true" />
            </summary>
            <div className="ss-details-body">
              <p className="ss-details-text">{mainSummaryParagraph(data.summary)}</p>
            </div>
          </details>
        </aside>

        <section className="ss-results-right stack-m" aria-labelledby="ranked-title">
          <div className="ss-results-toolbar">
            <div>
              <span className="ss-eyebrow">Hasil untuk {room.room_type}</span>
              <h2 id="ranked-title" className="display display-sm">
                Rekomendasi Terbaik untuk Anda!
              </h2>
            </div>
            <div className="segmented" role="group" aria-label="Saring daftar berdasarkan kesesuaian">
              <button
                type="button"
                aria-pressed={tab === "fit"}
                onClick={() => {
                  setTab("fit");
                  setVisibleCount(6);
                }}
              >
                <CheckCircle2 size={15} aria-hidden="true" /> Sesuai <span className="count">{fitItems.length}</span>
              </button>
              <button
                type="button"
                aria-pressed={tab === "unfit"}
                onClick={() => {
                  setTab("unfit");
                  setVisibleCount(6);
                }}
              >
                <XCircle size={15} aria-hidden="true" /> Belum sesuai <span className="count">{unfitItems.length}</span>
              </button>
            </div>
          </div>

          <p className="meta" aria-live="polite">
            {shownItems.length} dari {tab === "fit" ? fitItems.length : unfitItems.length} produk · klik foto untuk
            menyorot di tata letak Before / After.
          </p>

          {shownItems.length === 0 ? (
            <div className="panel empty-state">
              <span className="empty-icon" aria-hidden="true">
                {tab === "fit" ? <Ruler size={24} /> : <CheckCircle2 size={24} />}
              </span>
              <h3>
                {noRoomCandidates
                  ? hasFocus
                    ? `Tidak ada produk ${focusLabel} untuk ${room.room_type}`
                    : `Belum ada furnitur untuk ${room.room_type}`
                  : tab === "fit"
                    ? hasFocus
                      ? `Tidak ada produk ${focusLabel} yang cocok`
                      : "Belum ada furnitur yang cocok"
                    : "Semua kandidat sudah sesuai"}
              </h3>
              <p>
                {noRoomCandidates
                  ? hasFocus
                    ? `Tidak ada produk ${focusLabel} yang cocok untuk ${room.room_type} dengan ukuran dan anggaran ini. Tidak ada jenis produk lain yang ditampilkan sebagai pengganti.`
                    : `Katalog belum memiliki furnitur dengan kategori yang diizinkan untuk ${room.room_type}. Produk dari ruangan lain tidak akan disarankan.`
                  : tab === "fit"
                    ? hasFocus
                      ? `Tidak ada produk ${focusLabel} untuk ${room.room_type} yang muat sekaligus masuk anggaran ${formatCompactIDR(room.budget_idr)}. Coba longgarkan anggaran, kurangi clearance, atau ubah filter jenis produk.`
                      : `Tidak ada furnitur ${room.room_type} yang muat sekaligus masuk anggaran ${formatCompactIDR(room.budget_idr)}. Coba longgarkan anggaran, kurangi clearance, atau ubah ukuran ruangan.`
                    : "Semua furnitur yang sesuai untuk ruangan ini sudah muat dan masuk anggaran."}
              </p>
              {hasFocus && tab === "fit" ? (
                <div className="flex flex-wrap justify-center gap-2 mt-2">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      if (onShowAllTypes) void onShowAllTypes();
                      else onRestart();
                    }}
                  >
                    <RotateCcw size={15} aria-hidden="true" /> Kembali ke Semua
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => (onEditFilters ? onEditFilters() : onRestart())}
                  >
                    Ubah filter
                  </button>
                </div>
              ) : !hasFocus && (tab === "fit" || unfitItems.length === 0) ? (
                <button type="button" className="btn btn-primary btn-sm mt-2" onClick={onRestart}>
                  <RotateCcw size={15} aria-hidden="true" /> Longgarkan anggaran / ubah clearance
                </button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="ss-reco-list">
                {shownItems.map((item, index) =>
                  tab === "fit" ? (
                    <FitResultRow
                      key={item.sku}
                      item={item}
                      rank={index + 1}
                      active={activeItem?.sku === item.sku}
                      room={room}
                      onPreview={() => setActiveSku(item.sku)}
                      delayMs={Math.min(index, 7) * 55}
                    />
                  ) : (
                    <UnfitResultRow key={item.sku} item={item} room={room} delayMs={Math.min(index, 7) * 55} />
                  ),
                )}
              </div>

              {tab === "fit" && fitItems.length > 6 ? (
                <div className="flex flex-col items-center gap-1.5 pt-1">
                  {visibleCount < fitItems.length ? (
                    <button type="button" className="btn btn-secondary" onClick={() => setVisibleCount(fitItems.length)}>
                      Tampilkan semua {fitItems.length} furnitur
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setVisibleCount(6);
                        document.getElementById("ranked-title")?.scrollIntoView({ behavior: "smooth" });
                      }}
                    >
                      Tampilkan lebih sedikit
                    </button>
                  )}
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function FitResultRow({
  item,
  rank,
  active,
  room,
  onPreview,
  delayMs = 0,
}: {
  item: RecommendationItem;
  rank: number;
  active: boolean;
  room: RoomProfile;
  onPreview: () => void;
  delayMs?: number;
}) {
  const productHref = item.product_id
    ? `/products/${item.product_id}?from=recommend`
    : `/products?q=${encodeURIComponent(item.sku)}`;

  return (
    <article className="ss-reco-row ss-anim-reco" data-active={active} style={{ animationDelay: `${delayMs}ms` }}>
      <button
        type="button"
        className="ss-reco-photo"
        onClick={onPreview}
        aria-pressed={active}
        aria-label={`Tampilkan ${item.name} di tata letak Before / After`}
      >
        <ProductImage src={getProductImage(item.sku)} alt={photoAlt(item)} className="ss-reco-img" />
        <span className="ss-reco-photo-tag">
          <ScanSearch size={13} aria-hidden="true" /> {active ? "Tersorot" : "Pratinjau"}
        </span>
        <span className="ss-reco-rank">#{String(rank).padStart(2, "0")}</span>
      </button>

      <div className="ss-reco-body">
        <div className="ss-reco-top">
          <div className="min-w-0">
            <h3 className="ss-reco-title">{item.name}</h3>
            <p className="ss-reco-meta">
              {item.category} · {formatNumber(item.width_cm)} × {formatNumber(item.depth_cm)} × {formatNumber(item.height_cm)} cm
            </p>
          </div>
          <span className={`ss-fit-pill ${scoreTone(item.ai_score)}`} aria-label={`${item.ai_score} persen fit`}>
            {item.ai_score}% Fit
          </span>
        </div>

        <p className="ss-reco-reason">{microReason(item, room)}</p>

        <div className="ss-reco-foot">
          <p className="ss-reco-price">{formatIDR(item.price_idr)}</p>
          <div className="ss-reco-actions">
            <FavoriteButton productId={item.product_id ?? item.sku} productName={item.name} variant="compact" />
            <Link href={productHref} className="ss-reco-detail">
              Lihat Detail <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <details className="ss-mini-details">
          <summary>
            Catatan AI &amp; detail ukuran <ChevronDown size={14} aria-hidden="true" />
          </summary>
          <div className="ss-mini-details-body">
            <p>{item.reason}</p>
            <p>
              Butuh <strong>{formatNumber(item.fit.required_width_cm)} × {formatNumber(item.fit.required_depth_cm)} cm</strong>{" "}
              termasuk clearance {item.fit.front_clearance_cm} cm depan / {item.fit.side_clearance_cm} cm samping. Sisa{" "}
              {formatNumber(Math.max(0, item.fit.remaining_width_cm))} cm samping,{" "}
              {formatNumber(Math.max(0, item.fit.remaining_depth_cm))} cm depan.
            </p>
            <p className="meta">
              Skor {item.ai_score}% Fit · dimensi {item.score_breakdown.dimension}/30 · gaya{" "}
              {item.score_breakdown.style}/25 · anggaran {item.score_breakdown.budget}/20 · kategori{" "}
              {item.score_breakdown.category}/15 · ketersediaan katalog {item.score_breakdown.availability}/10.
            </p>
          </div>
        </details>
      </div>
    </article>
  );
}

function UnfitResultRow({
  item,
  room,
  delayMs = 0,
}: {
  item: RecommendationItem;
  room: RoomProfile;
  delayMs?: number;
}) {
  const productHref = item.product_id
    ? `/products/${item.product_id}?from=recommend`
    : `/products?q=${encodeURIComponent(item.sku)}`;
  const budgetOnly = item.fit_status && item.within_budget === false;
  return (
    <article className="ss-reco-row is-unfit ss-anim-reco" style={{ animationDelay: `${delayMs}ms` }}>
      <div className="ss-reco-photo is-static">
        <ProductImage src={getProductImage(item.sku)} alt={photoAlt(item)} className="ss-reco-img" />
        <span className="ss-reco-rank">—</span>
      </div>
      <div className="ss-reco-body">
        <div className="ss-reco-top">
          <div className="min-w-0">
            <h3 className="ss-reco-title">{item.name}</h3>
            <p className="ss-reco-meta">
              {item.category} · {formatNumber(item.width_cm)} × {formatNumber(item.depth_cm)} × {formatNumber(item.height_cm)} cm
            </p>
          </div>
          <span className={`ss-fit-pill ${budgetOnly ? "is-mid" : "is-low"}`}>
            {budgetOnly ? "Di atas anggaran" : "Belum muat"}
          </span>
        </div>
        <p className="ss-reco-reason">{microReason(item, room)}</p>
        <div className="ss-reco-foot">
          <p className="ss-reco-price">{formatIDR(item.price_idr)}</p>
          <div className="ss-reco-actions">
            <FavoriteButton productId={item.product_id ?? item.sku} productName={item.name} variant="compact" />
            <Link href={productHref} className="ss-reco-detail is-muted">
              Lihat Detail <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <details className="ss-mini-details">
          <summary>
            Catatan AI <ChevronDown size={14} aria-hidden="true" />
          </summary>
          <div className="ss-mini-details-body">
            <p>{item.reason}</p>
          </div>
        </details>
      </div>
    </article>
  );
}
