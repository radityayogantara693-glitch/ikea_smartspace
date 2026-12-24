"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, ImagePlus, LoaderCircle, RotateCcw, Sparkles } from "lucide-react";

type AiVisualizationStatus = "loading" | "ready" | "failed" | "skipped";

interface AiVisualizationPayload {
  ok?: boolean;
  status?: "ready" | "failed" | "skipped";
  room_photo_url?: string | null;
  image_url?: string | null;
  fallback?: boolean;
  products?: Array<{ sku: string; name: string; category?: string }>;
  unplaced_products?: Array<{ sku: string; name: string; reason?: string }>;
  message?: string;
  error?: string;
}

type StagedProduct = { sku: string; name: string };
type UnplacedProduct = { sku: string; name: string; reason?: string };

export interface FallbackVisualizationContext {
  room: {
    name?: string;
    room_type: string;
    style?: string;
    length_cm: number;
    width_cm: number;
    height_cm: number;
    clearance_cm: number;
    budget_idr?: number;
    categories?: string[];
    product_types?: string[];
  };
  skus: string[];
  room_photo_url: string;
}

export interface AiRoomVisualizationProps {
  projectId: string;
  roomPhotoUrl: string;
  /** Active SKU from "Tata Letak Ruangan"; prioritized once for the sync. */
  activeSku?: string;
  /**
   * Self-contained snapshot sent only if the project is not found on this
   * serverless instance (in-memory local store); the server re-validates it.
   */
  fallbackContext?: FallbackVisualizationContext;
  products: Array<{ sku: string; name: string }>;
  /** Restored from session snapshot so reloads do not re-run the image model. */
  savedImageUrl?: string;
  /** Restored fallback flag (true when the saved image came from local staging). */
  savedFallback?: boolean;
  /** Restored legend of products actually staged in the saved image. */
  savedProducts?: StagedProduct[];
  /** Restored products that could not be staged (kept in the recommendation list). */
  savedUnplaced?: UnplacedProduct[];
  /** True once the wizard has finished reading the session snapshot. */
  visualizationReady: boolean;
  onReady?: (visualization: {
    room_photo_url: string;
    ai_photo_url: string;
    fallback?: boolean;
    products?: StagedProduct[];
    unplaced?: UnplacedProduct[];
  }) => void;
}

/**
 * Conditional result panel for the uploaded-photo path only. It never renders
 * when the customer did not upload a room photo, keeping the default results
 * layout, Before/After slider, and recommendation flow unchanged.
 */
