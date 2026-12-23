import { parseRoomInput } from "./fit-check";
import { normalizeProductTypes } from "./product-types";
import { normalizeRoomType } from "./room-categories";
import {
  CATEGORIES,
  PICKUP_STORES,
  ROOM_TYPES,
  STYLES,
  type Confidence,
  type ProductInput,
  type RoomProfile,
} from "./types";

export type FieldErrors = Record<string, string>;

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function num(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") {
    return Number(value.replace(",", ".").trim());
  }
  return NaN;
}

function intInRange(value: unknown, min: number, max: number): boolean {
  const n = num(value);
  return Number.isFinite(n) && Number.isInteger(n) && n >= min && n <= max;
}

export function safeImageUrl(value: unknown): string | undefined {
  const url = str(value);
  if (!url) return undefined;
  if (url.startsWith("/api/uploads/")) return url.slice(0, 300);
  if (/^https:\/\//i.test(url) && url.length <= 800) return url;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(url) && url.length <= 6_500_000) {
    return url;
  }
  return undefined;
}

export interface ProductValidationResult {
  ok: boolean;
  errors: FieldErrors;
  value?: ProductInput;
}

export function validateProductPayload(raw: Record<string, unknown>): ProductValidationResult {
  const errors: FieldErrors = {};
  const sku = str(raw.sku).toUpperCase().replace(/\s+/g, "-");
  const name = str(raw.name);
  const category = str(raw.category);
  const style = str(raw.style);
  const description = str(raw.description);
  const color = str(raw.color) || "Netral";
  const roomTypes = Array.isArray(raw.room_types)
    ? Array.from(new Set(raw.room_types.map((v) => str(v)).filter(Boolean)))
    : [];

  if (!/^[A-Z0-9][A-Z0-9-]{2,23}$/.test(sku)) {
    errors.sku = "SKU 3–24 karakter: huruf kapital, angka, dan tanda hubung.";
  }
  if (name.length < 3 || name.length > 80) errors.name = "Nama produk 3–80 karakter.";
  if (!CATEGORIES.includes(category as (typeof CATEGORIES)[number])) {
    errors.category = "Pilih kategori yang tersedia.";
  }
  if (!STYLES.includes(style as (typeof STYLES)[number])) {
    errors.style = "Pilih gaya interior yang tersedia.";
  }
  if (!intInRange(raw.width_cm, 10, 500)) errors.width_cm = "Lebar 10–500 cm (bilangan bulat).";
  if (!intInRange(raw.depth_cm, 10, 500)) errors.depth_cm = "Kedalaman 10–500 cm (bilangan bulat).";
  if (!intInRange(raw.height_cm, 10, 500)) errors.height_cm = "Tinggi 10–500 cm (bilangan bulat).";
  const price = num(raw.price_idr);
  if (!Number.isFinite(price) || !Number.isInteger(price) || price < 0 || price > 1_000_000_000) {
    errors.price_idr = "Harga harus bilangan bulat Rp 0–Rp 1.000.000.000.";
  }
  if (!intInRange(raw.stock, 0, 9999)) errors.stock = "Stok harus bilangan bulat 0–9999.";
  if (color.length > 40) errors.color = "Warna maksimal 40 karakter.";
  if (description.length > 400) errors.description = "Deskripsi maksimal 400 karakter.";
  if (roomTypes.length === 0) errors.room_types = "Pilih minimal satu jenis ruang.";
  if (roomTypes.some((t) => !ROOM_TYPES.includes(t as (typeof ROOM_TYPES)[number]))) {
    errors.room_types = "Jenis ruang tidak dikenal.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    errors: {},
    value: {
      sku,
      name,
      category,
      style,
      width_cm: Math.round(num(raw.width_cm)),
      depth_cm: Math.round(num(raw.depth_cm)),
      height_cm: Math.round(num(raw.height_cm)),
      price_idr: Math.round(price),
      stock: Math.round(num(raw.stock)),
      description,
      color,
      room_types: roomTypes,
    },
  };
}

export interface RuleValidationResult {
  ok: boolean;
  errors: FieldErrors;
  value?: { front_clearance_cm: number; side_clearance_cm: number; notes: string };
}

export function validateRulePayload(raw: Record<string, unknown>): RuleValidationResult {
  const errors: FieldErrors = {};
  if (!intInRange(raw.front_clearance_cm, 0, 200)) {
    errors.front_clearance_cm = "Clearance depan 0–200 cm (bilangan bulat).";
  }
  if (!intInRange(raw.side_clearance_cm, 0, 100)) {
    errors.side_clearance_cm = "Clearance samping 0–100 cm (bilangan bulat).";
  }
  const notes = str(raw.notes);
  if (notes.length > 200) errors.notes = "Catatan maksimal 200 karakter.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors: {},
    value: {
      front_clearance_cm: Math.round(num(raw.front_clearance_cm)),
      side_clearance_cm: Math.round(num(raw.side_clearance_cm)),
      notes,
    },
  };
}

export interface RecommendValidationResult {
  ok: boolean;
  errors: FieldErrors;
  value?: { room: RoomProfile; customer_name: string };
}

