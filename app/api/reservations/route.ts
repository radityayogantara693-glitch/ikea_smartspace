import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { isAdminSession } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { RESERVATION_STATUSES, type Reservation, type ReservationItem, type ReservationStatus } from "@/lib/types";
import { validateReservationPayload } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateCode(): string {
  let code = "RF-";
  for (let i = 0; i < 6; i += 1) {
    code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return code;
}

export async function GET(request: Request) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Sesi Catalog Admin diperlukan." }, { status: 401 });
  }
  try {
    const status = new URL(request.url).searchParams.get("status");
    const store = await getStore();
    let reservations = await store.listReservations();
    if (status && RESERVATION_STATUSES.includes(status as ReservationStatus)) {
      reservations = reservations.filter((r) => r.status === status);
    }
    return NextResponse.json({ reservations });
  } catch (error) {
    console.error("[api/reservations GET]", error);
    return NextResponse.json({ error: "Gagal memuat daftar reservasi." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = validateReservationPayload(body);
  if (!parsed.ok || !parsed.value) {
    return NextResponse.json({ error: "Periksa kembali data reservasi.", errors: parsed.errors }, { status: 422 });
  }

  try {
    const store = await getStore();
    const { project_id, customer_name, phone, pickup_store, pickup_date, items } = parsed.value;

    const project = await store.getProject(project_id);
    if (!project) {
      return NextResponse.json({ error: "Proyek ruangan tidak ditemukan. Jalankan ulang rekomendasi." }, { status: 404 });
    }

    const recommendation = project.recommendation_id
      ? await store.getRecommendation(project.recommendation_id)
      : (await store.listRecommendationsByProject(project.id))[0];
    if (!recommendation) {
      return NextResponse.json(
        { error: "Proyek ini belum memiliki hasil rekomendasi. Jalankan rekomendasi terlebih dahulu." },
        { status: 409 },
      );
    }

    if (project.reservation_id) {
      const existing = await store.getReservation(project.reservation_id);
      if (existing && existing.status !== "cancelled") {
        return NextResponse.json(
          {
            error: `Proyek ini sudah memiliki reservasi dengan kode ${existing.code}. Lacak statusnya di halaman Lacak Reservasi.`,
            code: existing.code,
          },
          { status: 409 },
        );
      }
    }

    const reservationItems: ReservationItem[] = [];
    for (const requested of items) {
      const recItem = recommendation.recommendations.find((r) => r.sku === requested.sku);
      if (!recItem) {
        return NextResponse.json(
          { error: `SKU ${requested.sku} tidak termasuk rekomendasi proyek ini.`, errors: { items: "Pilihan tidak valid." } },
          { status: 422 },
        );
      }
      if (!recItem.fit_status) {
        return NextResponse.json(
          { error: `${recItem.name} belum muat di ruang ini dan tidak bisa direservasi.`, errors: { items: "Item belum muat." } },
          { status: 422 },
        );
      }
      const product = await store.getProductBySku(requested.sku);
      if (!product) {
        return NextResponse.json(
          { error: `Produk ${requested.sku} sudah tidak ada di katalog. Jalankan ulang rekomendasi.` },
          { status: 409 },
        );
      }
      if (product.stock < requested.qty) {
        return NextResponse.json(
          {
            error: `Stok ${product.name} tersisa ${product.stock} unit, tidak cukup untuk ${requested.qty} unit.`,
            errors: { items: "Stok tidak mencukupi." },
          },
          { status: 409 },
        );
      }
      reservationItems.push({
        sku: product.sku,
        name: product.name,
        qty: requested.qty,
        price_idr: product.price_idr,
      });
    }

    const total = reservationItems.reduce((sum, item) => sum + item.price_idr * item.qty, 0);

    let code = generateCode();
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const clash = await store.getReservationByCode(code);
      if (!clash) break;
      code = generateCode();
    }

    const defaultDate = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const now = new Date().toISOString();
    const reservation: Reservation = {
      id: crypto.randomUUID(),
      code,
      project_id: project.id,
      project_name: project.name,
      customer_name,
      phone,
      pickup_store,
      pickup_date: pickup_date || defaultDate,
      items: reservationItems,
      total_idr: total,
      status: "pending",
      admin_note: "",
      timeline: [
        {
          status: "pending",
          note: "Reservasi diajukan pelanggan dan menunggu peninjauan tim toko.",
          at: now,
        },
      ],
      created_at: now,
      updated_at: now,
    };

    const created = await store.createReservation(reservation);
    await store.updateProject(project.id, { reservation_id: created.id, updated_at: now });

    return NextResponse.json({ reservation: created }, { status: 201 });
  } catch (error) {
    console.error("[api/reservations POST]", error);
    return NextResponse.json({ error: "Gagal mengajukan reservasi. Coba lagi." }, { status: 500 });
  }
}