export function AiRoomVisualization({
  projectId,
  roomPhotoUrl,
  activeSku,
  fallbackContext,
  products,
  savedImageUrl,
  savedFallback = false,
  savedProducts,
  savedUnplaced,
  visualizationReady,
  onReady,
}: AiRoomVisualizationProps) {
  const [status, setStatus] = useState<AiVisualizationStatus>(savedImageUrl ? "ready" : "loading");
  const [imageUrl, setImageUrl] = useState(savedImageUrl || "");
  const [fallback, setFallback] = useState(Boolean(savedFallback));
  const [stagedProducts, setStagedProducts] = useState<StagedProduct[]>(
    savedProducts ?? products.slice(0, 4).map((item) => ({ sku: item.sku, name: item.name })),
  );
  const [unplacedProducts, setUnplacedProducts] = useState<UnplacedProduct[]>(savedUnplaced ?? []);
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const onReadyRef = useRef(onReady);
  const activeSkuRef = useRef(activeSku);
  const fallbackContextRef = useRef(fallbackContext);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);
  useEffect(() => {
    activeSkuRef.current = activeSku;
  }, [activeSku]);
  useEffect(() => {
    fallbackContextRef.current = fallbackContext;
  }, [fallbackContext]);

  useEffect(() => {
    if (!visualizationReady) return;
    if (savedImageUrl) {
      setStatus("ready");
      setImageUrl(savedImageUrl);
      setFallback(Boolean(savedFallback));
      if (savedProducts) setStagedProducts(savedProducts);
      if (savedUnplaced) setUnplacedProducts(savedUnplaced);
      setMessage("");
      return;
    }

    const controller = new AbortController();
    let alive = true;
    setStatus("loading");
    setImageUrl("");
    setFallback(false);
    setStagedProducts(products.slice(0, 4).map((item) => ({ sku: item.sku, name: item.name })));
    setUnplacedProducts([]);
    setMessage("");

    (async () => {
      try {
        const postVisualization = (includeContext: boolean) => {
          const requestBody: Record<string, unknown> = {
            project_id: projectId,
            active_sku: activeSkuRef.current || undefined,
          };
          if (includeContext && fallbackContextRef.current) {
            requestBody.room = fallbackContextRef.current.room;
            requestBody.skus = fallbackContextRef.current.skus;
            requestBody.room_photo_url = fallbackContextRef.current.room_photo_url;
          }
          return fetch("/api/room-visualization", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(requestBody),
            signal: controller.signal,
          });
        };

        let response = await postVisualization(false);
        // Serverless + local in-memory store: project bisa dibuat di instance
        // lain. Ulangi sekali dengan konteks snapshot agar server bisa
        // memvalidasi ulang dan tetap menjalankan compositing lokal.
        if (response.status === 404 && fallbackContextRef.current) {
          response = await postVisualization(true);
        }
        const payload = (await response.json().catch(() => ({}))) as AiVisualizationPayload;
        if (!alive) return;

        if (response.ok && payload.status === "ready" && typeof payload.image_url === "string" && payload.image_url) {
          const staged = (payload.products ?? []).map((item) => ({ sku: item.sku, name: item.name }));
          const unplaced = payload.unplaced_products ?? [];
          setStatus("ready");
          setImageUrl(payload.image_url);
          setFallback(Boolean(payload.fallback));
          setStagedProducts(staged);
          setUnplacedProducts(unplaced);
          setMessage(payload.message || "");
          onReadyRef.current?.({
            room_photo_url: payload.room_photo_url || roomPhotoUrl,
            ai_photo_url: payload.image_url,
            fallback: Boolean(payload.fallback),
            products: staged,
            unplaced,
          });
          return;
        }
        if (response.ok && payload.status === "skipped") {
          setStatus("skipped");
          setMessage(payload.message || "Belum ada furnitur yang bisa ditambahkan ke foto ruangan.");
          return;
        }
        setStatus("failed");
        setMessage(payload.message || payload.error || "Gagal membuat visualisasi foto AI.");
      } catch (error) {
        if (!alive || (error instanceof DOMException && error.name === "AbortError")) return;
        setStatus("failed");
        setMessage("Tidak dapat terhubung ke server untuk visualisasi foto AI.");
      }
    })();

    return () => {
      alive = false;
      controller.abort();
    };
    // `products` is only a loading/initial-fallback hint; keep it out of deps so
    // the request is not repeated when the parent re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, roomPhotoUrl, savedImageUrl, savedFallback, savedProducts, savedUnplaced, visualizationReady, attempt]);

  const shownProducts = products.slice(0, 4);

  const visualizationNote =
    "Produk IKEA divisualisasikan secara lokal (2D) ke dalam foto ruangan. Hasil merupakan ilustrasi penempatan produk, bukan tata letak akhir.";

  return (
    <section
      className="ss-ai-photo-panel"
      aria-labelledby="ai-photo-title"
      data-visualization-mode={fallback ? "local-2d" : "ai"}
    >
      <div className="ss-ai-photo-head">
        <div>
          <span className="ss-eyebrow">
            <Sparkles size={12} aria-hidden="true" /> AI Room Visualization
          </span>
          <h2 id="ai-photo-title">Foto Ruangan + Furnitur IKEA</h2>
        </div>
        {status === "ready" ? (
          <span className="ss-fit-pill is-high">
            <CheckCircle2 size={13} aria-hidden="true" /> Siap
          </span>
        ) : status === "loading" ? (
          <span className="ss-spec-chip">Memproses…</span>
        ) : null}
      </div>

      {status === "loading" ? (
        <div className="ss-ai-photo-loading" role="status" aria-live="polite">
          <span className="ss-ai-photo-loading-icon" aria-hidden="true">
            <LoaderCircle size={20} className="animate-spin" />
          </span>
          <p className="ss-ai-photo-loading-title">Memvisualisasikan produk IKEA ke dalam foto ruangan…</p>
          <p className="meta">
            {shownProducts.length > 0
              ? `Memvisualisasikan ${shownProducts.map((item) => item.name).join(", ")} ke dalam foto ruangan.`
              : "Menyesuaikan produk pilihan dengan foto ruangan Anda."}
          </p>
        </div>
      ) : null}

      {status === "ready" && imageUrl ? (
        <>
          <div className="ss-ai-photo-grid">
            <figure className="ss-ai-photo-figure">
              <div className="ss-ai-photo-frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={roomPhotoUrl} alt="Foto ruangan asli yang diunggah pengguna" loading="lazy" />
                <span className="ss-ai-photo-tag">Sebelum</span>
              </div>
              <figcaption className="ss-ai-photo-caption">Foto ruangan asli</figcaption>
            </figure>
            <figure className="ss-ai-photo-figure">
              <div className="ss-ai-photo-frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Pratinjau produk IKEA yang divisualisasikan ke dalam foto ruangan"
                  title={
                    stagedProducts.length > 0
                      ? `Produk di foto ini: ${stagedProducts.map((item) => item.name).join(", ")}`
                      : undefined
                  }
                  loading="lazy"
                />
                <span className="ss-ai-photo-tag is-ai">Pratinjau Produk di Ruangan</span>
              </div>
              <figcaption className="ss-ai-photo-caption">Simulasi Produk pada Foto Ruangan</figcaption>
            </figure>
          </div>

          <div className="ss-ai-photo-legend" aria-label="Produk yang divisualisasikan di foto ruangan">
            <p className="ss-ai-photo-legend-title">Produk di foto ini</p>
            {stagedProducts.length > 0 ? (
              <ul className="ss-ai-photo-legend-list">
                {stagedProducts.map((item) => (
                  <li key={item.sku}>
                    <span className="ss-ai-photo-legend-dot" aria-hidden="true" />
                    {item.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ss-ai-photo-legend-empty">Produk IKEA divisualisasikan ke dalam foto ruangan.</p>
            )}
            {unplacedProducts.length > 0 ? (
              <p className="ss-ai-photo-unplaced">
                <strong>Belum ditempatkan di foto:</strong>{" "}
                {unplacedProducts.map((item) => item.name).join(", ")} — tetap tersedia di daftar rekomendasi.
              </p>
            ) : null}
          </div>

          <div className="ss-ai-photo-actions">
            <p className="ss-ai-photo-note">{visualizationNote}</p>
            <a
              className="ss-text-link"
              href={imageUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buka gambar pratinjau produk di tab baru"
            >
              Buka gambar <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </>
      ) : null}

      {status === "failed" || status === "skipped" ? (
        <div className="ss-ai-photo-fallback" role="status">
          <div className="alert alert-error">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{message || "Visualisasi produk pada foto ruangan belum tersedia."}</span>
          </div>
          {status === "failed" ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setAttempt((value) => value + 1)}
            >
              <RotateCcw size={14} aria-hidden="true" /> Coba lagi
            </button>
          ) : (
            <span className="ss-ai-photo-skip">
              <ImagePlus size={15} aria-hidden="true" /> Tata letak Before / After tetap tersedia di bawah.
            </span>
          )}
        </div>
      ) : null}
    </section>
  );
}
