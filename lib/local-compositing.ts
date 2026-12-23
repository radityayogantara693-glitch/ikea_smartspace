import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { getProductImage } from "./product-images";

export interface CompositeProductInput {
  sku: string;
  name: string;
  category: string;
  style?: string;
  color?: string;
  width_cm: number;
  depth_cm: number;
  height_cm?: number;
}

export interface LocalCompositeUsedProduct {
  sku: string;
  name: string;
  imagePath: string;
  transparent: boolean;
  placement: { x: number; baseline_y: number; depth: number; role: string };
}

export interface LocalCompositeUnplacedProduct {
  sku: string;
  name: string;
  reason: string;
}

export interface LocalCompositeResult {
  buffer: Buffer;
  mime: "image/jpeg";
  used: LocalCompositeUsedProduct[];
  unplaced: LocalCompositeUnplacedProduct[];
}

interface ResolvedProductImage {
  absPath: string;
  publicPath: string;
  hasAlphaPng: boolean;
}

interface Cutout {
  png: Buffer;
  width: number;
  height: number;
  publicPath: string;
  transparent: boolean;
}

interface PlacementSlot {
  x: number;
  baseline: number;
  depth: number;
  z: number;
}

interface PlacedProduct {
  product: CompositeProductInput;
  cutout: Cutout;
  role: Role;
  roleName: string;
  x: number;
  top: number;
  baselineY: number;
  width: number;
  height: number;
  z: number;
  depth: number;
}

type Role = "wall" | "bed" | "sofa" | "other" | "table" | "chair";

const ROLE_LABELS: Record<Role, string> = {
  wall: "Penyimpanan",
  sofa: "Sofa",
  bed: "Tempat Tidur",
  table: "Meja",
  chair: "Kursi",
  other: "Furnitur",
};

type FloorProfile =
  | "chair"
  | "coffee_table"
  | "side_table"
  | "tv_bench"
  | "kallax"
  | "wall"
  | "bed"
  | "sofa"
  | "table"
  | "other";

// Semua baseline furnitur wajib menapak di pita lantai 78%–88% tinggi foto.
// Item yang lebih ke belakang memakai persentase sedikit lebih kecil (lebih
// tinggi di foto) agar terasa kedalaman ruangannya.
const FLOOR_MIN_Y = 0.78;
const FLOOR_MAX_Y = 0.88;

/**
 * Kandidat slot lantai (anchor bottom-center) per profil produk. Slot pertama
 * adalah posisi utama yang diminta; slot berikutnya cadangan agar produk yang
 * berbenturan bisa dilewati, bukan ditumpuk atau dipotong sembarangan.
 */
