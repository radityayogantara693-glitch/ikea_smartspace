import { ProductImage } from "@/components/product-image";
import type { TopProductStat, TrendPoint } from "@/lib/admin-stats";
import { getProductImage } from "@/lib/product-images";

const FONT = "var(--font-body)";

export function TrendChart({ data, label = "Grafik tren pemakaian SmartSpace 7 hari terakhir" }: { data: TrendPoint[]; label?: string }) {
  const W = 560;
  const H = 248;
  const left = 34;
  const right = 18;
  const top = 34;
  const base = 190;
  const plotW = W - left - right;
  const plotH = base - top;
  const max = Math.max(1, ...data.map((point) => point.count));
  const step = data.length > 1 ? plotW / (data.length - 1) : plotW;
  const ticks = [0, 0.5, 1];

  const points = data.map((point, index) => ({
    ...point,
    x: data.length > 1 ? left + step * index : left + plotW / 2,
    y: base - (point.count > 0 ? Math.max(6, (point.count / max) * plotH) : 3),
  }));

  const linePath = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${base} L ${points[0].x.toFixed(1)} ${base} Z`
      : "";

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="ss-chart-svg">
      <title>{label}</title>
      <defs>
        <linearGradient id="ssTrendFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0058A3" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#0058A3" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {ticks.map((tick) => {
        const y = base - tick * plotH;
        return (
          <g key={tick}>
            <line x1={left} y1={y} x2={W - right} y2={y} stroke="#E6E9ED" strokeWidth={1} strokeDasharray={tick === 0 ? undefined : "4 6"} />
            <text x={left - 9} y={y + 4} textAnchor="end" fontFamily={FONT} fontSize={11} fill="#8A8F98">
              {Math.round(max * tick)}
            </text>
          </g>
        );
      })}

      {areaPath ? <path d={areaPath} fill="url(#ssTrendFill)" /> : null}
      {linePath ? <path d={linePath} fill="none" stroke="#0058A3" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /> : null}

      {points.map((point, index) => {
        const isLast = index === points.length - 1;
        return (
          <g key={point.date}>
            <circle cx={point.x} cy={point.y} r={isLast ? 5.5 : 4} fill={isLast ? "#FFDB0A" : "#FFFFFF"} stroke="#0058A3" strokeWidth={2.4} />
            {point.count > 0 ? (
              <text x={point.x} y={point.y - 12} textAnchor="middle" fontFamily={FONT} fontSize={11.5} fontWeight={700} fill="#111111">
                {point.count}
              </text>
            ) : null}
            <text x={point.x} y={base + 22} textAnchor="middle" fontFamily={FONT} fontSize={11} fontWeight={isLast ? 700 : 500} fill={isLast ? "#0058A3" : "#6B7280"}>
              {point.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function TopProductsChart({ data }: { data: TopProductStat[] }) {
  if (data.length === 0) {
    return (
      <div className="empty-state !py-8">
        <p>Belum ada produk yang muncul dalam rekomendasi.</p>
      </div>
    );
  }
  const max = Math.max(1, ...data.map((item) => item.count));
  const total = Math.max(1, data.reduce((sum, item) => sum + item.count, 0));
  return (
    <div className="ss-bar-list" role="list" aria-label="Produk yang paling sering muncul dalam rekomendasi">
      {data.map((item) => {
        const share = Math.round((item.count / total) * 100);
        return (
          <div key={item.sku} className="ss-bar-row" role="listitem">
            <span className="ss-bar-thumb">
              <ProductImage
                src={getProductImage(item.sku)}
                alt={`Foto ${item.name}`}
                className="ss-bar-thumb-img"
              />
            </span>
            <div className="ss-bar-main">
              <div className="ss-bar-label">
                <strong>{item.name}</strong>
                <span>
                  {item.category} · rata-rata {item.avg_score}% Fit · {item.count}× muncul
                </span>
              </div>
              <div className="ss-bar-track" aria-hidden="true">
                <span style={{ width: `${Math.max(8, (item.count / max) * 100)}%` }} />
              </div>
            </div>
            <span className="ss-bar-share">{share}%</span>
          </div>
        );
      })}
    </div>
  );
}
