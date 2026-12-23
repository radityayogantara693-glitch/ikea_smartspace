import { runFitCheck } from "./fit-check";
import { buildLocalRecommendations } from "./scoring";
import { SEED_PRODUCTS, SEED_RULES } from "./seed";
import type {
  AiLog,
  FitCheckResult,
  Reservation,
  ReservationItem,
  ReservationStatus,
  RoomProfile,
  RoomProject,
  RoomRecommendation,
  TimelineEntry,
} from "./types";
import type { StoreData } from "./store";

function uid(prefix: number, n: number) {
  // prefix is a three-digit number (300, 400, 500, 600); add five zeros so the
  // first UUID group is exactly eight hex characters and Postgres accepts it.
  return `${prefix}00000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function hoursAgo(hours: number) {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

function buildProjectSeed(
  n: number,
  def: {
    name: string;
    customer: string;
    room: Omit<RoomProfile, "layout_image_url" | "extracted_notes" | "confidence">;
    hoursAgo: number;
  },
) {
  const room: RoomProfile = {
    ...def.room,
    extracted_notes: "Data demo — ukuran dan preferensi diisi manual.",
    confidence: "high",
  };
  const fitCheck: FitCheckResult = runFitCheck(room);
  const engine = buildLocalRecommendations(SEED_PRODUCTS, SEED_RULES, room, fitCheck);
  const createdAt = hoursAgo(def.hoursAgo);
  const projectId = uid(300, n);
  const recId = uid(400, n);
  const recommendation: RoomRecommendation = {
    id: recId,
    project_id: projectId,
    room,
    fit_check: fitCheck,
    recommendations: engine.recommendations,
    summary: engine.summary,
    fit_pass_rate: engine.fit_pass_rate,
    fit_count: engine.fit_count,
    total_evaluated: engine.total_evaluated,
    engine: "deterministic",
    model: "roomfit-scoring-v1",
    created_at: createdAt,
  };
  const project: RoomProject = {
    id: projectId,
    name: def.name,
    customer_name: def.customer,
    room,
    fit_check: fitCheck,
    recommendation_id: recId,
    reservation_id: null,
    created_at: createdAt,
    updated_at: createdAt,
  };
  const log: AiLog = {
    id: uid(600, n),
    project_id: projectId,
    recommendation_id: recId,
    engine: "deterministic",
    model: "roomfit-scoring-v1",
    latency_ms: 4 + n,
    output_summary: engine.summary,
    raw_response: {
      fit_count: engine.fit_count,
      total_evaluated: engine.total_evaluated,
      fit_pass_rate: engine.fit_pass_rate,
      top_5: engine.recommendations.slice(0, 5).map((r) => ({
        sku: r.sku,
        fit_status: r.fit_status,
        ai_score: r.ai_score,
      })),
    },
    created_at: createdAt,
  };
  return { project, recommendation, log };
}

function makeReservation(args: {
  n: number;
  code: string;
  project: RoomProject;
  customer: string;
  phone: string;
  store: string;
  pickupDate: string;
  items: Array<{ sku: string; qty: number }>;
  status: ReservationStatus;
  createdHoursAgo: number;
  updatedHoursAgo: number;
  adminNote: string;
  timeline: Array<{ status: ReservationStatus; note: string; hoursAgo: number }>;
}): Reservation {
  const items: ReservationItem[] = args.items.map(({ sku, qty }) => {
    const product = SEED_PRODUCTS.find((p) => p.sku === sku);
    if (!product) throw new Error(`Seed produk tidak ditemukan: ${sku}`);
    return { sku, name: product.name, qty, price_idr: product.price_idr };
  });
  const total = items.reduce((sum, item) => sum + item.price_idr * item.qty, 0);
  const timeline: TimelineEntry[] = args.timeline.map((t) => ({
    status: t.status,
    note: t.note,
    at: hoursAgo(t.hoursAgo),
  }));
  return {
    id: uid(500, args.n),
    code: args.code,
    project_id: args.project.id,
    project_name: args.project.name,
    customer_name: args.customer,
    phone: args.phone,
    pickup_store: args.store,
    pickup_date: args.pickupDate,
    items,
    total_idr: total,
    status: args.status,
    admin_note: args.adminNote,
    timeline,
    created_at: hoursAgo(args.createdHoursAgo),
    updated_at: hoursAgo(args.updatedHoursAgo),
  };
}

export function createSeedData(): StoreData {
  const a = buildProjectSeed(1, {
    name: "Ruang Tamu Cilandak",
    customer: "Sari Wijaya",
    hoursAgo: 30,
    room: {
      name: "Ruang Tamu Cilandak",
      length_cm: 320,
      width_cm: 280,
      height_cm: 270,
      clearance_cm: 50,
      room_type: "Ruang Tamu",
      style: "Scandinavian",
      budget_idr: 6_000_000,
      categories: ["Sofa", "Meja Kopi", "Rak Buku", "TV Bench"],
    },
  });
  const b = buildProjectSeed(2, {
    name: "Kamar Kerja Tebet",
    customer: "Bima Pratama",
    hoursAgo: 124,
    room: {
      name: "Kamar Kerja Tebet",
      length_cm: 300,
      width_cm: 260,
      height_cm: 270,
      clearance_cm: 40,
      room_type: "Ruang Kerja",
      style: "Minimalis",
      budget_idr: 7_000_000,
      categories: ["Meja Kerja", "Kursi", "Penyimpanan"],
    },
  });
  const c = buildProjectSeed(3, {
    name: "Dapur Kecil Menteng",
    customer: "Dewi Lestari",
    hoursAgo: 150,
    room: {
      name: "Dapur Kecil Menteng",
      length_cm: 280,
      width_cm: 240,
      height_cm: 270,
      clearance_cm: 35,
      room_type: "Dapur",
      style: "Scandinavian",
      budget_idr: 8_000_000,
      categories: ["Meja Makan", "Penyimpanan"],
    },
  });
  const d = buildProjectSeed(4, {
    name: "Ruang Keluarga Bintaro",
    customer: "Sari Wijaya",
    hoursAgo: 6,
    room: {
      name: "Ruang Keluarga Bintaro",
      length_cm: 420,
      width_cm: 340,
      height_cm: 280,
      clearance_cm: 60,
      room_type: "Ruang Tamu",
      style: "Modern",
      budget_idr: 12_000_000,
      categories: ["Sofa", "Meja Kopi", "Rak Buku", "TV Bench"],
    },
  });

  const reservations: Reservation[] = [
    makeReservation({
      n: 1,
      code: "RF-7K2M9Q",
      project: a.project,
      customer: "Sari Wijaya",
      phone: "0812-0000-1001",
      store: "IKEA Alam Sutera",
      pickupDate: hoursAgo(-48).slice(0, 10),
      items: [
        { sku: "STRANDMON-01", qty: 1 },
        { sku: "LACK-01", qty: 1 },
        { sku: "BILLY-01", qty: 2 },
      ],
      status: "pending",
      createdHoursAgo: 28,
      updatedHoursAgo: 28,
      adminNote: "",
      timeline: [
        {
          status: "pending",
          note: "Reservasi diajukan pelanggan dan menunggu peninjauan tim toko.",
          hoursAgo: 28,
        },
      ],
    }),
    makeReservation({
      n: 2,
      code: "RF-3P8XWD",
      project: b.project,
      customer: "Bima Pratama",
      phone: "0812-0000-2002",
      store: "IKEA Jakarta Garden City",
      pickupDate: hoursAgo(-24).slice(0, 10),
      items: [
        { sku: "MICKE-01", qty: 1 },
        { sku: "MARKUS-01", qty: 1 },
        { sku: "KALLAX-02", qty: 1 },
      ],
      status: "ready_for_pickup",
      createdHoursAgo: 118,
      updatedHoursAgo: 22,
      adminNote:
        "Semua barang sudah dicek dan berada di rak Pick-up dekat pintu keluar. Tunjukkan kode reservasi saat mengambil.",
      timeline: [
        { status: "pending", note: "Reservasi diajukan pelanggan.", hoursAgo: 118 },
        {
          status: "confirmed",
          note: "Stok dikonfirmasi. Barang sedang disiapkan di gudang toko.",
          hoursAgo: 96,
        },
        {
          status: "ready_for_pickup",
          note: "Barang sudah di rak Pick-up. Siap diambil sesuai jadwal.",
          hoursAgo: 22,
        },
      ],
    }),
    makeReservation({
      n: 3,
      code: "RF-9H4TLA",
      project: c.project,
      customer: "Dewi Lestari",
      phone: "0812-0000-3003",
      store: "IKEA Sentul City",
      pickupDate: hoursAgo(112).slice(0, 10),
      items: [
        { sku: "LISABO-01", qty: 1 },
        { sku: "FORHOJA-01", qty: 1 },
        { sku: "RASKOG-01", qty: 2 },
      ],
      status: "completed",
      createdHoursAgo: 148,
      updatedHoursAgo: 100,
      adminNote: "Diambil di counter Pick-up oleh yang bersangkutan. Terima kasih sudah berbelanja!",
      timeline: [
        { status: "pending", note: "Reservasi diajukan pelanggan.", hoursAgo: 148 },
        { status: "confirmed", note: "Pesanan dikonfirmasi dan stok dialokasikan.", hoursAgo: 138 },
        { status: "ready_for_pickup", note: "Barang siap diambil di counter Pick-up.", hoursAgo: 124 },
        { status: "completed", note: "Pesanan sudah diambil pelanggan.", hoursAgo: 100 },
      ],
    }),
  ];

  const projects = [a.project, b.project, c.project, d.project];
  a.project.reservation_id = reservations[0].id;
  b.project.reservation_id = reservations[1].id;
  c.project.reservation_id = reservations[2].id;
  [a.project, b.project, c.project].forEach((p, idx) => {
    p.updated_at = reservations[idx].updated_at;
  });

  return {
    products: SEED_PRODUCTS.map((p) => ({ ...p })),
    rules: SEED_RULES.map((r) => ({ ...r })),
    projects,
    recommendations: [a.recommendation, b.recommendation, c.recommendation, d.recommendation],
    reservations,
    aiLogs: [a.log, b.log, c.log, d.log],
  };
}
