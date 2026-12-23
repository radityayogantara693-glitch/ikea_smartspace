import { NextResponse } from "next/server";
import { compositeRoomPhotoLocally } from "@/lib/local-compositing";
import { getRoomPolicy, isRecommendationEligible } from "@/lib/room-categories";
import { getStore, type DataStore, type RecommendationVisualizationPatch } from "@/lib/store";
import { loadRoomPhotoImage, saveAiRoomVisualization } from "@/lib/upload";
import type { RoomRecommendation } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface AiVisualizationResponse {
  ok: boolean;
  status: "ready" | "failed" | "skipped";
  room_photo_url: string | null;
  image_url: string | null;
  products: Array<{ sku: string; name: string; category: string }>;
  /** Produk yang gagal/tidak muat slot lantai; tetap ada di daftar rekomendasi. */
  unplaced_products?: Array<{ sku: string; name: string; reason?: string }>;
  model?: string;
  /** True: hasil dibuat oleh compositing/penataan 2D lokal (bukan API image-Gemini). */
  fallback?: boolean;
  message: string;
}

async function patchLog(
  store: DataStore,
  projectId: string,
  patch: RecommendationVisualizationPatch,
): Promise<void> {
  if (!store.updateRecommendationLogVisualization) return;
  try {
    await store.updateRecommendationLogVisualization(projectId, patch);
  } catch (error) {
    console.error("[api/room-visualization] Gagal memperbarui recommendation_logs:", error);
  }
}