const PROFILE_SLOTS: Record<FloorProfile, PlacementSlot[]> = {
  chair: [
    { x: 0.225, baseline: 0.86, depth: 0.96, z: 6 }, // DYVLINGE: kiri-depan, sedang-besar
    { x: 0.78, baseline: 0.858, depth: 0.94, z: 6 },
    { x: 0.42, baseline: 0.858, depth: 0.94, z: 6 },
    { x: 0.62, baseline: 0.855, depth: 0.92, z: 6 },
    { x: 0.1, baseline: 0.85, depth: 0.9, z: 6 },
    { x: 0.9, baseline: 0.85, depth: 0.9, z: 6 },
  ],
  coffee_table: [
    { x: 0.485, baseline: 0.87, depth: 0.98, z: 5 }, // LACK: tengah-depan sedikit kanan, lebih rendah dari kursi
    { x: 0.62, baseline: 0.87, depth: 0.98, z: 5 },
    { x: 0.34, baseline: 0.865, depth: 0.96, z: 5 },
    { x: 0.76, baseline: 0.865, depth: 0.95, z: 5 },
    { x: 0.42, baseline: 0.86, depth: 0.94, z: 5 },
  ],
  side_table: [
    // Fallback bila tidak ada kursi; saat ada kursi, slot dihitung dinamis di
    // sisi kursi (lihat compositeRoomPhotoLocally) agar benar-benar bersebelahan.
    { x: 0.36, baseline: 0.868, depth: 0.97, z: 5 },
    { x: 0.58, baseline: 0.868, depth: 0.97, z: 5 },
    { x: 0.7, baseline: 0.865, depth: 0.96, z: 5 },
    { x: 0.3, baseline: 0.865, depth: 0.96, z: 5 },
  ],
  tv_bench: [
    { x: 0.86, baseline: 0.805, depth: 0.82, z: 2 }, // BESTÅ: zona media, menempel dinding kanan
    { x: 0.82, baseline: 0.808, depth: 0.82, z: 2 },
    { x: 0.88, baseline: 0.81, depth: 0.82, z: 2 },
    { x: 0.72, baseline: 0.815, depth: 0.8, z: 2 },
    { x: 0.22, baseline: 0.815, depth: 0.8, z: 2 },
  ],
  kallax: [
    { x: 0.6, baseline: 0.795, depth: 0.82, z: 1 }, // KALLAX: zona media, tengah-belakang dekat dinding
    { x: 0.66, baseline: 0.798, depth: 0.82, z: 1 },
    { x: 0.54, baseline: 0.8, depth: 0.82, z: 1 },
    { x: 0.25, baseline: 0.8, depth: 0.8, z: 1 },
    { x: 0.84, baseline: 0.8, depth: 0.8, z: 1 },
  ],
  wall: [
    { x: 0.65, baseline: 0.795, depth: 0.82, z: 1 },
    { x: 0.24, baseline: 0.8, depth: 0.82, z: 1 },
    { x: 0.82, baseline: 0.8, depth: 0.82, z: 1 },
    { x: 0.5, baseline: 0.79, depth: 0.8, z: 1 },
    { x: 0.36, baseline: 0.8, depth: 0.82, z: 1 },
    { x: 0.9, baseline: 0.81, depth: 0.82, z: 1 },
  ],
  bed: [
    { x: 0.45, baseline: 0.845, depth: 0.86, z: 3 },
    { x: 0.65, baseline: 0.84, depth: 0.84, z: 3 },
    { x: 0.28, baseline: 0.84, depth: 0.84, z: 3 },
  ],
  sofa: [
    { x: 0.46, baseline: 0.85, depth: 0.88, z: 4 },
    { x: 0.66, baseline: 0.845, depth: 0.86, z: 4 },
    { x: 0.26, baseline: 0.845, depth: 0.86, z: 4 },
    { x: 0.78, baseline: 0.84, depth: 0.85, z: 4 },
  ],
  table: [
    { x: 0.485, baseline: 0.87, depth: 0.98, z: 5 },
    { x: 0.63, baseline: 0.872, depth: 0.98, z: 5 },
    { x: 0.34, baseline: 0.866, depth: 0.96, z: 5 },
    { x: 0.76, baseline: 0.865, depth: 0.95, z: 5 },
    { x: 0.24, baseline: 0.865, depth: 0.95, z: 5 },
  ],
  other: [
    { x: 0.5, baseline: 0.86, depth: 0.9, z: 4 },
    { x: 0.3, baseline: 0.86, depth: 0.9, z: 4 },
    { x: 0.72, baseline: 0.86, depth: 0.9, z: 4 },
    { x: 0.15, baseline: 0.85, depth: 0.88, z: 4 },
    { x: 0.85, baseline: 0.85, depth: 0.88, z: 4 },
  ],
};

// Ukuran sebagai persentase tinggi kanvas (bukan kotak piksel tetap).
const PROFILE_HEIGHT_RANGE: Record<FloorProfile, [number, number]> = {
  chair: [0.26, 0.43],
  coffee_table: [0.16, 0.32],
  side_table: [0.13, 0.24],
  tv_bench: [0.1, 0.24],
  kallax: [0.22, 0.42],
  wall: [0.22, 0.44],
  bed: [0.24, 0.42],
  sofa: [0.24, 0.44],
  table: [0.16, 0.34],
  other: [0.14, 0.32],
};

