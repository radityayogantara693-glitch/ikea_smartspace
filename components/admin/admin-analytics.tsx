"use client";

import { BadgeCheck, Layers, Sparkles, TrendingUp, Wallet } from "lucide-react";
import { ProductImage } from "@/components/product-image";
import { TrendChart } from "@/components/admin/charts";
import type { AdminOverview } from "@/components/admin/types";
import { formatCompactIDR, formatIDR, formatNumber } from "@/lib/format";
import { getProductImage } from "@/lib/product-images";

export function AdminAnalytics({ overview }: { overview: AdminOverview }) {
  const { stats, products } = overview;
  const maxRoom = Math.max(1, ...stats.room_types.map((room) => room.count));
  const maxStyle = Math.max(1, ...stats.styles.map((style) => style.count));
  const categories = new Set(products.map((product) => product.category)).size;
  const styleCount = new Set(products.map((product) => product.style)).size;

  return (
    <div className="stack-l">
      <div className="ss-admin-section-head">
        <div>
          <h2 className="display display-md">Analitik</h2>
          <p className="ss-page-sub">Ruangan, gaya, dan produk paling sering muncul.</p>
        </div>
        <span className="ss-spec-chip">{stats.total_recommendations} permintaan</span>
      </div>

      <div className="ss-mini-grid">
        <article className="ss-mini-stat">
          <span className="ss-mini-icon" aria-hidden="true">
            <Sparkles size={18} />
          </span>
          <div>
            <span>Rata-rata skor % Fit</span>
            <strong>
              {formatNumber(stats.avg_score)}
              <small>%</small>
            </strong>
          </div>
        </article>
        <article className="ss-mini-stat">
          <span className="ss-mini-icon" aria-hidden="true">
            <Wallet size={18} />
          </span>
          <div>
            <span>Rata-rata anggaran</span>
            <strong title={formatIDR(stats.avg_budget)}>{formatCompactIDR(stats.avg_budget)}</strong>
          </div>
        </article>
        <article className="ss-mini-stat">
          <span className="ss-mini-icon" aria-hidden="true">
            <BadgeCheck size={18} />
          </span>
          <div>
            <span>Total evaluasi furnitur</span>
            <strong>{stats.total_evaluated}</strong>
          </div>
        </article>
        <article className="ss-mini-stat">
          <span className="ss-mini-icon" aria-hidden="true">
            <Layers size={18} />
          </span>
          <div>
            <span>Kategori &amp; gaya katalog</span>
            <strong>
              {categories}
              <small> / {styleCount} gaya</small>
            </strong>
          </div>
        </article>
      </div>

      <div className="ss-admin-grid ss-admin-grid-wide">
        <section className="panel panel-pad stack-m" aria-labelledby="analytics-trend-title">
          <div className="ss-admin-panel-head">
            <div>
              <span className="eyebrow">Tren pemakaian</span>
              <h2 id="analytics-trend-title" className="display display-sm mt-2">
                7 hari terakhir
              </h2>
            </div>
            <span className="kpi-icon" aria-hidden="true">
              <TrendingUp size={19} />
            </span>
          </div>
          <TrendChart data={stats.trend} label="Grafik tren pemakaian SmartSpace per hari selama 7 hari terakhir" />
        </section>

        <section className="panel panel-pad stack-m" aria-labelledby="analytics-room-title">
          <div className="ss-admin-panel-head">
            <div>
              <span className="eyebrow">Distribusi</span>
              <h2 id="analytics-room-title" className="display display-sm mt-2">
                Jenis Ruangan
              </h2>
            </div>
            <span className="badge badge-neutral">{stats.room_types.length} jenis</span>
          </div>

          {stats.room_types.length === 0 ? (
            <div className="empty-state !py-8">
              <p>Belum ada data ruangan untuk dianalisis.</p>
            </div>
          ) : (
            <div className="ss-dist-list">
              {stats.room_types.map((room, index) => (
                <div key={room.room_type} className="ss-dist-row">
                  <div className="ss-dist-head">
                    <strong>{room.room_type}</strong>
                    <span>
                      {room.count} permintaan · rata-rata {formatNumber(room.avg_fit_pass_rate)}% pass rate · anggaran{" "}
                      {formatCompactIDR(room.avg_budget)}
                    </span>
                  </div>
                  <div className="ss-dist-track" aria-hidden="true">
                    <span
                      style={{
                        width: `${Math.max(8, (room.count / maxRoom) * 100)}%`,
                        background: index === 0 ? "var(--accent)" : "var(--brand)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

        </section>
      </div>

      <div className="ss-admin-grid ss-admin-grid-wide">
        <section className="panel panel-pad stack-m" aria-labelledby="analytics-style-title">
          <div className="ss-admin-panel-head">
            <div>
              <span className="eyebrow">Preferensi</span>
              <h2 id="analytics-style-title" className="display display-sm mt-2">
                Gaya Interior
              </h2>
            </div>
            <span className="badge badge-neutral">{stats.styles.length} gaya</span>
          </div>

          {stats.styles.length === 0 ? (
            <div className="empty-state !py-8">
              <p>Belum ada data gaya interior.</p>
            </div>
          ) : (
            <div className="ss-dist-list">
              {stats.styles.map((style, index) => (
                <div key={style.style} className="ss-dist-row">
                  <div className="ss-dist-head">
                    <strong>{style.style}</strong>
                    <span>{style.count} permintaan</span>
                  </div>
                  <div className="ss-dist-track" aria-hidden="true">
                    <span
                      style={{
                        width: `${Math.max(8, (style.count / maxStyle) * 100)}%`,
                        background: index === 0 ? "var(--brand)" : "#8FB6D8",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel panel-pad stack-m" aria-labelledby="analytics-products-title">
          <div className="ss-admin-panel-head">
            <div>
              <span className="eyebrow">Produk terpopuler</span>
              <h2 id="analytics-products-title" className="display display-sm mt-2">
                Paling Sering Muncul
              </h2>
            </div>
            <span className="badge badge-info">Top {stats.top_products.length}</span>
          </div>

          {stats.top_products.length === 0 ? (
            <div className="empty-state !py-8">
              <p>Belum ada produk yang muncul dalam rekomendasi.</p>
            </div>
          ) : (
            <div className="table-wrap" style={{ boxShadow: "none" }}>
              <table className="table" style={{ minWidth: 560 }}>
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">Produk</th>
                    <th scope="col">Muncul</th>
                    <th scope="col">Rata-rata % Fit</th>
                    <th scope="col">Fit rate</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.top_products.map((product, index) => (
                    <tr key={product.sku}>
                      <td className="table-num">{String(index + 1).padStart(2, "0")}</td>
                      <td>
                        <div className="flex items-center gap-2.5 min-w-[150px]">
                          <span className="ss-analytics-thumb">
                            <ProductImage
                              src={getProductImage(product.sku)}
                              alt={`Foto ${product.name}`}
                              className="ss-analytics-thumb-img"
                            />
                          </span>
                          <span className="min-w-0">
                            <strong className="block text-sm leading-tight">{product.name}</strong>
                            <span className="block text-xs text-[var(--ink-3)]">
                              {product.category} · {product.style}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="table-num">{product.count}×</td>
                      <td className="table-num">{formatNumber(product.avg_score)}%</td>
                      <td>
                        <span className={`badge ${product.fit_rate >= 75 ? "badge-success" : "badge-warning"}`}>
                          {formatNumber(product.fit_rate)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