/**
 * Conditional AI room visualization (uploaded-photo path only).
 *
 * - Without an uploaded room photo the client never calls this endpoint, so the
 *   default recommendation layout/flow stays untouched.
 * - With a photo: the original is already in Supabase Storage `room-photos`;
 *   only Stage 1–3 eligible products from the stored recommendation are staged
 *   onto the floor using the deterministic local 2D compositor
 *   (`compositeRoomPhotoLocally`, sharp). The edited JPEG is saved to
 *   `room-layouts` and URLs/status are recorded in `recommendation_logs`.
 * - API image-Gemini is intentionally NOT called on this upload path, so the
 *   panel never fails because of Gemini image quota/billing limits.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Format permintaan tidak valid. Gunakan objek JSON." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid. Gunakan JSON." }, { status: 400 });
  }

  const projectId = typeof body.project_id === "string" ? body.project_id.trim() : "";
  if (!UUID_PATTERN.test(projectId)) {
    return NextResponse.json({ error: "ID proyek tidak valid." }, { status: 422 });
  }

  try {
    const store = await getStore();
    const project = await store.getProject(projectId);
    if (!project) {
      return NextResponse.json({ error: "Proyek ruangan tidak ditemukan." }, { status: 404 });
    }

    const photoUrl =
      typeof project.room.layout_image_url === "string" ? project.room.layout_image_url.trim() : "";
    if (!photoUrl) {
      const payload: AiVisualizationResponse = {
        ok: true,
        status: "skipped",
        room_photo_url: null,
        image_url: null,
        products: [],
        message: "Tidak ada foto ruangan yang diunggah; visualisasi foto AI tidak dijalankan.",
      };
      return NextResponse.json(payload);
    }

    let recommendation: RoomRecommendation | null = null;
    if (project.recommendation_id) {
      recommendation = await store.getRecommendation(project.recommendation_id);
    }
    if (!recommendation) {
      recommendation = (await store.listRecommendationsByProject(project.id))[0] ?? null;
    }

    const policy = getRoomPolicy(project.room.room_type);
    const eligibleAll = (recommendation?.recommendations ?? []).filter((item) => {
      if (!isRecommendationEligible(item) || item.room_allowed === false) return false;
      return !policy || policy.allowedCategories.includes(item.category);
    });
    // Sinkron dengan "Tata Letak Ruangan": bila active_sku eligible, letakkan
    // di urutan pertama agar ikut tahap compositing yang sama dengan Before/After.
    const activeSku = typeof body.active_sku === "string" ? body.active_sku.trim().toUpperCase() : "";
    let eligible = eligibleAll.slice(0, 4);
    if (activeSku) {
      const activeIndex = eligibleAll.findIndex((item) => item.sku.toUpperCase() === activeSku);
      if (activeIndex >= 0) {
        const active = eligibleAll[activeIndex];
        eligible = [active, ...eligibleAll.filter((_, index) => index !== activeIndex)].slice(0, 4);
      }
    }

    const fail = async (message: string): Promise<NextResponse> => {
      await patchLog(store, projectId, {
        room_photo_url: photoUrl,
        ai_visualization_url: null,
        ai_visualization_status: "failed",
      });
      const payload: AiVisualizationResponse = {
        ok: false,
        status: "failed",
        room_photo_url: photoUrl,
        image_url: null,
        products: [],
        message,
      };
      return NextResponse.json(payload);
    };

    if (eligible.length === 0) {
      await patchLog(store, projectId, {
        room_photo_url: photoUrl,
        ai_visualization_url: null,
        ai_visualization_status: "skipped",
      });
      const payload: AiVisualizationResponse = {
        ok: true,
        status: "skipped",
        room_photo_url: photoUrl,
        image_url: null,
        products: [],
        message: "Belum ada furnitur eligible yang bisa ditambahkan ke foto ruangan.",
      };
      return NextResponse.json(payload);
    }

    let photo: { buffer: Buffer; mime: "image/jpeg" | "image/png" | "image/webp" };
    try {
      photo = await loadRoomPhotoImage(photoUrl);
    } catch (error) {
      console.error("[api/room-visualization] Gagal memuat foto ruangan:", error);
      return fail("Foto ruangan tidak dapat dimuat dari penyimpanan. Unggah ulang foto lalu coba lagi.");
    }

    const productInputs = eligible.map((item) => ({
      sku: item.sku,
      name: item.name,
      category: item.category,
      style: item.style,
      color: item.color,
      width_cm: item.width_cm,
      depth_cm: item.depth_cm,
      height_cm: item.height_cm,
    }));

    // Jalur upload foto: compositing/penataan 2D lokal sepenuhnya.
    // API image-Gemini sengaja tidak dipanggil di sini.
    let composited: Awaited<ReturnType<typeof compositeRoomPhotoLocally>>;
    try {
      composited = await compositeRoomPhotoLocally({
        photo,
        room: { height_cm: project.room.height_cm },
        products: productInputs,
      });
    } catch (error) {
      console.error(
        "[api/room-visualization] Penataan lokal gagal:",
        error instanceof Error ? error.message : error,
      );
      return fail("Penataan furnitur lokal gagal menyiapkan gambar. Coba lagi beberapa saat lagi.");
    }

    const saved = await saveAiRoomVisualization(composited.buffer, composited.mime);
    if (!saved?.url) {
      return fail("Hasil penataan lokal gagal disimpan ke penyimpanan. Coba lagi.");
    }

    await patchLog(store, projectId, {
      room_photo_url: photoUrl,
      ai_visualization_url: saved.url,
      ai_visualization_status: "ready",
    });

    const categoryBySku = new Map(productInputs.map((item) => [item.sku, item.category]));
    const payload: AiVisualizationResponse = {
      ok: true,
      status: "ready",
      room_photo_url: photoUrl,
      image_url: saved.url,
      products: composited.used.map((item) => ({
        sku: item.sku,
        name: item.name,
        category: categoryBySku.get(item.sku) ?? "",
      })),
      unplaced_products: composited.unplaced,
      model: "local-compositing-v1",
      fallback: true,
      message: `Furnitur IKEA ditata di lantai ruangan dengan compositing 2D lokal (${composited.used.length} furnitur).`,
    };
    return NextResponse.json(payload);
  } catch (error) {
    console.error("[api/room-visualization]", error);
    return NextResponse.json(
      { ok: false, status: "failed", error: "Terjadi kesalahan saat membuat visualisasi foto AI. Coba lagi." },
      { status: 500 },
    );
  }
}