const PROFILE_MAX_WIDTH: Record<FloorProfile, number> = {
  chair: 0.3,
  coffee_table: 0.37,
  side_table: 0.18,
  tv_bench: 0.27,
  kallax: 0.22,
  wall: 0.4,
  bed: 0.5,
  sofa: 0.46,
  table: 0.38,
  other: 0.32,
};

// Kandidat slot ditolak jika bounding box-nya menimpa item yang sudah
// ditempatkan lebih dari fraksi ini terhadap area item terkecil.
const MAX_OVERLAP_RATIO = 0.22;
const FRAME_HEIGHT_RATIO = 1.05;

const cutoutCache = new Map<string, Promise<Cutout | null>>();
const orientedCutoutCache = new Map<string, Promise<Cutout | null>>();

/**
 * Memprioritaskan PNG transparan bila ada:
 * - gambar galeri sendiri berformat .png, atau
 * - .png sibling dengan basename sama (mis. lack-coffee-table.png di samping
 *   lack-coffee-table.jpg), atau
 * - file di public/images/products/transparent/<basename>.png.
 * Jika tidak ada, JPG studio IKEA diubah menjadi cutout transparan.
 */
function resolveProductImage(sku: string): ResolvedProductImage | null {
  const primary = getProductImage(sku);
  if (!primary.startsWith("/images/products/")) return null;

  const base = primary.replace(/\.[a-z0-9]+$/i, "");
  const dir = path.posix.dirname(primary);
  const baseName = path.posix.basename(base);
  const candidates: Array<{ rel: string; hasAlphaPng: boolean }> = [];

  if (primary.toLowerCase().endsWith(".png")) {
    candidates.push({ rel: primary, hasAlphaPng: true });
  } else {
    candidates.push({ rel: `${base}.png`, hasAlphaPng: true });
    candidates.push({ rel: `${dir}/transparent/${baseName}.png`, hasAlphaPng: true });
    candidates.push({ rel: primary, hasAlphaPng: false });
  }

  for (const candidate of candidates) {
    const absPath = path.join(process.cwd(), "public", candidate.rel.replace(/^\/+/, ""));
    if (existsSync(absPath)) {
      return { absPath, publicPath: candidate.rel, hasAlphaPng: candidate.hasAlphaPng };
    }
  }
  return null;
}

/**
 * Menghapus background studio near-white yang terhubung dari tepi gambar,
 * sambil menjaga furnitur putih tetap opaque. Ambang menyesuaikan median tepi.
 */
