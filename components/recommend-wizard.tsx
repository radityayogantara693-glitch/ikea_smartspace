"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Armchair,
  ArrowLeft,
  ArrowRight,
  Bed,
  Check,
  ChevronDown,
  ImagePlus,
  LoaderCircle,
  Monitor,
  Palette,
  Ruler,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import { ProductImage } from "@/components/product-image";
import { RecommendResults } from "@/components/recommend-results";
import { formatCompactIDR, formatNumber } from "@/lib/format";
import { INTERIOR_IMAGES } from "@/lib/product-images";
import {
  ALL_PRODUCT_TYPES_LABEL,
  normalizeProductTypes,
  parseProductTypeInput,
  PRODUCT_TYPE_CHIPS,
} from "@/lib/product-types";
import {
  clearRecommendSnapshot,
  readRecommendSnapshot,
  saveRecommendResultPreservingVisualization,
  saveRecommendSnapshot,
  updateRecommendSnapshotVisualization,
  type SnapshotVisualization,
} from "@/lib/recommend-snapshot";
import {
  ROOM_TYPES,
  STYLES,
  type Confidence,
  type FitCheckResponse,
  type FitCheckResult,
  type RecommendationItem,
  type RecommendResultData,
  type RoomProfile,
  type RoomType,
} from "@/lib/types";

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const BUDGET_PRESETS = [3_000_000, 5_000_000, 8_000_000, 12_000_000, 20_000_000];

const ROOM_OPTIONS: Array<{ value: RoomType; icon: typeof Bed; desc: string }> = [
  { value: "Kamar Tidur", icon: Bed, desc: "Tempat tidur, lemari, meja." },
  { value: "Ruang Tamu", icon: Armchair, desc: "Sofa, meja kopi, TV bench." },
  { value: "Ruang Kerja", icon: Monitor, desc: "Meja kerja, kursi, penyimpanan." },
  { value: "Dapur", icon: Utensils, desc: "Meja makan, meja servis, troli." },
];

const STYLE_OPTIONS: Array<{ value: string; desc: string; image: string; alt: string }> = [
  {
    value: "Minimalis",
    desc: "Bersih, netral, tanpa hiasan.",
    image: INTERIOR_IMAGES.bedroom,
    alt: "Kamar tidur bergaya minimalis dengan furnitur putih",
  },
  {
    value: "Modern",
    desc: "Kontras tegas, geometris.",
    image: INTERIOR_IMAGES.workspace,
    alt: "Ruang kerja bergaya modern dengan meja putih dan aksen biru",
  },
  {
    value: "Scandinavian",
    desc: "Kayu terang, hangat, lapang.",
    image: INTERIOR_IMAGES.livingRoom,
    alt: "Ruang keluarga bergaya Scandinavian dengan sofa dan tanaman hijau",
  },
  {
    value: "Industrial",
    desc: "Metal, gelap, utilitas terbuka.",
    image: INTERIOR_IMAGES.study,
    alt: "Ruang belajar bergaya industrial dengan rak buku kayu dan hitam",
  },
];

const STEPS = [
  { label: "Ukuran Ruangan", short: "Ukuran", icon: Ruler },
  { label: "Jenis Ruangan", short: "Ruangan", icon: Armchair },
  { label: "Gaya Interior", short: "Gaya", icon: Palette },
  { label: "Anggaran", short: "Anggaran", icon: Wallet },
] as const;

const FIELD_ORDER = ["length_cm", "width_cm", "height_cm", "clearance_cm", "budget_idr"];

interface LayoutInfo {
  url?: string;
  notes: string;
  confidence: Confidence;
  source: "vision" | "manual" | "none";
}

export interface RecommendWizardProps {
  initialResult?: RecommendResultData | null;
  initialRoomType?: string;
  initialStyle?: string;
}

function toNumber(value: string): number {
  return Number(value.replace(",", "."));
}

function isValidRoomType(value: string | undefined): value is RoomType {
  return Boolean(value && ROOM_TYPES.includes(value as RoomType));
}

function isValidStyle(value: string | undefined): value is string {
  return Boolean(value && STYLES.includes(value as (typeof STYLES)[number]));
}

