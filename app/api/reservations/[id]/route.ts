import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/auth";
import { getStore } from "@/lib/store";
import {
  ALLOWED_TRANSITIONS,
  RESERVATION_STATUSES,
  STATUS_LABELS,
  type ReservationStatus,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Sesi Catalog Admin diperlukan." }, { status: 401 });
  }
  const { id } = await context.params;
  try {
    const store = await getStore();
    const reservation = (await store.getReservation(id)) ?? (await store.getReservationByCode(id));
    if (!reservation) return NextResponse.json({ error: "Reservasi tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ reservation });
  } catch (error) {
    console.error("[api/reservations/[id] GET]", error);
    return NextResponse.json({ error: "Gagal memuat reservasi." }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) {
    return NextResponse.json(
      { error: "Sesi Catalog Admin diperlukan untuk mengubah status reservasi." },
      { status: 401 },
    );
  }
  const { id } = await context.params;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const nextStatus = typeof body.status === "string" ? body.status.trim() : "";
  const note = typeof body.admin_note === "string" ? body.admin_note.trim() : "";

  if (!RESERVATION_STATUSES.includes(nextStatus as ReservationStatus)) {
    return NextResponse.json(
      {
        error: "Status tidak dikenal. Gunakan salah satu: pending, confirmed, ready_for_pickup, completed, cancelled.",
        errors: { status: "Status tidak valid." },
      },
      { status: 422 },
    );
  }
  if (note.length > 500) {
    return NextResponse.json(
      { error: "Catatan admin maksimal 500 karakter.", errors: { admin_note: "Maksimal 500 karakter." } },
      { status: 422 },
    );
  }

  try {
    const store = await getStore();
    const existing = await store.getReservation(id);
    if (!existing) return NextResponse.json({ error: "Reservasi tidak ditemukan." }, { status: 404 });

    const status = nextStatus as ReservationStatus;
    const allowed = ALLOWED_TRANSITIONS[existing.status];
    if (!allowed.includes(status)) {
      return NextResponse.json(
        {
          error: `Status tidak bisa diubah dari "${STATUS_LABELS[existing.status]}" ke "${STATUS_LABELS[status]}". Pilih transisi yang tersedia.`,
          errors: { status: "Transisi status tidak diizinkan." },
          allowed,
        },
        { status: 409 },
      );
    }

    const statusChanged = status !== existing.status;
    const noteChanged = note !== existing.admin_note;
    if (status === "cancelled" && statusChanged && note.length === 0) {
      return NextResponse.json(
        {
          error: "Catatan admin wajib diisi saat membatalkan reservasi agar pelanggan tahu alasannya.",
          errors: { admin_note: "Catatan wajib diisi untuk pembatalan." },
        },
        { status: 422 },
      );
    }
    if (!statusChanged && !noteChanged) {
      return NextResponse.json({ reservation: existing, unchanged: true });
    }

    const at = new Date().toISOString();
    const timeline = [
      ...existing.timeline,
      {
        status,
        note:
          statusChanged
            ? note || `Status diperbarui menjadi ${STATUS_LABELS[status]}.`
            : note || existing.admin_note || "Catatan admin diperbarui.",
        at,
      },
    ];

    const reservation = await store.updateReservation(id, {
      status,
      admin_note: note,
      timeline,
      updated_at: at,
    });
    return NextResponse.json({ reservation });
  } catch (error) {
    console.error("[api/reservations/[id] PATCH]", error);
    return NextResponse.json({ error: "Gagal memperbarui reservasi." }, { status: 500 });
  }
}