function removeStudioBackground(data: Buffer, width: number, height: number): void {
  const n = width * height;
  const mins = new Uint8Array(n);
  const sats = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    mins[i] = min;
    sats[i] = max - min;
  }

  const borderMins: number[] = [];
  const borderSats: number[] = [];
  const step = Math.max(1, Math.floor(width / 160));
  for (let x = 0; x < width; x += step) {
    for (const y of [0, height - 1]) {
      borderMins.push(mins[y * width + x]);
      borderSats.push(sats[y * width + x]);
    }
  }
  for (let y = 0; y < height; y += step) {
    for (const x of [0, width - 1]) {
      borderMins.push(mins[y * width + x]);
      borderSats.push(sats[y * width + x]);
    }
  }
  borderMins.sort((a, b) => a - b);
  borderSats.sort((a, b) => a - b);
  const bgMin = borderMins[Math.floor(borderMins.length / 2)] ?? 255;
  const bgSat = borderSats[Math.floor(borderSats.length / 2)] ?? 0;
  const bright = bgMin >= 252 ? 249 : Math.max(238, bgMin - 4);
  const satTol = Math.min(14, Math.max(8, bgSat + 6));

  const mask = new Uint8Array(n);
  const stack: number[] = [];
  const tryPush = (x: number, y: number) => {
    const i = y * width + x;
    if (mask[i] || mins[i] < bright || sats[i] > satTol) return;
    mask[i] = 1;
    stack.push(i);
  };
  for (let x = 0; x < width; x++) {
    tryPush(x, 0);
    tryPush(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    tryPush(0, y);
    tryPush(width - 1, y);
  }
  while (stack.length > 0) {
    const i = stack.pop() as number;
    const x = i % width;
    const y = (i / width) | 0;
    if (x > 0) tryPush(x - 1, y);
    if (x < width - 1) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y < height - 1) tryPush(x, y + 1);
  }

  for (let i = 0; i < n; i++) {
    if (mask[i]) {
      data[i * 4 + 3] = 0;
      continue;
    }
    const x = i % width;
    const y = (i / width) | 0;
    const touchesBg =
      (x > 0 && mask[i - 1]) ||
      (x < width - 1 && mask[i + 1]) ||
      (y > 0 && mask[i - width]) ||
      (y < height - 1 && mask[i + width]);
    if (!touchesBg) continue;
    const lum = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
    if (lum > 228) {
      data[i * 4 + 3] = Math.max(0, Math.min(255, Math.round((255 * (250 - lum)) / 22)));
    }
  }
}

/**
 * Validasi alpha channel dan crop margin transparan berlebih secara manual:
 * noise alpha tipis dinolkan, bounding box alpha ketat diambil, dan rasio
 * transparansi minimum diwajibkan (mencegah blok persegi jika background gagal
 * terhapus). Mengembalikan null bila cutout tidak valid.
 */
function cropValidatedCutout(
  data: Buffer,
  width: number,
  height: number,
): { data: Buffer; width: number; height: number } | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = data[i + 3];
      if (a < 12) {
        data[i + 3] = 0;
        continue;
      }
      if (a < 28) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX || maxY < minY) return null;
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  if (cw < 24 || ch < 24) return null;

  const out = Buffer.alloc(cw * ch * 4);
  let transparent = 0;
  for (let y = 0; y < ch; y++) {
    const srcStart = ((minY + y) * width + minX) * 4;
    const destStart = y * cw * 4;
    data.copy(out, destStart, srcStart, srcStart + cw * 4);
    for (let x = 0; x < cw; x++) {
      if (out[destStart + x * 4 + 3] < 24) transparent += 1;
    }
  }
  if (transparent / (cw * ch) < 0.015) return null;
  return { data: out, width: cw, height: ch };
}

