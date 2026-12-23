import { NextResponse } from "next/server";
import { buildRequestHistory, computeAdminStats } from "@/lib/admin-stats";
import { isAiConfigured } from "@/lib/ai";
import { getSession } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { getStore } from "@/lib/store";
import { buildXlsx, type XlsxSheet } from "@/lib/xlsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Sesi Catalog Admin diperlukan untuk mengekspor data." }, { status: 401 });
  }

  try {
    const store = await getStore();
    const [products, rules, projects, recommendations] = await Promise.all([
      store.listProducts(),
      store.listRules(),
      store.listProjects(),
      store.listRecommendations(),
    ]);

    const stats = computeAdminStats(products, recommendations, projects);
    const requests = buildRequestHistory(projects, recommendations, 1000);
    const generatedAt = new Date().toISOString();

    const summarySheet: XlsxSheet = {
      name: "Ringkasan",
      widths: [34, 30, 50],
      rows: [
        ["Metrik", "Nilai", "Keterangan"],
        ["Dibuat", formatDateTime(generatedAt), "Waktu ekspor (WIB)"],
        ["Total Produk", stats.total_products, "Jumlah SKU di katalog"],
        ["Total Rekomendasi", stats.total_recommendations, "Permintaan rekomendasi tersimpan"],
        ["Pengguna Aktif", stats.active_users, "Nama pelanggan unik dengan proyek"],
        ["Fit-Pass Rate (%)", stats.fit_pass_rate, `${stats.fit_count} dari ${stats.total_evaluated} evaluasi lolos cek dimensi`],
        ["Rata-rata Skor (% Fit)", stats.avg_score, "Rata-rata seluruh item rekomendasi"],
        ["Rata-rata Anggaran (Rp)", stats.avg_budget, "Rata-rata anggaran permintaan"],
        ["AI Provider", isAiConfigured() ? "Aktif" : "Nonaktif (scoring lokal)", "Hanya memengaruhi skor & alasan"],
        ["Penyimpanan", store.backend === "supabase" ? "Supabase" : "Lokal (.data/store.json)", "Sumber data prototipe"],
      ],
    };

    const productsSheet: XlsxSheet = {
      name: "Produk",
      widths: [16, 34, 16, 15, 12, 12, 12, 16, 22, 34, 60],
      rows: [
        [
          "SKU",
          "Nama Produk",
          "Kategori",
          "Gaya",
          "Lebar P (cm)",
          "Kedalaman L (cm)",
          "Tinggi T (cm)",
          "Harga (Rp)",
          "Warna",
          "Jenis Ruang",
          "Deskripsi",
        ],
        ...products.map((product) => [
          product.sku,
          product.name,
          product.category,
          product.style,
          product.width_cm,
          product.depth_cm,
          product.height_cm,
          product.price_idr,
          product.color,
          product.room_types.join(", "),
          product.description,
        ]),
      ],
    };

    const requestsSheet: XlsxSheet = {
      name: "Permintaan",
      widths: [38, 26, 20, 20, 15, 15, 10, 10, 10, 11, 16, 10, 12, 10, 30, 12, 16, 22, 70],
      rows: [
        [
          "ID Proyek",
          "Nama Rencana",
          "Pelanggan",
          "Tanggal",
          "Jenis Ruang",
          "Gaya",
          "Panjang (cm)",
          "Lebar (cm)",
          "Tinggi (cm)",
          "Clearance (cm)",
          "Anggaran (Rp)",
          "Muat",
          "Total Dievaluasi",
          "Pass Rate (%)",
          "Produk Teratas",
          "Skor Teratas",
          "Engine",
          "Model",
          "Ringkasan",
        ],
        ...requests.map((request) => [
          request.id,
          request.project_name,
          request.customer_name,
          formatDateTime(request.created_at),
          request.room.room_type,
          request.room.style,
          request.room.length_cm,
          request.room.width_cm,
          request.room.height_cm,
          request.room.clearance_cm,
          request.room.budget_idr,
          request.fit_count,
          request.total_evaluated,
          request.fit_pass_rate,
          request.top_item_name,
          request.top_item_score,
          request.engine === "llm" ? "AI" : "Scoring lokal",
          request.model,
          request.summary,
        ]),
      ],
    };

    const rulesSheet: XlsxSheet = {
      name: "Aturan Clearance",
      widths: [20, 18, 18, 60, 22],
      rows: [
        ["Kategori", "Clearance Depan (cm)", "Clearance Samping (cm)", "Catatan", "Diperbarui"],
        ...rules.map((rule) => [
          rule.category,
          rule.front_clearance_cm,
          rule.side_clearance_cm,
          rule.notes,
          formatDateTime(rule.updated_at),
        ]),
      ],
    };

    const trendSheet: XlsxSheet = {
      name: "Tren 7 Hari",
      widths: [16, 16, 22],
      rows: [
        ["Tanggal", "Label", "Jumlah Rekomendasi"],
        ...stats.trend.map((point) => [point.date, point.label, point.count]),
      ],
    };

    const buffer = buildXlsx([summarySheet, productsSheet, requestsSheet, rulesSheet, trendSheet]);
    const stamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="IKEA-SmartSpace-Export-${stamp}.xlsx"`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[api/admin/export]", error);
    return NextResponse.json({ error: "Gagal membuat file Excel. Coba lagi." }, { status: 500 });
  }
}
