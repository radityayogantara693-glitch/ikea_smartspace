import type { Confidence, ReservationStatus } from "./types";

const idr = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

export function formatIDR(value: number): string {
  return idr.format(Math.round(value || 0)).replace(/\u00a0/g, " ");
}

export function formatNumber(value: number): string {
  return number.format(value || 0);
}

export function formatCompactIDR(value: number): string {
  if (value >= 1_000_000_000) return `Rp ${formatNumber(value / 1_000_000_000)} M`;
  if (value >= 1_000_000) return `Rp ${formatNumber(value / 1_000_000)} jt`;
  if (value >= 1_000) return `Rp ${formatNumber(value / 1_000)} rb`;
  return formatIDR(value);
}

const dateFmt = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

const dateTimeFmt = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

export function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return dateFmt.format(d);
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${dateTimeFmt.format(d)} WIB`;
}

export function formatDateInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function formatDimensions(w: number, d: number, h: number): string {
  return `${formatNumber(w)} × ${formatNumber(d)} × ${formatNumber(h)} cm`;
}

export function formatArea(cm2: number): string {
  return `${formatNumber(cm2 / 10_000)} m²`;
}

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  high: "Tinggi",
  medium: "Sedang",
  low: "Rendah",
};

export const STATUS_HINTS: Record<ReservationStatus, string> = {
  pending: "Tim toko sedang meninjau ketersediaan barang.",
  confirmed: "Pesanan dikonfirmasi dan sedang disiapkan.",
  ready_for_pickup: "Barang siap diambil di counter Pick-up.",
  completed: "Pesanan sudah diambil. Terima kasih!",
  cancelled: "Reservasi dibatalkan. Hubungi tim toko bila perlu bantuan.",
};

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