async function buildCutout(resolved: ResolvedProductImage): Promise<Cutout> {
  const raw = await sharp(resolved.absPath, { failOn: "none" })
    .rotate()
    .resize({ height: 580, withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (!resolved.hasAlphaPng) {
    removeStudioBackground(raw.data, raw.info.width, raw.info.height);
  }
  const validated = cropValidatedCutout(raw.data, raw.info.width, raw.info.height);
  if (!validated) throw new Error("Cutout produk tidak valid setelah trim transparansi.");

  const png = await sharp(validated.data, {
    raw: { width: validated.width, height: validated.height, channels: 4 },
  })
    .png()
    .toBuffer();

  return {
    png,
    width: validated.width,
    height: validated.height,
    publicPath: resolved.publicPath,
    transparent: true,
  };
}

function loadCutout(resolved: ResolvedProductImage): Promise<Cutout | null> {
  const cached = cutoutCache.get(resolved.absPath);
  if (cached) return cached;
  const promise = buildCutout(resolved).catch((error) => {
    console.error(
      `[local-compositing] Gagal menyiapkan cutout ${resolved.publicPath}:`,
      error instanceof Error ? error.message : error,
    );
    cutoutCache.delete(resolved.absPath);
    return null;
  });
  cutoutCache.set(resolved.absPath, promise);
  return promise;
}

/** Rotasi halus cutout agar orientasi mengikuti sudut ruangan/area fokal. */
function orientCutout(cutout: Cutout, angle: number): Promise<Cutout | null> {
  if (Math.abs(angle) < 0.1) return Promise.resolve(cutout);
  const key = `${cutout.publicPath}|${angle.toFixed(1)}|${cutout.width}x${cutout.height}`;
  const cached = orientedCutoutCache.get(key);
  if (cached) return cached;
  const promise = sharp(cutout.png)
    .rotate(angle, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .trim({ threshold: 1 })
    .png()
    .toBuffer({ resolveWithObject: true })
    .then((oriented) => {
      if (!oriented.info.width || !oriented.info.height) return null;
      return {
        ...cutout,
        png: oriented.data,
        width: oriented.info.width,
        height: oriented.info.height,
      };
    })
    .catch((error) => {
      console.error(
        `[local-compositing] Gagal memutar cutout ${cutout.publicPath}:`,
        error instanceof Error ? error.message : error,
      );
      orientedCutoutCache.delete(key);
      return null;
    });
  orientedCutoutCache.set(key, promise);
  return promise;
}

/** Skala perspektif kedalaman dari posisi garis lantai (semakin depan semakin besar). */
function depthScaleForBaseline(baseline: number): number {
  const t = clamp((baseline - FLOOR_MIN_Y) / (FLOOR_MAX_Y - FLOOR_MIN_Y), 0, 1);
  return 0.74 + t * 0.34;
}

/** Urutan penempatan: media wall → sofa/tempat tidur → kursi → meja/others. */
function placementPriority(profile: FloorProfile): number {
  if (profile === "kallax" || profile === "tv_bench" || profile === "wall") return 1;
  if (profile === "bed" || profile === "sofa") return 2;
  if (profile === "chair") return 3;
  return 4;
}

/** Orientasi halus (derajat, positif = searah jarum jam) sesuai zona & sisi ruangan. */
function orientationForProfile(profile: FloorProfile, slotX: number): number {
  switch (profile) {
    case "chair":
      // Kursi kiri menghadap ke tengah/area TV (kanan), kursi kanan sebaliknya.
      return slotX < 0.5 ? 4.5 : -4.5;
    case "sofa":
      return slotX < 0.5 ? 1.8 : -1.8;
    case "tv_bench":
      // Mengikuti sudut dinding kanan/kiri.
      return slotX >= 0.5 ? -2.4 : 2.4;
    case "kallax":
    case "wall":
      return slotX >= 0.5 ? -1.4 : 1.4;
    case "coffee_table":
    case "side_table":
    case "table":
    case "other":
      return slotX < 0.5 ? 1.6 : -1.6;
    default:
      return 0;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roleFor(category: string): Role {
  const c = category.toLowerCase();
  if (/(rak|lemari|tv bench|penyimpanan)/.test(c)) return "wall";
  if (c.includes("sofa")) return "sofa";
  if (c.includes("tempat tidur")) return "bed";
  if (c.includes("meja")) return "table";
  if (c.includes("kursi")) return "chair";
  return "other";
}

/** Memetakan produk tervalidasi ke profil slot eksplisit (LACK, KALLAX, BESTÅ, DYVLINGE). */
function profileFor(product: CompositeProductInput, role: Role): FloorProfile {
  const name = product.name.toLowerCase();
  const sku = product.sku.toUpperCase();
  const category = product.category.toLowerCase();
  if (sku === "KALLAX-02" || name.includes("kallax")) return "kallax";
  if (
    category.includes("tv bench") ||
    name.includes("tv bench") ||
    name.includes("tv unit") ||
    sku.startsWith("BESTA")
  ) {
    return "tv_bench";
  }
  if (sku === "LACK-02" || name.includes("samping")) return "side_table";
  if (category.includes("meja kopi") || (role === "table" && name.includes("lack"))) return "coffee_table";
  if (role === "wall") return "wall";
  if (role === "chair") return "chair";
  if (role === "table") return "table";
  if (role === "sofa") return "sofa";
  if (role === "bed") return "bed";
  return "other";
}

function overlapRatio(
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number },
): number {
  const ix = Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left));
  const iy = Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));
  if (ix <= 0 || iy <= 0) return 0;
  const intersection = ix * iy;
  return intersection / Math.max(1, Math.min(a.width * a.height, b.width * b.height));
}

