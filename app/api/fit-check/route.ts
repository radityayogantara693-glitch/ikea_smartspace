import { NextResponse } from "next/server";
import { extractRoomWithVision, isAiConfigured } from "@/lib/ai";
import { parseRoomInput, runFitCheck, usableArea } from "@/lib/fit-check";
import type { Confidence, FitCheckResponse } from "@/lib/types";
import {
  decodeBase64Image,
  saveRoomLayout,
  validateImageUpload,
  type AllowedImageMime,
} from "@/lib/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RawFields = Record<string, unknown>;

function probe(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function errorResponse(message: string, status: number, errors?: Record<string, string>) {
  return NextResponse.json({ error: message, errors: errors ?? {} }, { status });
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let fields: RawFields = {};
    let imageBuffer: Buffer | null = null;
    let imageName = "denah";
    let declaredMime: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      fields = {
        length_cm: form.get("length_cm"),
        width_cm: form.get("width_cm"),
        height_cm: form.get("height_cm"),
        clearance_cm: form.get("clearance_cm"),
      };
      const entry = form.get("image");
      if (entry && typeof entry === "object" && "arrayBuffer" in entry) {
        const file = entry as File;
        if (file.size > 0) {
          if (file.size > 4 * 1024 * 1024) {
            return errorResponse("Ukuran gambar melebihi 4 MB. Kompres atau perkecil gambar terlebih dahulu.", 413);
          }
          imageBuffer = Buffer.from(await file.arrayBuffer());
          declaredMime = file.type || null;
          imageName = file.name || "denah";
        }
      }
    } else {
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return errorResponse("Format permintaan tidak valid. Gunakan JSON atau FormData.", 400);
      }
      fields = body;
      const base64Value = body.image_base64 ?? body.image_data_url ?? body.image;
      if (typeof base64Value === "string" && base64Value.trim()) {
        const dataUrlMatch = base64Value.match(/^data:(image\/[a-z+.-]+);base64,/i);
        if (dataUrlMatch) declaredMime = dataUrlMatch[1].toLowerCase();
        const decoded = decodeBase64Image(base64Value.trim());
        if (!decoded) return errorResponse("Gambar base64 tidak dapat dibaca.", 400);
        imageBuffer = decoded;
      }
    }

    const manualCheck = parseRoomInput(fields);
    const manualProbe = {
      length_cm: probe(fields.length_cm, 300, 100, 2000),
      width_cm: probe(fields.width_cm, 300, 100, 2000),
      height_cm: probe(fields.height_cm, 270, 150, 600),
      clearance_cm: probe(fields.clearance_cm, 50, 0, 300),
    };

    let input = manualCheck.value ?? null;
    let notes = "";
    let confidence: Confidence = "high";
    let layoutImageUrl: string | undefined;
    let extractedDimensions: FitCheckResponse["extracted_dimensions"];
    let extractionSource: FitCheckResponse["extraction_source"] = "manual";
    let mime: AllowedImageMime | undefined;

    if (imageBuffer) {
      const validation = validateImageUpload(imageBuffer, declaredMime);
      if (!validation.ok || !validation.mime) {
        return errorResponse(validation.error || "Gambar tidak valid.", 400);
      }
      mime = validation.mime;
      const saved = await saveRoomLayout(imageBuffer, mime);
      layoutImageUrl = saved.url;
      const sizeKb = Math.max(1, Math.round(imageBuffer.length / 1024));

      if (isAiConfigured()) {
        const extraction = await extractRoomWithVision({
          buffer: imageBuffer,
          mime,
          manual: manualProbe,
        });
        if (extraction) {
          extractedDimensions = extraction.dimensions;
          notes = extraction.notes;
          const hasDims =
            extraction.dimensions.length_cm !== undefined || extraction.dimensions.width_cm !== undefined;
          if (hasDims) {
            const merged = {
              length_cm: extraction.dimensions.length_cm ?? manualProbe.length_cm,
              width_cm: extraction.dimensions.width_cm ?? manualProbe.width_cm,
              height_cm: extraction.dimensions.height_cm ?? manualProbe.height_cm,
              clearance_cm: extraction.dimensions.clearance_cm ?? manualProbe.clearance_cm,
            };
            const mergedCheck = parseRoomInput(merged);
            if (mergedCheck.ok && mergedCheck.value) {
              input = mergedCheck.value;
              confidence = extraction.confidence;
              extractionSource = "vision";
            } else if (!manualCheck.ok) {
              return errorResponse(
                "Ukuran hasil ekstraksi AI tidak valid. Edit ukuran ruangan secara manual lalu coba lagi.",
                422,
                mergedCheck.errors as Record<string, string>,
              );
            }
          }
        } else {
          notes = `Denah "${imageName}" (${sizeKb} KB) diterima, tetapi ekstraksi otomatis sedang tidak tersedia. Periksa dan edit ukuran ruangan secara manual.`;
        }
      } else {
        notes = `Denah "${imageName}" (${sizeKb} KB) diterima. Ekstraksi otomatis nonaktif — periksa dan edit ukuran ruangan secara manual sebelum menjalankan rekomendasi.`;
      }
    }

    if (!input) {
      return errorResponse(
        "Lengkapi ukuran ruangan (panjang, lebar, tinggi, clearance) atau unggah denah yang ukurannya terbaca.",
        422,
        manualCheck.errors as Record<string, string>,
      );
    }

    if (!notes) {
      notes = "Dihitung dari ukuran manual. Clearance dikurangkan dari kedua sisi panjang dan lebar ruangan.";
    }
    if (!extractionSource || extractionSource === "manual") {
      if (!imageBuffer) extractionSource = "manual";
    }

    const fit = runFitCheck(input);
    const payload: FitCheckResponse = {
      ...fit,
      extracted_notes: notes,
      confidence: imageBuffer && extractionSource === "vision" ? confidence : "high",
      usable_area_cm2: usableArea(fit),
      layout_image_url: layoutImageUrl,
      extracted_dimensions: extractedDimensions,
      extraction_source: extractionSource,
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("[api/fit-check]", error);
    return errorResponse("Terjadi kesalahan saat memeriksa ruangan. Coba lagi.", 500);
  }
}
