import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getSupabaseEnv, isSupabaseConfigured } from "./store";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const ALLOWED_IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIMES)[number];

const EXT_BY_MIME: Record<AllowedImageMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MIME_BY_EXT: Record<string, AllowedImageMime> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function uploadDir(): string {
  return path.join(process.cwd(), ".data", "uploads");
}

/** Inspect magic bytes instead of trusting the client-provided MIME type. */
export function detectImageMime(buffer: Buffer): AllowedImageMime | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  const riff = buffer.subarray(0, 4).toString("ascii");
  const webp = buffer.subarray(8, 12).toString("ascii");
  if (riff === "RIFF" && webp === "WEBP") return "image/webp";
  return null;
}

export interface UploadValidation {
  ok: boolean;
  error?: string;
  mime?: AllowedImageMime;
}

export function validateImageUpload(buffer: Buffer, declaredMime?: string | null): UploadValidation {
  if (!buffer || buffer.length === 0) return { ok: false, error: "File gambar kosong." };
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "Ukuran gambar melebihi 4 MB. Kompres atau perkecil gambar terlebih dahulu." };
  }
  if (declaredMime && !ALLOWED_IMAGE_MIMES.includes(declaredMime as AllowedImageMime)) {
    return { ok: false, error: "Tipe file tidak didukung. Gunakan JPEG, PNG, atau WebP." };
  }
  const detected = detectImageMime(buffer);
  if (!detected) {
    return { ok: false, error: "Isi file bukan gambar JPEG, PNG, atau WebP yang valid." };
  }
  return { ok: true, mime: detected };
}

export function decodeBase64Image(input: string): Buffer | null {
  const match = input.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i);
  const base64 = match ? match[2] : input;
  try {
    return Buffer.from(base64, "base64");
  } catch {
    return null;
  }
}

export interface SavedLayout {
  url: string;
  storage: "supabase" | "local" | "inline";
}

async function supabaseAdminClient() {
  const { createClient } = await import("@supabase/supabase-js");
  const { url, serviceKey } = getSupabaseEnv();
  if (!url || !serviceKey) throw new Error("Supabase belum dikonfigurasi.");
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Save the validated room photo/sketch upload. Prefers the Supabase Storage
 * bucket "room-photos" (JPEG/PNG/WebP, max 4 MB), then the local .data/uploads
 * folder, then an inline data URL on read-only serverless filesystems.
 */
export async function saveRoomLayout(buffer: Buffer, mime: AllowedImageMime): Promise<SavedLayout> {
  const ext = EXT_BY_MIME[mime];
  const filename = `${crypto.randomUUID()}.${ext}`;

  if (isSupabaseConfigured()) {
    try {
      const client = await supabaseAdminClient();
      const bucket = process.env.SUPABASE_ROOM_PHOTOS_BUCKET || "room-photos";
      const objectPath = `rooms/${new Date().getUTCFullYear()}/${filename}`;
      const upload = await client.storage.from(bucket).upload(objectPath, buffer, {
        contentType: mime,
        upsert: false,
      });
      if (upload.error) throw new Error(upload.error.message);
      const { data } = client.storage.from(bucket).getPublicUrl(objectPath);
      if (data?.publicUrl) return { url: data.publicUrl, storage: "supabase" };
    } catch (error) {
      console.error("[roomfit] Gagal mengunggah foto ruangan ke Supabase Storage:", error instanceof Error ? error.message : error);
    }
  }

  if (process.env.VERCEL) {
    return { url: `data:${mime};base64,${buffer.toString("base64")}`, storage: "inline" };
  }

  await fs.mkdir(uploadDir(), { recursive: true });
  await fs.writeFile(path.join(uploadDir(), filename), buffer);
  return { url: `/api/uploads/${filename}`, storage: "local" };
}

/**
 * Stage-4 output upload: stores the generated After layout SVG in the
 * Supabase Storage bucket "room-layouts". Returns null when Supabase is not
 * configured or the upload fails (the SVG is still returned inline by the API).
 */
export async function saveLayoutVisualization(svg: string): Promise<SavedLayout | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const client = await supabaseAdminClient();
    const bucket = process.env.SUPABASE_ROOM_LAYOUTS_BUCKET || "room-layouts";
    const objectPath = `layouts/${new Date().getUTCFullYear()}/${crypto.randomUUID()}.svg`;
    const upload = await client.storage.from(bucket).upload(objectPath, Buffer.from(svg, "utf8"), {
      contentType: "image/svg+xml",
      upsert: false,
    });
    if (upload.error) throw new Error(upload.error.message);
    const { data } = client.storage.from(bucket).getPublicUrl(objectPath);
    if (data?.publicUrl) return { url: data.publicUrl, storage: "supabase" };
    return null;
  } catch (error) {
    console.error("[smartspace] Gagal mengunggah visualisasi After ke Supabase Storage:", error instanceof Error ? error.message : error);
    return null;
  }
}

