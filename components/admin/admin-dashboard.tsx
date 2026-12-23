"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  History,
  Package,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { LayoutPlan } from "@/components/layout-preview";
import { TopProductsChart, TrendChart } from "@/components/admin/charts";
import type { AdminOverview, AdminSection } from "@/components/admin/types";
import { formatCompactIDR, formatDateTime, formatNumber } from "@/lib/format";

export function AdminDashboard({
  overview,
  onNavigate,
}: {
  overview: AdminOverview;
  onNavigate: (section: AdminSection) => void;
}) {
  const { stats, requests, meta, products } = overview;
  const recent = requests.slice(0, 4);
  const categories = new Set(products.map((product) => product.category)).size;
  const styles = new Set(products.map((product) => product.style)).size;

  return (
    <div className="stack-l">
      <div className="ss-kpi-grid" aria-label="Kartu ringkasan">
        <article className="ss-kpi-card">
          <div className="ss-kpi-top">
            <span>Total Produk</span>
            <span className="ss-kpi-icon ss-kpi-icon-blue" aria-hidden="true">
              <Package size={19} />
            </span>
          </div>
          <strong className="ss-kpi-value">{stats.total_products}</strong>
          <p>
            {categories} kategori · {styles} gaya interior
          </p>
        </article>

        <article className="ss-kpi-card">
          <div className="ss-kpi-top">
            <span>Total Rekomendasi</span>
            <span className="ss-kpi-icon ss-kpi-icon-yellow" aria-hidden="true">
              <Sparkles size={19} />
            </span>
          </div>
          <strong className="ss-kpi-value">{stats.total_recommendations}</strong>
          <p>{meta.project_count} proyek ruangan tersimpan</p>
        </article>

        <article className="ss-kpi-card">
          <div className="ss-kpi-top">
            <span>Pengguna Aktif</span>
            <span className="ss-kpi-icon ss-kpi-icon-soft" aria-hidden="true">
              <Users size={19} />
            </span>
          </div>
          <strong className="ss-kpi-value">{stats.active_users}</strong>
          <p>Anggaran rata-rata {formatCompactIDR(stats.avg_budget)}</p>
        </article>

        <article className="ss-kpi-card">
          <div className="ss-kpi-top">
            <span>Fit-Pass Rate</span>
            <span className="ss-kpi-icon ss-kpi-icon-green" aria-hidden="true">
              <TrendingUp size={19} />
            </span>
          </div>
          <strong className="ss-kpi-value">
            {formatNumber(stats.fit_pass_rate)}
            <small>%</small>
          </strong>
          <div
            className="ss-kpi-bar"
            role="img"
            aria-label={`${formatNumber(stats.fit_pass_rate)} persen furnitur lolos cek dimensi`}
          >
            <span style={{ width: `${Math.min(100, Math.max(0, stats.fit_pass_rate))}%` }} />
          </div>
          <p>
            {stats.fit_count}/{stats.total_evaluated} furnitur lolos cek dimensi
          </p>
        </article>
      </div>

      <div className="ss-admin-grid ss-admin-grid-wide">
        <section className="panel panel-pad stack-m" aria-labelledby="admin-trend-title">
          <div className="ss-admin-panel-head">
            <div>
              <span className="ss-eyebrow">Statistik</span>
              <h2 id="admin-trend-title" className="display display-sm">
                Tren Penggunaan SmartSpace
              </h2>
            </div>
            <span className="ss-spec-chip">7 hari terakhir</span>
          </div>
          <TrendChart data={stats.trend} />
        </section>

        <section className="panel panel-pad stack-m" aria-labelledby="admin-top-title">
          <div className="ss-admin-panel-head">
            <div>
              <span className="ss-eyebrow">Peringkat</span>
              <h2 id="admin-top-title" className="display display-sm">
                Produk Terpopuler
              </h2>
            </div>
            <span className="ss-kpi-icon ss-kpi-icon-yellow" aria-hidden="true">
              <Boxes size={18} />
            </span>
          </div>
          <TopProductsChart data={stats.top_products} />
          <button type="button" className="ss-text-link self-start" onClick={() => onNavigate("analytics")}>
            Analitik lengkap <ArrowRight size={14} aria-hidden="true" />
          </button>
        </section>
      </div>

      <div className="ss-admin-grid ss-admin-grid-wide">
        <section className="panel panel-pad stack-m" aria-labelledby="admin-recent-title">
          <div className="ss-admin-panel-head">
            <div>
              <span className="ss-eyebrow">Aktivitas</span>
              <h2 id="admin-recent-title" className="display display-sm">
                Permintaan Terbaru
              </h2>
            </div>
            <button type="button" className="ss-text-link" onClick={() => onNavigate("products")}>
              Semua riwayat <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          {recent.length === 0 ? (
            <div className="empty-state !py-8">
              <span className="empty-icon" aria-hidden="true">
                <History size={22} />
              </span>
              <h3>Belum ada permintaan</h3>
              <Link href="/recommend" className="ss-text-link mt-1">
                Coba SmartSpace <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="ss-history-list">
              {recent.map((request) => (
                <article key={request.id} className="ss-history-card ss-history-card-compact">
                  <div className="ss-history-thumb" aria-hidden="true">
                    <LayoutPlan
                      lengthCm={request.room.length_cm}
                      widthCm={request.room.width_cm}
                      clearanceCm={request.room.clearance_cm}
                      items={request.layout_items}
                      highlightSku={request.layout_items[0]?.sku}
                      variant="thumb"
                      mode="after"
                    />
                  </div>
                  <div className="ss-history-body">
                    <div className="ss-history-top">
                      <div className="min-w-0">
                        <h3>{request.project_name}</h3>
                        <p className="meta">
                          {request.customer_name} · {request.room.room_type} · {request.room.style}
                        </p>
                      </div>
                      <span className={`ss-fit-pill ${request.fit_pass_rate >= 75 ? "is-high" : "is-mid"}`}>
                        {formatNumber(request.fit_pass_rate)}% Fit
                      </span>
                    </div>
                    <div className="ss-history-foot">
                      <span className="meta">
                        {request.fit_count}/{request.total_evaluated} muat · {request.top_item_name.split(" ").slice(0, 2).join(" ")}
                      </span>
                      <Link
                        href={`/recommend?result=${request.id}`}
                        className="icon-btn icon-btn-bordered"
                        aria-label={`Buka hasil ${request.project_name}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="stack-m">
          <section className="panel panel-pad stack-m" aria-labelledby="admin-info-title">
            <div className="ss-admin-panel-head">
              <div>
                <span className="ss-eyebrow">Sistem</span>
                <h2 id="admin-info-title" className="display display-sm">
                  Info Data
                </h2>
              </div>
              <span className="ss-kpi-icon ss-kpi-icon-blue" aria-hidden="true">
                <BadgeCheck size={18} />
              </span>
            </div>
            <dl className="ss-config-list">
              <div>
                <dt>Penyimpanan</dt>
                <dd>{meta.store_backend === "supabase" ? "Supabase" : "Lokal (.data)"}</dd>
              </div>
              <div>
                <dt>AI Engine</dt>
                <dd>{meta.ai_configured ? "Gemini / OpenAI aktif" : "Scoring lokal (fallback)"}</dd>
              </div>
              <div>
                <dt>Dimuat</dt>
                <dd>{formatDateTime(meta.generated_at)}</dd>
              </div>
              <div>
                <dt>Fokus katalog</dt>
                <dd>Kesesuaian dimensi &amp; clearance</dd>
              </div>
            </dl>
            <button type="button" className="btn btn-secondary btn-sm self-start" onClick={() => onNavigate("settings")}>
              Buka pengaturan <ArrowRight size={14} aria-hidden="true" />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