function makeSoftShadowEllipse(
  ellipseW: number,
  ellipseH: number,
  blurSigma: number,
  opacity: number,
): { buffer: Buffer; width: number; height: number } {
  const pad = Math.ceil(blurSigma * 2.4);
  const canvasW = ellipseW + pad * 2;
  const canvasH = ellipseH + pad * 2;
  const raw = Buffer.alloc(canvasW * canvasH * 4);
  const cx = (canvasW - 1) / 2;
  const cy = (canvasH - 1) / 2;
  const rx = Math.max(1, ellipseW / 2);
  const ry = Math.max(1, ellipseH / 2);
  for (let y = 0; y < canvasH; y++) {
    for (let x = 0; x < canvasW; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d >= 1) continue;
      const falloff = Math.pow(1 - d, 0.65);
      const idx = (y * canvasW + x) * 4;
      raw[idx] = 0;
      raw[idx + 1] = 0;
      raw[idx + 2] = 0;
      raw[idx + 3] = Math.round(255 * opacity * falloff);
    }
  }
  return { buffer: raw, width: canvasW, height: canvasH };
}

/**
 * Fallback / jalur utama penataan furnitur lokal deterministik untuk foto
 * ruangan yang diunggah. Setiap cutout produk divalidasi & di-trim sebelum
 * digambar, diskalakan sebagai persentase tinggi kanvas, ditempatkan pada
 * pita lantai 78%–88% dengan anchor bottom-center dan slot per profil produk,
 * diberi contact shadow elips di titik lantai, tanpa label yang dibakar ke
 * gambar. Produk yang gagal atau tidak muat slot dikembalikan di `unplaced`
 * (tidak pernah digambar sebagian) dan tetap tampil di daftar rekomendasi.
 */