/**
 * Saves the AI-edited room photo (Gemini image output) into the Supabase
 * Storage bucket "room-layouts". Falls back to local uploads / inline data URL
 * only when Supabase is not configured or storage is unavailable.
 */
export async function saveAiRoomVisualization(
  buffer: Buffer,
  mime: AllowedImageMime,
): Promise<SavedLayout | null> {
  const ext = EXT_BY_MIME[mime];
  const filename = `${crypto.randomUUID()}.${ext}`;

  if (isSupabaseConfigured()) {
    try {
      const client = await supabaseAdminClient();
      const bucket = process.env.SUPABASE_ROOM_LAYOUTS_BUCKET || "room-layouts";
      const objectPath = `ai-visualizations/${new Date().getUTCFullYear()}/${filename}`;
      const upload = await client.storage.from(bucket).upload(objectPath, buffer, {
        contentType: mime,
        upsert: false,
      });
      if (upload.error) throw new Error(upload.error.message);
      const { data } = client.storage.from(bucket).getPublicUrl(objectPath);
      if (data?.publicUrl) return { url: data.publicUrl, storage: "supabase" };
    } catch (error) {
      console.error(
        "[smartspace] Gagal mengunggah hasil visualisasi foto AI ke Supabase Storage:",
        error instanceof Error ? error.message : error,
      );
    }
  }

  if (process.env.VERCEL) {
    return { url: `data:${mime};base64,${buffer.toString("base64")}`, storage: "inline" };
  }

  await fs.mkdir(uploadDir(), { recursive: true });
  await fs.writeFile(path.join(uploadDir(), filename), buffer);
  return { url: `/api/uploads/${filename}`, storage: "local" };
}

/**
 * Loads the original uploaded room photo for image editing. Only accepts the
 * app's own storage previews (Supabase room-photos public URL, local upload
 * route, or a validated data URL) to avoid server-side request forgery.
 */
export async function loadRoomPhotoImage(url: string): Promise<{ buffer: Buffer; mime: AllowedImageMime }> {
  const trimmed = url.trim();
  if (!trimmed) throw new Error("URL foto ruangan kosong.");

  if (trimmed.startsWith("data:image/")) {
    const decoded = decodeBase64Image(trimmed);
    if (!decoded) throw new Error("Data foto ruangan tidak dapat dibaca.");
    const validation = validateImageUpload(decoded);
    if (!validation.ok || !validation.mime) throw new Error(validation.error || "Foto ruangan tidak valid.");
    return { buffer: decoded, mime: validation.mime };
  }

  if (trimmed.startsWith("/api/uploads/")) {
    const name = trimmed.slice("/api/uploads/".length).split("?")[0];
    const file = await readLocalUpload(name);
    if (!file) throw new Error("Foto ruangan lokal tidak ditemukan.");
    return file;
  }

  const { url: supabaseUrl, configured } = getSupabaseEnv();
  const storagePrefix = supabaseUrl ? `${supabaseUrl}/storage/v1/object/public/` : "";
  if (!configured || !storagePrefix || !trimmed.startsWith(storagePrefix)) {
    throw new Error("Sumber foto ruangan tidak diizinkan.");
  }

  const response = await fetch(trimmed, { signal: AbortSignal.timeout(25_000), cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Gagal mengunduh foto ruangan dari Supabase Storage (${response.status}).`);
  }
  const declared = response.headers.get("content-type");
  const buffer = Buffer.from(await response.arrayBuffer());
  const validation = validateImageUpload(
    buffer,
    declared && ALLOWED_IMAGE_MIMES.includes(declared.split(";")[0].trim() as AllowedImageMime)
      ? declared.split(";")[0].trim()
      : null,
  );
  if (!validation.ok || !validation.mime) throw new Error(validation.error || "Foto ruangan tidak valid.");
  return { buffer, mime: validation.mime };
}

export async function readLocalUpload(name: string): Promise<{ buffer: Buffer; mime: AllowedImageMime } | null> {
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/i.test(name)) return null;
  const ext = name.split(".").pop()?.toLowerCase() || "";
  const mime = MIME_BY_EXT[ext];
  if (!mime) return null;
  try {
    const buffer = await fs.readFile(path.join(uploadDir(), name));
    return { buffer, mime };
  } catch {
    return null;
  }
}