export function validateRecommendPayload(raw: Record<string, unknown>): RecommendValidationResult {
  const errors: FieldErrors = {};
  const roomRaw = (raw.room && typeof raw.room === "object" ? raw.room : raw) as Record<string, unknown>;
  const roomCheck = parseRoomInput(roomRaw);
  if (!roomCheck.ok) Object.assign(errors, roomCheck.errors);

  const name = str(roomRaw.name) || "Ruang Baru";
  if (name.length > 80) errors.name = "Nama ruang maksimal 80 karakter.";

  const roomType = normalizeRoomType(str(roomRaw.room_type) || "Ruang Tamu");
  if (!roomType) {
    errors.room_type = "Jenis ruang tidak dikenal. Pilih Kamar Tidur, Ruang Tamu, Ruang Kerja, atau Dapur.";
  }

  const style = str(roomRaw.style) || "Skandinavia";
  if (!STYLES.includes(style as (typeof STYLES)[number])) {
    errors.style = "Gaya interior tidak dikenal.";
  }

  const budget = num(roomRaw.budget_idr);
  if (!Number.isFinite(budget) || budget < 500_000 || budget > 500_000_000) {
    errors.budget_idr = "Anggaran harus Rp 500.000–Rp 500.000.000.";
  }

  const rawCategories = Array.isArray(roomRaw.categories) ? roomRaw.categories : [];
  const categories = Array.from(new Set(rawCategories.map((c) => str(c)).filter(Boolean)));
  if (categories.some((c) => !CATEGORIES.includes(c as (typeof CATEGORIES)[number]))) {
    errors.categories = "Kategori tidak dikenal.";
  }

  // Step 4 optional product-type focus: chips/free text, "Semua" → no filter.
  const productTypes = normalizeProductTypes(roomRaw.product_types ?? raw.product_types);

  const customerName = str(raw.customer_name) || "Pelanggan Demo";
  if (customerName.length < 2 || customerName.length > 60) {
    errors.customer_name = "Nama panggilan 2–60 karakter.";
  }

  const notes = str(roomRaw.extracted_notes).slice(0, 600);
  const confidenceRaw = str(roomRaw.confidence);
  const confidence: Confidence = ["high", "medium", "low"].includes(confidenceRaw)
    ? (confidenceRaw as Confidence)
    : "high";

  if (Object.keys(errors).length > 0 || !roomCheck.value) return { ok: false, errors };

  return {
    ok: true,
    errors: {},
    value: {
      customer_name: customerName,
      room: {
        ...roomCheck.value,
        name,
        room_type: roomType!,
        style,
        budget_idr: Math.round(budget),
        categories,
        product_types: productTypes,
        layout_image_url: safeImageUrl(roomRaw.layout_image_url),
        extracted_notes: notes || undefined,
        confidence,
      },
    },
  };
}

export interface ReservationValidationResult {
  ok: boolean;
  errors: FieldErrors;
  value?: {
    project_id: string;
    customer_name: string;
    phone: string;
    pickup_store: string;
    pickup_date: string;
    items: Array<{ sku: string; qty: number }>;
  };
}

export function validateReservationPayload(raw: Record<string, unknown>): ReservationValidationResult {
  const errors: FieldErrors = {};
  const projectId = str(raw.project_id);
  const customerName = str(raw.customer_name);
  const phone = str(raw.phone);
  const pickupStore = str(raw.pickup_store);
  const pickupDate = str(raw.pickup_date);
  const rawItems = Array.isArray(raw.items) ? raw.items : [];

  if (!projectId || projectId.length > 64) errors.project_id = "Proyek tidak valid.";
  if (customerName.length < 2 || customerName.length > 60) {
    errors.customer_name = "Nama pengambil 2–60 karakter.";
  }
  if (phone && !/^[+0-9\s()-]{8,20}$/.test(phone)) {
    errors.phone = "Nomor telepon 8–20 digit (boleh memakai +, spasi, atau tanda hubung).";
  }
  if (!PICKUP_STORES.includes(pickupStore as (typeof PICKUP_STORES)[number])) {
    errors.pickup_store = "Pilih gerai pickup yang tersedia.";
  }
  if (pickupDate && !/^\d{4}-\d{2}-\d{2}$/.test(pickupDate)) {
    errors.pickup_date = "Format tanggal pickup tidak valid.";
  }

  const items: Array<{ sku: string; qty: number }> = [];
  const seen = new Set<string>();
  for (const rawItem of rawItems) {
    if (!rawItem || typeof rawItem !== "object") continue;
    const sku = str((rawItem as Record<string, unknown>).sku);
    const qty = num((rawItem as Record<string, unknown>).qty);
    if (!sku || seen.has(sku)) continue;
    if (!Number.isInteger(qty) || qty < 1 || qty > 5) {
      errors.items = "Jumlah tiap item 1–5 unit.";
      continue;
    }
    seen.add(sku);
    items.push({ sku, qty });
  }
  if (items.length === 0) errors.items = "Pilih minimal satu furnitur yang muat.";
  if (items.length > 12) errors.items = "Maksimal 12 item per reservasi.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors: {},
    value: { project_id: projectId, customer_name: customerName, phone, pickup_store: pickupStore, pickup_date: pickupDate, items },
  };
}