export function RecommendWizard({ initialResult = null, initialRoomType, initialStyle }: RecommendWizardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [result, setResult] = useState<RecommendResultData | null>(initialResult);
  // Prevents a flash of the empty form while the sessionStorage snapshot is
  // being read on the client (SSR has no access to sessionStorage).
  const [ready, setReady] = useState<boolean>(Boolean(initialResult));
  // Restored Before/After SVG + optional AI photo URLs. Gating the conditional
  // AI photo panel on visualizationReady avoids duplicate image-model calls
  // during snapshot hydration.
  const [savedVisualization, setSavedVisualization] = useState<SnapshotVisualization | null>(null);
  const [visualizationReady, setVisualizationReady] = useState(false);

  const [length, setLength] = useState("320");
  const [width, setWidth] = useState("280");
  const [height, setHeight] = useState("270");
  const [clearance, setClearance] = useState("50");

  const [roomType, setRoomType] = useState<RoomType>(isValidRoomType(initialRoomType) ? initialRoomType : "Ruang Tamu");
  const [style, setStyle] = useState<string>(isValidStyle(initialStyle) ? initialStyle : "Scandinavian");

  const [budget, setBudget] = useState("6000000");
  const [productTypes, setProductTypes] = useState<string[]>([]);
  const [productTypeInput, setProductTypeInput] = useState("");
  const [layout, setLayout] = useState<LayoutInfo | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [uploadName, setUploadName] = useState("");
  const [uploadSize, setUploadSize] = useState(0);
  const [uploadError, setUploadError] = useState("");
  const [uploadBusy, setUploadBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function hydrateFormFromRoom(room: RoomProfile) {
    setLength(String(Math.round(room.length_cm)));
    setWidth(String(Math.round(room.width_cm)));
    setHeight(String(Math.round(room.height_cm || 270)));
    setClearance(String(Math.round(room.clearance_cm)));
    if (isValidRoomType(room.room_type)) setRoomType(room.room_type);
    if (isValidStyle(room.style)) setStyle(room.style);
    if (Number.isFinite(room.budget_idr) && room.budget_idr > 0) setBudget(String(Math.round(room.budget_idr)));
    setProductTypes(normalizeProductTypes(room.product_types ?? []));
    setProductTypeInput("");
  }

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  // Restore the last recommendation snapshot on mount, or persist an explicit
  // ?result=<project_id> payload. No snapshot → stay on the normal form.
  useEffect(() => {
    if (initialResult) {
      const preserved = saveRecommendResultPreservingVisualization(initialResult);
      hydrateFormFromRoom(initialResult.room);
      setSavedVisualization(preserved.visualization);
      setVisualizationReady(true);
      setResult(initialResult);
      setReady(true);
      return;
    }
    const snapshot = readRecommendSnapshot();
    if (snapshot) {
      setResult(snapshot.result);
      hydrateFormFromRoom(snapshot.result.room);
      setSavedVisualization(snapshot.visualization);
      // Preserve Next.js's internal history state so router.back() from a
      // product detail page can reconcile this entry correctly.
      window.history.replaceState(window.history.state, "", `/recommend?result=${snapshot.result.projectId}`);
    }
    setVisualizationReady(true);
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialResult]);

  const handleVisualization = useCallback((projectId: string, visualization: Partial<SnapshotVisualization>) => {
    updateRecommendSnapshotVisualization(projectId, visualization);
  }, []);

  const parsed = useMemo(() => {
    const l = toNumber(length);
    const w = toNumber(width);
    const h = toNumber(height);
    const c = toNumber(clearance);
    const valid =
      Number.isFinite(l) &&
      Number.isFinite(w) &&
      Number.isFinite(c) &&
      l >= 100 &&
      w >= 100 &&
      l - 2 * c >= 100 &&
      w - 2 * c >= 100;
    return {
      length: valid ? l : 320,
      width: valid ? w : 280,
      height: Number.isFinite(h) && h > 0 ? h : 270,
      clearance: valid ? c : 50,
      valid,
      usableWidth: valid ? l - 2 * c : 220,
      usableDepth: valid ? w - 2 * c : 180,
      area: valid ? l * w : 89600,
    };
  }, [length, width, height, clearance]);

  const budgetNumber = Number(budget.replace(/\D/g, "")) || 0;
  const customProductTypes = productTypes.filter(
    (type) => !PRODUCT_TYPE_CHIPS.some((chip) => chip.toLowerCase() === type.toLowerCase()),
  );
  const allProductTypesSelected =
    productTypes.length === 0 && productTypeInput.trim() === "";

  function scrollTop() {
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  }

  function clearError(key: string) {
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function focusFirstError(nextErrors: Record<string, string>) {
    const first = FIELD_ORDER.find((key) => nextErrors[key]);
    if (!first) return;
    const ids: Record<string, string> = {
      length_cm: "rec-length",
      width_cm: "rec-width",
      height_cm: "rec-height",
      clearance_cm: "rec-clearance",
      budget_idr: "rec-budget",
    };
    window.setTimeout(() => document.getElementById(ids[first])?.focus(), 50);
  }

  function validateStep1(): Record<string, string> {
    const next: Record<string, string> = {};
    const l = toNumber(length);
    const w = toNumber(width);
    const h = toNumber(height);
    const c = toNumber(clearance);
    if (!Number.isFinite(l) || l < 100 || l > 2000) next.length_cm = "Panjang 100–2.000 cm.";
    if (!Number.isFinite(w) || w < 100 || w > 2000) next.width_cm = "Lebar 100–2.000 cm.";
    if (height.trim() !== "" && (!Number.isFinite(h) || h < 150 || h > 600)) next.height_cm = "Tinggi 150–600 cm.";
    if (!Number.isFinite(c) || c < 0 || c > 300) next.clearance_cm = "Clearance 0–300 cm.";
    if (!next.length_cm && !next.width_cm && !next.clearance_cm) {
      if (l - 2 * c < 100) next.clearance_cm = "Ruang bersih minimal 100 cm di tiap sisi.";
      else if (w - 2 * c < 100) next.clearance_cm = "Ruang bersih minimal 100 cm di tiap sisi.";
    }
    return next;
  }

  function goToStep(target: 2 | 3 | 4) {
    setErrors({});
    if (target === 2) {
      const nextErrors = validateStep1();
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        focusFirstError(nextErrors);
        return;
      }
    }
    setStep(target);
    scrollTop();
  }

  function handleBudgetInput(value: string) {
    setBudget(value.replace(/\D/g, "").slice(0, 11));
    clearError("budget_idr");
  }

  function commitProductTypeInput(value = productTypeInput) {
    const parsed = parseProductTypeInput(value);
    if (parsed.length === 0) {
      if (value.trim() === "" || ALL_PRODUCT_TYPES_LABEL.toLowerCase() === value.trim().toLowerCase()) {
        setProductTypeInput("");
      }
      return;
    }
    setProductTypes((current) => normalizeProductTypes([...current, ...parsed]));
    setProductTypeInput("");
  }

  function toggleProductType(type: string) {
    if (productTypeInput.trim()) commitProductTypeInput();
    setProductTypes((current) => {
      const exists = current.some((item) => item.toLowerCase() === type.toLowerCase());
      if (exists) return current.filter((item) => item.toLowerCase() !== type.toLowerCase());
      return normalizeProductTypes([...current, type]);
    });
  }

  function clearProductTypes() {
    setProductTypes([]);
    setProductTypeInput("");
  }

  function handleProductTypeKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === "," || event.key === ";") {
      if (event.key === "Enter" && productTypeInput.trim() === "") return;
      event.preventDefault();
      commitProductTypeInput();
      return;
    }
    if (event.key === "Backspace" && productTypeInput === "" && productTypes.length > 0) {
      setProductTypes((current) => current.slice(0, -1));
    }
  }

  function revokePreview() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }

  function removeUpload() {
    revokePreview();
    setImagePreview("");
    setLayout(null);
    setUploadName("");
    setUploadSize(0);
    setUploadError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleFile(file: File | undefined | null) {
    if (!file) return;
    setUploadError("");
    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError("Gunakan JPEG, PNG, atau WebP.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setUploadError("Ukuran gambar melebihi 4 MB.");
      return;
    }

    setUploadBusy(true);
    const objectUrl = URL.createObjectURL(file);
    revokePreview();
    previewUrlRef.current = objectUrl;
    setImagePreview(objectUrl);
    setUploadName(file.name);
    setUploadSize(file.size);

    try {
      const form = new FormData();
      form.append("length_cm", length);
      form.append("width_cm", width);
      form.append("height_cm", height);
      form.append("clearance_cm", clearance);
      form.append("image", file);
      const response = await fetch("/api/fit-check", { method: "POST", body: form });
      const data = (await response.json().catch(() => ({}))) as Partial<FitCheckResponse> & { error?: string };
      if (!response.ok) {
        setUploadError(data.error || "Gagal memeriksa gambar.");
        return;
      }

      setLayout({
        url: data.layout_image_url,
        notes: data.extracted_notes || "",
        confidence: data.confidence ?? "high",
        source: data.extraction_source ?? "manual",
      });

      const extracted = data.extracted_dimensions;
      if (extracted && (extracted.length_cm !== undefined || extracted.width_cm !== undefined)) {
        if (extracted.length_cm !== undefined) setLength(String(extracted.length_cm));
        if (extracted.width_cm !== undefined) setWidth(String(extracted.width_cm));
        if (extracted.height_cm !== undefined) setHeight(String(extracted.height_cm));
        if (extracted.clearance_cm !== undefined) setClearance(String(extracted.clearance_cm));
      }
    } catch {
      setUploadError("Tidak dapat terhubung ke server.");
    } finally {
      setUploadBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function submitRecommendation(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError("");
    const nextErrors: Record<string, string> = {};
    if (!Number.isFinite(budgetNumber) || budgetNumber < 500_000 || budgetNumber > 500_000_000) {
      nextErrors.budget_idr = "Anggaran Rp 500.000–Rp 500.000.000.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstError(nextErrors);
      return;
    }

    const selectedProductTypes = normalizeProductTypes([...productTypes, ...parseProductTypeInput(productTypeInput)]);
    setProductTypes(selectedProductTypes);
    setProductTypeInput("");
    await runRecommendation(selectedProductTypes);
  }

  async function runRecommendation(selectedProductTypes: string[]) {
    setSubmitting(true);
    scrollTop();
    try {
      const roomName = `${roomType} ${style}`;
      const response = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_types: selectedProductTypes,
          room: {
            name: roomName,
            room_type: roomType,
            style,
            length_cm: Math.round(toNumber(length)),
            width_cm: Math.round(toNumber(width)),
            height_cm: Math.round(parsed.height),
            clearance_cm: Math.round(toNumber(clearance)),
            budget_idr: budgetNumber,
            categories: [],
            product_types: selectedProductTypes,
            layout_image_url: layout?.url,
            extracted_notes: layout?.notes || undefined,
            confidence: layout?.confidence ?? "high",
          },
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        project_id?: string;
        customer_name?: string;
        room?: RoomProfile;
        fit_check?: FitCheckResult;
        recommendations?: RecommendationItem[];
        summary?: string;
        fit_count?: number;
        total_evaluated?: number;
        fit_pass_rate?: number;
        engine?: string;
        model?: string;
        error?: string;
      };
      if (!response.ok || !data.project_id || !data.recommendations || !data.room || !data.fit_check) {
        setSubmitError(data.error || "Gagal menyusun rekomendasi. Coba lagi.");
        return;
      }

      const nextResult: RecommendResultData = {
        projectId: data.project_id,
        projectName: data.room.name,
        customerName: data.customer_name || "Pelanggan Demo",
        createdAt: new Date().toISOString(),
        room: data.room,
        fitCheck: data.fit_check,
        recommendations: data.recommendations,
        summary: data.summary || "",
        fitCount: data.fit_count ?? 0,
        totalEvaluated: data.total_evaluated ?? data.recommendations.length,
        fitPassRate: data.fit_pass_rate ?? 0,
        engine: data.engine ?? "deterministic",
        model: data.model ?? "roomfit-scoring-v1",
      };
      setSavedVisualization(null);
      setVisualizationReady(true);
      setResult(nextResult);
      // Persist per-tab snapshot so reload / returning from product detail
      // restores this result without re-filling the form. The layout API will
      // enrich it with validated Before/After image URLs via handleVisualization.
      saveRecommendSnapshot(nextResult, null);
      window.history.replaceState(window.history.state, "", `/recommend?result=${data.project_id}`);
      scrollTop();
    } catch {
      setSubmitError("Tidak dapat terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  function restart() {
    revokePreview();
    clearRecommendSnapshot();
    setResult(null);
    setSavedVisualization(null);
    setVisualizationReady(false);
    setStep(1);
    setLayout(null);
    setImagePreview("");
    setUploadName("");
    setUploadSize(0);
    setUploadError("");
    setSubmitError("");
    setErrors({});
    window.history.replaceState(window.history.state, "", "/recommend");
    scrollTop();
  }

  /** Empty-state quick action: remove the product-type filter and re-run. */
  async function showAllProductTypes() {
    setProductTypes([]);
    setProductTypeInput("");
    setResult(null);
    setStep(4);
    setErrors({});
    setSubmitError("");
    await runRecommendation([]);
  }

  /** Empty-state quick action: keep inputs, clear snapshot, jump to step 4. */
  function editFilters() {
    clearRecommendSnapshot();
    setResult(null);
    setSavedVisualization(null);
    setVisualizationReady(false);
    setStep(4);
    setErrors({});
    setSubmitError("");
    window.history.replaceState(window.history.state, "", "/recommend");
    scrollTop();
  }

  return (
    <div className="ss-planner">
      <div className="container stack-l">
        {!ready ? (
          <div className="panel ss-loading-card" role="status" aria-live="polite">
            <span className="ss-loading-pulse" aria-hidden="true">
              <LoaderCircle size={24} className="animate-spin" />
            </span>
            <h2 className="display display-sm">Memuat hasil rekomendasi…</h2>
          </div>
        ) : result ? (
          <RecommendResults
            key={result.projectId}
            data={result}
            onRestart={restart}
            onShowAllTypes={showAllProductTypes}
            onEditFilters={editFilters}
            onVisualization={handleVisualization}
            initialVisualization={savedVisualization}
            visualizationReady={visualizationReady}
          />
        ) : (
          <div className="ss-planner-layout">
            <aside className="ss-planner-aside" aria-label="Langkah Room Planner">
              <div className="ss-planner-intro">
                <span className="ss-eyebrow">SmartSpace · Room Planner</span>
                <h1 className="display display-md">Rencanakan ruanganmu</h1>
                <p className="ss-page-sub">Empat langkah singkat, hasil langsung tata letaknya.</p>
              </div>

              <ol className="ss-vstepper" aria-label="Langkah rekomendasi ruangan">
                {STEPS.map((item, index) => {
                  const number = (index + 1) as 1 | 2 | 3 | 4;
                  const state = step === number ? "active" : step > number ? "done" : "upcoming";
                  const Icon = item.icon;
                  return (
                    <li key={item.label}>
                      <button
                        type="button"
                        className="ss-vstep"
                        data-state={state}
                        aria-current={state === "active" ? "step" : undefined}
                        onClick={() => {
                          if (number < step && !submitting) goToStep(number as 2 | 3 | 4);
                        }}
                        disabled={number >= step || submitting}
                      >
                        <span className="ss-vstep-num" aria-hidden="true">
                          {state === "done" ? <Check size={15} /> : number}
                        </span>
                        <span className="ss-vstep-icon" aria-hidden="true">
                          <Icon size={18} />
                        </span>
                        <span className="ss-vstep-label">
                          <strong>{item.label}</strong>
                          <small>
                            {number === 1
                              ? "Panjang, lebar, tinggi"
                              : number === 2
                                ? "Kamar, ruang tamu, kerja, dapur"
                                : number === 3
                                  ? "4 gaya interior pilihan"
                                  : "Budget & sketsa ruangan"}
                          </small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              <div className="ss-planner-photo">
                <ProductImage
                  src={INTERIOR_IMAGES.livingRoomDetail}
                  alt="Sudut ruang keluarga IKEA dengan sofa, lampu lantai, dan tanaman hijau"
                />
                <span>Inspirasi nyata dari katalog IKEA</span>
              </div>

              <div className="ss-planner-aside-summary">
                <span className="ss-spec-chip">
                  <Ruler size={12} aria-hidden="true" /> {formatNumber(parsed.length)} × {formatNumber(parsed.width)} cm
                </span>
                <span className="ss-spec-chip">{roomType}</span>
                <span className="ss-spec-chip">{style}</span>
                {productTypes.length > 0 ? (
                  <span className="ss-spec-chip">Jenis: {productTypes.join(", ")}</span>
                ) : null}
              </div>
            </aside>

            <div className="ss-planner-main">
              <div
                key={submitting ? "loading" : `step-${step}`}
                className="ss-step-panel"
                aria-live={submitting ? "polite" : undefined}
              >
              {submitting ? (
                <div className="panel ss-loading-card" role="status" aria-live="polite">
                  <span className="ss-loading-pulse" aria-hidden="true">
                    <Sparkles size={26} />
                  </span>
                  <h2 className="display display-sm">Menyusun rekomendasi…</h2>
                  <ul className="ss-loading-steps">
                    {["Ruang bersih", "Cek clearance", "% Fit & denah"].map((line) => (
                      <li key={line}>
                        <LoaderCircle size={13} className="animate-spin" aria-hidden="true" /> {line}
                      </li>
                    ))}
                  </ul>
                  <div className="ss-ai-skeleton" aria-hidden="true">
                    <span className="ss-skeleton ss-skeleton-banner" />
                    <div className="ss-skeleton-grid">
                      <span className="ss-skeleton ss-skeleton-block" />
                      <div className="ss-skeleton-lines">
                        <span className="ss-skeleton ss-skeleton-line" />
                        <span className="ss-skeleton ss-skeleton-line is-short" />
                        <span className="ss-skeleton ss-skeleton-line" />
                        <span className="ss-skeleton ss-skeleton-line is-short" />
                      </div>
                    </div>
                  </div>
                </div>
              ) : step === 1 ? (
                <section className="panel ss-planner-card stack-m" aria-labelledby="step1-title">
                  <div className="stack-xs">
                    <h2 id="step1-title" className="display display-sm">
                      Ceritakan kebutuhan ruangmu
                    </h2>
                    <p className="ss-page-sub">
                      Masukkan ukuran ruangan dan preferensi Anda untuk mendapatkan rekomendasi terbaik.
                    </p>
                  </div>

                  <div className="ss-form-section stack-s">
                    <h3 className="ss-form-section-title">Ukuran Ruangan</h3>
                    <div className="form-grid-2">
                      <NumberField
                        id="rec-length"
                        label="Panjang"
                        value={length}
                        onChange={(value) => {
                          setLength(value);
                          clearError("length_cm");
                          clearError("clearance_cm");
                        }}
                        error={errors.length_cm}
                      />
                      <NumberField
                        id="rec-width"
                        label="Lebar"
                        value={width}
                        onChange={(value) => {
                          setWidth(value);
                          clearError("width_cm");
                          clearError("clearance_cm");
                        }}
                        error={errors.width_cm}
                      />
                      <NumberField
                        id="rec-height"
                        label="Tinggi plafon (opsional)"
                        value={height}
                        onChange={(value) => {
                          setHeight(value);
                          clearError("height_cm");
                        }}
                        error={errors.height_cm}
                      />
                      <NumberField
                        id="rec-clearance"
                        label="Clearance minimum"
                        value={clearance}
                        onChange={(value) => {
                          setClearance(value);
                          clearError("clearance_cm");
                        }}
                        error={errors.clearance_cm}
                      />
                    </div>
                  </div>

                  <details className="ss-details">
                    <summary>
                      <span>
                        <Ruler size={16} aria-hidden="true" /> Detail ukuran
                      </span>
                      <ChevronDown size={17} className="ss-details-chevron" aria-hidden="true" />
                    </summary>
                    <div className="ss-details-body stack-xs">
                      <p className="ss-details-text">
                        Ruang bersih = (panjang − 2 × clearance) × (lebar − 2 × clearance) ={" "}
                        <strong className="mono">
                          {formatNumber(Math.max(0, parsed.usableWidth))} × {formatNumber(Math.max(0, parsed.usableDepth))} cm
                        </strong>
                        .
                      </p>
                      <p className="meta">Clearance adalah ruang bebas dari dinding di setiap sisi. Tinggi kosong memakai 270 cm.</p>
                    </div>
                  </details>

                  <div className="ss-step-actions">
                    <span className="meta">Langkah 1 dari 4</span>
                    <button type="button" className="btn btn-primary btn-lg" onClick={() => goToStep(2)}>
                      Lanjutkan <ArrowRight size={17} aria-hidden="true" />
                    </button>
                  </div>
                </section>
              ) : step === 2 ? (
                <section className="panel ss-planner-card stack-m" aria-labelledby="step2-title">
                  <div className="stack-xs">
                    <h2 id="step2-title" className="display display-sm">
                      Jenis Ruangan
                    </h2>
                    <p className="ss-page-sub">Pilih satu, furnitur diprioritaskan sesuai ruang.</p>
                  </div>

                  <fieldset className="border-0 p-0 m-0">
                    <legend className="sr-only">Pilih jenis ruangan</legend>
                    <div className="ss-room-grid">
                      {ROOM_OPTIONS.map((option) => {
                        const Icon = option.icon;
                        return (
                          <label key={option.value} className="ss-room-card">
                            <input
                              type="radio"
                              name="room_type"
                              value={option.value}
                              checked={roomType === option.value}
                              onChange={() => setRoomType(option.value)}
                            />
                            <span className="ss-room-icon" aria-hidden="true">
                              <Icon size={22} />
                            </span>
                            <span className="ss-choice-copy">
                              <strong>{option.value}</strong>
                              <small>{option.desc}</small>
                            </span>
                            <span className="ss-choice-radio" aria-hidden="true">
                              {roomType === option.value ? <Check size={13} /> : null}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="ss-step-actions">
                    <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>
                      <ArrowLeft size={17} aria-hidden="true" /> Kembali
                    </button>
                    <button type="button" className="btn btn-primary btn-lg" onClick={() => goToStep(3)}>
                      Lanjutkan <ArrowRight size={17} aria-hidden="true" />
                    </button>
                  </div>
                </section>
              ) : step === 3 ? (
                <section className="panel ss-planner-card stack-m" aria-labelledby="step3-title">
                  <div className="stack-xs">
                    <h2 id="step3-title" className="display display-sm">
                      Gaya Interior
                    </h2>
                    <p className="ss-page-sub">Gaya yang cocok menambah skor % Fit.</p>
                  </div>

                  <fieldset className="border-0 p-0 m-0">
                    <legend className="sr-only">Pilih gaya interior</legend>
                    <div className="ss-style-grid">
                      {STYLE_OPTIONS.map((option) => (
                        <label key={option.value} className="ss-style-option">
                          <input
                            type="radio"
                            name="style"
                            value={option.value}
                            checked={style === option.value}
                            onChange={() => setStyle(option.value)}
                          />
                          <span className="ss-style-photo">
                            <ProductImage src={option.image} alt={option.alt} />
                            <span className="ss-choice-radio" aria-hidden="true">
                              {style === option.value ? <Check size={13} /> : null}
                            </span>
                          </span>
                          <span className="ss-style-meta">
                            <strong>{option.value}</strong>
                            <small>{option.desc}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <div className="ss-step-actions">
                    <button type="button" className="btn btn-secondary" onClick={() => setStep(2)}>
                      <ArrowLeft size={17} aria-hidden="true" /> Kembali
                    </button>
                    <button type="button" className="btn btn-primary btn-lg" onClick={() => goToStep(4)}>
                      Lanjutkan <ArrowRight size={17} aria-hidden="true" />
                    </button>
                  </div>
                </section>
              ) : (
                <form className="panel ss-planner-card stack-m" onSubmit={submitRecommendation} noValidate aria-labelledby="step4-title">
                  <div className="stack-xs">
                    <h2 id="step4-title" className="display display-sm">
                      Anggaran &amp; Sketsa
                    </h2>
                    <p className="ss-page-sub">Atur budget dan opsional: unggah sketsa untuk membaca ukuran.</p>
                  </div>

                  <div aria-live="assertive">
                    {submitError ? (
                      <div className="alert alert-error" role="alert">
                        <AlertCircle size={17} aria-hidden="true" />
                        <span>{submitError}</span>
                      </div>
                    ) : null}
                  </div>

                  <div className="ss-type-field">
                    <div className="field">
                      <label htmlFor="rec-product-types">Jenis produk (opsional)</label>
                      <div className="ss-type-chips" role="group" aria-label="Pilih cepat jenis produk">
                        <button
                          type="button"
                          className="chip"
                          aria-pressed={allProductTypesSelected}
                          onClick={clearProductTypes}
                        >
                          {ALL_PRODUCT_TYPES_LABEL}
                        </button>
                        {PRODUCT_TYPE_CHIPS.map((type) => {
                          const selected = productTypes.some((item) => item.toLowerCase() === type.toLowerCase());
                          return (
                            <button
                              key={type}
                              type="button"
                              className="chip"
                              aria-pressed={selected}
                              onClick={() => toggleProductType(type)}
                            >
                              {type}
                            </button>
                          );
                        })}
                      </div>
                      <div className="ss-type-input-row">
                        <input
                          id="rec-product-types"
                          className="input"
                          value={productTypeInput}
                          onChange={(event) => setProductTypeInput(event.target.value)}
                          onKeyDown={handleProductTypeKeyDown}
                          onBlur={() => {
                            if (productTypeInput.trim()) commitProductTypeInput();
                          }}
                          maxLength={100}
                          placeholder="Ketik jenis lain, pisahkan dengan koma…"
                          autoComplete="off"
                          aria-describedby="rec-product-types-hint"
                        />
                      </div>
                      {customProductTypes.length > 0 ? (
                        <div className="ss-type-custom" aria-label="Jenis produk tambahan">
                          {customProductTypes.map((type) => (
                            <button
                              key={type}
                              type="button"
                              className="ss-type-tag"
                              onClick={() => toggleProductType(type)}
                              aria-label={`Hapus jenis produk ${type}`}
                            >
                              {type} <X size={12} aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      ) : null}
                      <p id="rec-product-types-hint" className="field-hint">
                        Pilih satu atau lebih; kosongkan untuk semua jenis.
                      </p>
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="field">
                      <label htmlFor="rec-budget">Anggaran maksimum</label>
                      <div className="input-group">
                        <span className="input-prefix" aria-hidden="true">
                          Rp
                        </span>
                        <input
                          id="rec-budget"
                          className="input has-prefix"
                          inputMode="numeric"
                          value={formatNumber(budgetNumber)}
                          onChange={(event) => handleBudgetInput(event.target.value)}
                          aria-invalid={Boolean(errors.budget_idr)}
                          aria-describedby={errors.budget_idr ? "rec-budget-error" : undefined}
                        />
                      </div>
                      {errors.budget_idr ? (
                        <p id="rec-budget-error" className="field-error">
                          <AlertCircle size={14} aria-hidden="true" /> {errors.budget_idr}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2" role="group" aria-label="Pilihan anggaran cepat">
                    {BUDGET_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="chip"
                        aria-pressed={budgetNumber === preset}
                        onClick={() => {
                          setBudget(String(preset));
                          clearError("budget_idr");
                        }}
                      >
                        {formatCompactIDR(preset)}
                      </button>
                    ))}
                  </div>

                  <hr className="divider" />

                  <div className="stack-s">
                    <h3 className="field-label">Sketsa ruangan (opsional)</h3>

                    <input
                      ref={fileInputRef}
                      id="rec-floorplan-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      tabIndex={-1}
                      onChange={(event) => void handleFile(event.target.files?.[0])}
                    />

                    {imagePreview ? (
                      <div className="upload-preview">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={imagePreview} alt={`Pratinjau sketsa ${uploadName || "ruangan"}`} />
                        <div className="stack-xs min-w-0">
                          <p className="font-bold text-sm break-anywhere">{uploadName || "Sketsa ruangan"}</p>
                          <p className="meta">{Math.max(1, Math.round(uploadSize / 1024))} KB</p>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={uploadBusy}
                            >
                              <ImagePlus size={15} aria-hidden="true" /> Ganti
                            </button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={removeUpload} disabled={uploadBusy}>
                              <Trash2 size={15} aria-hidden="true" /> Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={`dropzone ${dragOver ? "dragging" : ""}`}
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(event) => {
                          event.preventDefault();
                          setDragOver(true);
                        }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={(event) => {
                          event.preventDefault();
                          setDragOver(false);
                          void handleFile(event.dataTransfer.files?.[0]);
                        }}
                        disabled={uploadBusy}
                        aria-describedby="rec-upload-hint"
                      >
                        <span className="dropzone-icon" aria-hidden="true">
                          {uploadBusy ? <LoaderCircle size={19} className="animate-spin" /> : <Upload size={19} />}
                        </span>
                        <span className="font-bold text-sm text-[var(--ink)]">
                          {uploadBusy ? "Membaca sketsa…" : "Tarik gambar atau klik untuk memilih"}
                        </span>
                        <span id="rec-upload-hint" className="meta">
                          JPEG, PNG, WebP · maks. 4 MB
                        </span>
                      </button>
                    )}

                    <div aria-live="polite">
                      {uploadError ? (
                        <div className="alert alert-error" role="alert">
                          <AlertCircle size={17} aria-hidden="true" />
                          <span>{uploadError}</span>
                        </div>
                      ) : null}
                    </div>

                    {layout ? (
                      <details className="ss-details">
                        <summary>
                          <span>
                            <ShieldCheck size={16} aria-hidden="true" /> Catatan AI
                          </span>
                          <ChevronDown size={17} className="ss-details-chevron" aria-hidden="true" />
                        </summary>
                        <div className="ss-details-body stack-xs">
                          <p className="ss-details-text">{layout.notes || "Sketsa tersimpan untuk rencana ini."}</p>
                          <p className="meta">
                            Kepercayaan {layout.confidence} · sumber {layout.source === "vision" ? "Vision AI" : "manual"}.
                          </p>
                        </div>
                      </details>
                    ) : null}
                  </div>

                  <div className="ss-step-actions">
                    <button type="button" className="btn btn-secondary" onClick={() => setStep(3)} disabled={uploadBusy}>
                      <ArrowLeft size={17} aria-hidden="true" /> Kembali
                    </button>
                    <button type="submit" className="btn btn-primary btn-lg" disabled={submitting || uploadBusy}>
                      <Sparkles size={17} aria-hidden="true" />
                      {submitting ? "Menyusun…" : "Lihat Rekomendasi"}
                    </button>
                  </div>
                </form>
              )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const errorId = `${id}-error`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-group">
        <input
          id={id}
          className="input"
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
        />
        <span className="input-suffix" aria-hidden="true">
          cm
        </span>
      </div>
      {error ? (
        <p id={errorId} className="field-error">
          <AlertCircle size={14} aria-hidden="true" /> {error}
        </p>
      ) : null}
    </div>
  );
}
