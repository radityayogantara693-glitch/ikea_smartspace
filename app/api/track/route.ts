import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") || "").trim();
  if (!q) {
    return NextResponse.json({ error: "Masukkan kode reservasi atau ID proyek." }, { status: 400 });
  }
  if (q.length > 80) {
    return NextResponse.json({ error: "Kode pencarian terlalu panjang." }, { status: 400 });
  }

  try {
    const store = await getStore();
    const reservation = await store.getReservationByCode(q);
    if (reservation) {
      const project = await store.getProject(reservation.project_id);
      const recommendation = project?.recommendation_id
        ? await store.getRecommendation(project.recommendation_id)
        : (await store.listRecommendationsByProject(reservation.project_id))[0];
      return NextResponse.json({
        type: "reservation",
        reservation,
        project: project ?? null,
        recommendation: recommendation ?? null,
      });
    }

    // Project IDs are UUIDs. Only attempt an exact ID lookup for UUID-shaped input.
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(q)) {
      const project = await store.getProject(q);
      if (project) {
        const recommendation = project.recommendation_id
          ? await store.getRecommendation(project.recommendation_id)
          : (await store.listRecommendationsByProject(project.id))[0];
        const linkedReservation = project.reservation_id ? await store.getReservation(project.reservation_id) : null;
        if (linkedReservation) {
          return NextResponse.json({
            type: "reservation",
            reservation: linkedReservation,
            project,
            recommendation: recommendation ?? null,
          });
        }
        return NextResponse.json({
          type: "project",
          reservation: null,
          project,
          recommendation: recommendation ?? null,
        });
      }
    }

    return NextResponse.json(
      { error: `Kode "${q}" tidak ditemukan. Periksa kembali kode reservasi (contoh: RF-7K2M9Q) atau ID proyek Anda.` },
      { status: 404 },
    );
  } catch (error) {
    console.error("[api/track]", error);
    return NextResponse.json({ error: "Gagal melacak reservasi. Coba lagi." }, { status: 500 });
  }
}