export async function compositeRoomPhotoLocally(args: {
  photo: { buffer: Buffer; mime: string };
  room?: { height_cm?: number };
  products: CompositeProductInput[];
}): Promise<LocalCompositeResult> {
  if (args.products.length === 0) {
    throw new Error("Tidak ada produk untuk penataan lokal.");
  }

  const preparedBase = await sharp(args.photo.buffer, { failOn: "none" })
    .rotate()
    .resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer({ resolveWithObject: true });

  const W = preparedBase.info.width;
  const H = preparedBase.info.height;
  if (!W || !H) throw new Error("Ukuran foto ruangan tidak terbaca.");

  const unplaced: LocalCompositeUnplacedProduct[] = [];
  const loaded: Array<{ product: CompositeProductInput; cutout: Cutout; role: Role }> = [];

  for (const product of args.products.slice(0, 4)) {
    const resolved = resolveProductImage(product.sku);
    if (!resolved) {
      unplaced.push({ sku: product.sku, name: product.name, reason: "Gambar produk tidak ditemukan." });
      continue;
    }
    const cutout = await loadCutout(resolved);
    if (!cutout) {
      unplaced.push({
        sku: product.sku,
        name: product.name,
        reason: "Gambar produk gagal dimuat atau cutout tidak valid.",
      });
      continue;
    }
    loaded.push({ product, cutout, role: roleFor(product.category) });
  }

  if (loaded.length === 0) {
    throw new Error("Gambar produk rekomendasi tidak tersedia untuk penataan lokal.");
  }

  // Urutan zona: media wall (rak/TV bench) → sofa/tempat tidur → kursi →
  // meja samping/meja kopi/meja lain. Kursi ditempatkan sebelum meja samping
  // agar meja samping bisa dihitung menempel di sisi kursi.
  loaded.sort((a, b) => placementPriority(profileFor(a.product, a.role)) - placementPriority(profileFor(b.product, b.role)));

  const roomHeightCm = clamp(Number(args.room?.height_cm) || 270, 200, 400);
  // Tinggi dari tinggi produk relatif terhadap tinggi ruangan, dinyatakan
  // sebagai fraksi tinggi kanvas (rasio frame, bukan kotak piksel tetap).
  const floorMinPx = Math.round(H * FLOOR_MIN_Y);
  const floorMaxPx = Math.round(H * FLOOR_MAX_Y);
  const placed: PlacedProduct[] = [];

  for (const item of loaded) {
    const profile = profileFor(item.product, item.role);
    const [minHeightFraction, maxHeightFraction] = PROFILE_HEIGHT_RANGE[profile];
    const maxWidthFraction = PROFILE_MAX_WIDTH[profile];
    const heightCm = clamp(Number(item.product.height_cm) || 70, 20, 260);

    let candidates = PROFILE_SLOTS[profile];
    if (profile === "side_table") {
      // Meja samping (LACK Meja Samping) diletakkan tepat di sisi kursi utama,
      // bukan terpisah di tengah ruangan. Sisi dipilih mengarah ke area tengah.
      const chair = placed.find((entry) => entry.role === "chair");
      if (chair) {
        const baselineFrac = clamp(chair.baselineY / H + 0.008, FLOOR_MIN_Y, FLOOR_MAX_Y);
        const depthF = depthScaleForBaseline(baselineFrac);
        const approxHF = clamp(
          (heightCm / roomHeightCm) * FRAME_HEIGHT_RATIO * depthF,
          minHeightFraction,
          maxHeightFraction,
        );
        const baseAspect = item.cutout.width / Math.max(1, item.cutout.height);
        let approxW = approxHF * H * baseAspect;
        const maxW = W * maxWidthFraction;
        if (approxW > maxW) approxW = maxW;
        const gap = Math.round(W * 0.014);
        const chairCenter = chair.x + chair.width / 2;
        const rightCenter = chair.x + chair.width + gap + approxW / 2;
        const leftCenter = chair.x - gap - approxW / 2;
        const orderedCenters = chairCenter <= W * 0.55 ? [rightCenter, leftCenter] : [leftCenter, rightCenter];
        const sideSlots: PlacementSlot[] = orderedCenters.map((centerPx) => ({
          x: clamp(centerPx / W, 0.05, 0.95),
          baseline: baselineFrac,
          depth: 0,
          z: 5,
        }));
        candidates = [...sideSlots, ...candidates];
      }
    }

    let best: {
      slot: PlacementSlot;
      cutout: Cutout;
      left: number;
      top: number;
      width: number;
      height: number;
      baselineY: number;
      depth: number;
      overlap: number;
    } | null = null;

    for (const slot of candidates) {
      const baselineY = clamp(Math.round(slot.baseline * H), floorMinPx, floorMaxPx);
      // Skala perspektif kedalaman mengikuti garis lantai: item lebih jauh
      // (baseline lebih tinggi di foto) mengecil, item depan membesar.
      const depthFactor = depthScaleForBaseline(baselineY / H);
      const angle = orientationForProfile(profile, slot.x);
      const oriented = await orientCutout(item.cutout, angle);
      if (!oriented) continue;
      const aspect = oriented.width / Math.max(1, oriented.height);
      const targetHeightFraction = clamp(
        (heightCm / roomHeightCm) * FRAME_HEIGHT_RATIO * depthFactor,
        minHeightFraction,
        maxHeightFraction,
      );
      let targetH = targetHeightFraction * H;
      let targetW = targetH * aspect;
      const maxW = W * maxWidthFraction;
      if (targetW > maxW) {
        const shrink = maxW / targetW;
        targetW = maxW;
        targetH *= shrink;
      }
      const width = Math.max(1, Math.round(targetW));
      const height = Math.max(1, Math.round(targetH));
      // Anchor bottom-center di garis lantai; tidak pernah di atas 78% atau di bawah 88%.
      const centerX = clamp(slot.x * W, width / 2 + W * 0.015, W - width / 2 - W * 0.015);
      const top = Math.max(0, baselineY - height);
      const left = Math.round(centerX - width / 2);
      const box = { left, top, width, height };
      const worstOverlap = placed.reduce((max, other) => {
        const otherBox = {
          left: other.x,
          top: other.top,
          width: other.width,
          height: other.height,
        };
        return Math.max(max, overlapRatio(box, otherBox));
      }, 0);
      if (!best || worstOverlap < best.overlap) {
        best = { slot, cutout: oriented, left, top, width, height, baselineY, depth: depthFactor, overlap: worstOverlap };
      }
      if (worstOverlap <= MAX_OVERLAP_RATIO) break;
    }

    if (!best || best.overlap > MAX_OVERLAP_RATIO) {
      unplaced.push({
        sku: item.product.sku,
        name: item.product.name,
        reason: "Tidak muat di slot lantai tanpa menutupi furnitur lain.",
      });
      continue;
    }

    placed.push({
      product: item.product,
      cutout: best.cutout,
      role: item.role,
      roleName: ROLE_LABELS[item.role],
      x: best.left,
      top: best.top,
      baselineY: best.baselineY,
      width: best.width,
      height: best.height,
      z: best.slot.z,
      depth: best.depth,
    });
  }

  if (placed.length === 0) {
    throw new Error("Tidak ada furnitur yang muat di slot lantai ruangan.");
  }

  // Contact shadow + cutout tervalidasi saja (tanpa label yang dibakar).
  const shadowLayers: Array<{ input: Buffer; left: number; top: number }> = [];
  const productLayers: Array<{ input: Buffer; left: number; top: number }> = [];

  for (const item of placed) {
    // Contact shadow: elips hitam semi-transparan lembut berpusat tepat di
    // titik lantai (baselineY) di bawah tapak furnitur.
    const footprintW = Math.max(30, Math.round(item.width * 0.82));
    const footprintH = Math.max(16, Math.round(item.width * 0.075));
    const blur = Math.max(5, Math.round(footprintH * 0.35));
    const shadow = makeSoftShadowEllipse(footprintW, footprintH, blur, 0.5);
    const shadowPng = await sharp(shadow.buffer, {
      raw: { width: shadow.width, height: shadow.height, channels: 4 },
    })
      .blur(blur)
      .png()
      .toBuffer();
    const shadowLeft = clamp(
      Math.round(item.x + item.width / 2 - shadow.width / 2),
      0,
      Math.max(0, W - shadow.width),
    );
    const shadowTop = clamp(
      Math.round(item.baselineY - shadow.height * 0.5),
      0,
      Math.max(0, H - shadow.height),
    );
    shadowLayers.push({ input: shadowPng, left: shadowLeft, top: shadowTop });

    const productPng = await sharp(item.cutout.png)
      .resize({ width: item.width, height: item.height, fit: "fill" })
      .png()
      .toBuffer();
    productLayers.push({ input: productPng, left: item.x, top: item.top });
  }

  const order = placed
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.z - b.item.z || a.item.baselineY - b.item.baselineY);
  const orderedProductLayers = order.map(({ index }) => productLayers[index]);

  const output = await sharp(preparedBase.data)
    .composite([...shadowLayers, ...orderedProductLayers])
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();

  return {
    buffer: output,
    mime: "image/jpeg",
    used: placed.map((item) => ({
      sku: item.product.sku,
      name: item.product.name,
      imagePath: item.cutout.publicPath,
      transparent: item.cutout.transparent,
      placement: {
        x: item.x,
        baseline_y: item.baselineY,
        depth: item.depth,
        role: item.roleName,
      },
    })),
    unplaced,
  };
}
