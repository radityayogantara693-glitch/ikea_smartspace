"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Archive,
  Armchair,
  Bed,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Coffee,
  Cpu,
  Database,
  DoorClosed,
  Info,
  LoaderCircle,
  Monitor,
  Ruler,
  Save,
  ShieldCheck,
  Tv,
  Utensils,
} from "lucide-react";
import type { AdminOverview } from "@/components/admin/types";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { ClearanceRule } from "@/lib/types";

const CATEGORY_ICONS: Record<string, typeof Ruler> = {
  Sofa: Armchair,
  Kursi: Armchair,
  "Meja Kopi": Coffee,
  "Rak Buku": BookOpen,
  Penyimpanan: Archive,
  "Meja Kerja": Monitor,
  "Tempat Tidur": Bed,
  Lemari: DoorClosed,
  "Meja Makan": Utensils,
  "TV Bench": Tv,
};

export function AdminSettings({
  overview,
  onRefresh,
}: {
  overview: AdminOverview;
  onRefresh: () => Promise<void>;
}) {
  const { rules, meta } = overview;
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const sofaRule = rules.find((rule) => rule.category === "Sofa") ?? rules[0];

  return (
    <div className="stack-l">
      <div className="ss-admin-section-head">
        <div>
          <h2 className="display display-md">Pengaturan</h2>
          <p className="ss-page-sub">Clearance per kategori dan status sistem.</p>
        </div>
        <span className="ss-spec-chip">
          <Ruler size={13} aria-hidden="true" /> {rules.length} kategori
        </span>
      </div>

      <div className="ss-settings-layout">
        <section className="panel overflow-hidden" aria-labelledby="settings-rules-title">
          <div className="px-5 py-4 border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 id="settings-rules-title" className="font-extrabold tracking-[-0.02em]">
                Aturan clearance per kategori
              </h3>
              <p className="meta mt-0.5">Ubah angka lalu klik Simpan pada baris tersebut.</p>
            </div>
            <span className="badge badge-neutral">Satuan cm · bilangan bulat</span>
          </div>

          {rules.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden="true">
                <Ruler size={26} />
              </span>
              <h3>Belum ada aturan clearance</h3>
              <p>Jalankan seed database untuk membuat aturan bawaan tiap kategori.</p>
            </div>
          ) : (
            <div>
              {rules.map((rule) => (
                <RuleRow
                  key={rule.id}
                  rule={rule}
                  onSaved={async (updated) => {
                    await onRefresh();
                    setToast({ type: "success", message: `Aturan ${updated.category} disimpan.` });
                  }}
                  onError={(message) => setToast({ type: "error", message })}
                />
              ))}
            </div>
          )}
        </section>

        <aside className="stack-m" aria-label="Informasi konfigurasi">
          <section className="panel panel-pad stack-m" aria-labelledby="settings-config-title">
            <div className="ss-admin-panel-head">
              <h3 id="settings-config-title" className="display display-sm">
                Status sistem
              </h3>
              <span className="ss-kpi-icon" aria-hidden="true">
                <ShieldCheck size={17} />
              </span>
            </div>
            <dl className="ss-config-list">
              <div>
                <dt>
                  <Cpu size={14} aria-hidden="true" /> AI Provider
                </dt>
                <dd>
                  <span className={`ss-spec-chip ${meta.ai_configured ? "ss-spec-chip-success" : ""}`}>
                    {meta.ai_configured ? "Aktif" : "Scoring lokal"}
                  </span>
                </dd>
              </div>
              <div>
                <dt>
                  <Database size={14} aria-hidden="true" /> Penyimpanan
                </dt>
                <dd>
                  <span className="ss-spec-chip">{meta.store_backend === "supabase" ? "Supabase" : "Lokal"}</span>
                </dd>
              </div>
              <div>
                <dt>
                  <ShieldCheck size={14} aria-hidden="true" /> PIN Admin
                </dt>
                <dd>
                  <span className="ss-spec-chip mono">NEXT_PUBLIC_ADMIN_PIN</span>
                </dd>
              </div>
              <div>
                <dt>
                  <Info size={14} aria-hidden="true" /> Terakhir dimuat
                </dt>
                <dd className="meta">{formatDateTime(meta.generated_at)}</dd>
              </div>
            </dl>
          </section>

          <details className="ss-details">
            <summary>
              <span>
                <Ruler size={16} aria-hidden="true" /> Rumus &amp; contoh
              </span>
              <ChevronDown size={17} className="ss-details-chevron" aria-hidden="true" />
            </summary>
            <div className="ss-details-body stack-s">
              <p className="ss-details-text">
                Ruang bersih = (P − 2C) × (L − 2C). Syarat muat: w + 2s ≤ W, d + f ≤ D, t ≤ T.
              </p>
              {sofaRule ? (
                <p className="meta">
                  Contoh {sofaRule.category}: 146 × 96 cm → {formatNumber(146 + 2 * sofaRule.side_clearance_cm)} ×{" "}
                  {formatNumber(96 + sofaRule.front_clearance_cm)} cm termasuk clearance {sofaRule.side_clearance_cm} cm
                  samping dan {sofaRule.front_clearance_cm} cm depan.
                </p>
              ) : null}
            </div>
          </details>

          <p className="meta">Perubahan aturan berlaku untuk rekomendasi berikutnya.</p>
        </aside>
      </div>

      <div aria-live="polite" className="sr-only">
        {toast?.message}
      </div>
      {toast ? (
        <div className={`toast ${toast.type === "error" ? "toast-error" : ""}`} role="status">
          {toast.type === "success" ? <CheckCircle2 size={18} aria-hidden="true" /> : <AlertCircle size={18} aria-hidden="true" />}
          <span>{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}

function RuleRow({
  rule,
  onSaved,
  onError,
}: {
  rule: ClearanceRule;
  onSaved: (updated: ClearanceRule) => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [front, setFront] = useState(String(rule.front_clearance_cm));
  const [side, setSide] = useState(String(rule.side_clearance_cm));
  const [notes, setNotes] = useState(rule.notes);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFront(String(rule.front_clearance_cm));
    setSide(String(rule.side_clearance_cm));
    setNotes(rule.notes);
  }, [rule.front_clearance_cm, rule.side_clearance_cm, rule.notes]);

  const dirty =
    front !== String(rule.front_clearance_cm) || side !== String(rule.side_clearance_cm) || notes !== rule.notes;
  const Icon = CATEGORY_ICONS[rule.category] ?? Ruler;
  const frontId = `admin-rule-front-${rule.id}`;
  const sideId = `admin-rule-side-${rule.id}`;
  const notesId = `admin-rule-notes-${rule.id}`;

  async function save() {
    const next: Record<string, string> = {};
    const frontNum = Number(front);
    const sideNum = Number(side);
    if (front === "" || !Number.isInteger(frontNum) || frontNum < 0 || frontNum > 200) {
      next.front_clearance_cm = "0–200 cm, bilangan bulat.";
    }
    if (side === "" || !Number.isInteger(sideNum) || sideNum < 0 || sideNum > 100) {
      next.side_clearance_cm = "0–100 cm, bilangan bulat.";
    }
    if (notes.trim().length > 200) next.notes = "Catatan maksimal 200 karakter.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      const response = await fetch(`/api/rules/${rule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          front_clearance_cm: frontNum,
          side_clearance_cm: sideNum,
          notes: notes.trim(),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        rule?: ClearanceRule;
        error?: string;
        errors?: Record<string, string>;
      };
      if (!response.ok || !data.rule) {
        setErrors(data.errors || {});
        onError(data.error || `Gagal menyimpan aturan ${rule.category}.`);
        return;
      }
      await onSaved(data.rule);
    } catch {
      onError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rule-card">
      <div className="rule-card-head">
        <div className="rule-identity rule-title">
          <span className="rule-title-icon" aria-hidden="true">
            <Icon size={19} />
          </span>
          <span className="min-w-0">
            <strong>{rule.category}</strong>
            <span>
              Butuh {formatNumber(Number(front) || 0)} cm ruang depan + {formatNumber(Number(side) || 0)} cm
              clearance samping di tiap sisi
            </span>
          </span>
        </div>

        <div className="rule-action">
          <button
            type="button"
            className={`btn btn-sm ${dirty ? "btn-primary" : "btn-secondary"}`}
            onClick={() => void save()}
            disabled={!dirty || saving}
            aria-label={`Simpan aturan clearance ${rule.category}`}
          >
            {saving ? <LoaderCircle size={15} className="animate-spin" aria-hidden="true" /> : <Save size={15} aria-hidden="true" />}
            {saving ? "Menyimpan…" : dirty ? "Simpan" : "Tersimpan"}
          </button>
        </div>
      </div>

      <div className="rule-fields">
        <div className="rule-field">
          <label htmlFor={frontId}>Depan (cm)</label>
          <input
            id={frontId}
            className="input"
            type="number"
            min={0}
            max={200}
            step={1}
            value={front}
            onChange={(event) => {
              setFront(event.target.value);
              setErrors((current) => ({ ...current, front_clearance_cm: "" }));
            }}
            aria-invalid={Boolean(errors.front_clearance_cm)}
            aria-describedby={errors.front_clearance_cm ? `${frontId}-error` : undefined}
          />
          {errors.front_clearance_cm ? (
            <p id={`${frontId}-error`} className="field-error mt-1">
              <AlertCircle size={12} aria-hidden="true" /> {errors.front_clearance_cm}
            </p>
          ) : null}
        </div>

        <div className="rule-field">
          <label htmlFor={sideId}>Samping (cm)</label>
          <input
            id={sideId}
            className="input"
            type="number"
            min={0}
            max={100}
            step={1}
            value={side}
            onChange={(event) => {
              setSide(event.target.value);
              setErrors((current) => ({ ...current, side_clearance_cm: "" }));
            }}
            aria-invalid={Boolean(errors.side_clearance_cm)}
            aria-describedby={errors.side_clearance_cm ? `${sideId}-error` : undefined}
          />
          {errors.side_clearance_cm ? (
            <p id={`${sideId}-error`} className="field-error mt-1">
              <AlertCircle size={12} aria-hidden="true" /> {errors.side_clearance_cm}
            </p>
          ) : null}
        </div>

        <div className="rule-field rule-notes">
          <label htmlFor={notesId}>Catatan</label>
          <input
            id={notesId}
            className="input"
            style={{ fontFamily: "var(--font-text)", fontSize: "0.84rem" }}
            type="text"
            value={notes}
            maxLength={200}
            onChange={(event) => {
              setNotes(event.target.value);
              setErrors((current) => ({ ...current, notes: "" }));
            }}
            placeholder="Alasan clearance…"
            aria-invalid={Boolean(errors.notes)}
            aria-describedby={errors.notes ? `${notesId}-error` : undefined}
          />
          {errors.notes ? (
            <p id={`${notesId}-error`} className="field-error mt-1">
              <AlertCircle size={12} aria-hidden="true" /> {errors.notes}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
