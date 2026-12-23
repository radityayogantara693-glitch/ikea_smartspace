import type { LayoutItem } from "@/lib/types";

const FONT = "var(--font-mono)";

const FILLS = ["#FFDB0A", "#0058A3", "#B9D3EA", "#FFE98A", "#7FB0D9", "#FFFFFF"];
const TEXT_COLORS = ["#111111", "#FFFFFF", "#111111", "#111111", "#111111", "#111111"];

interface PlacedItem {
  item: LayoutItem;
  x: number;
  y: number;
  w: number;
  h: number;
  colorIndex: number;
}

function packItems(
  items: LayoutItem[],
  usable: { x: number; y: number; w: number; h: number },
  scale: number,
  gap: number,
  pad: number,
): PlacedItem[] {
  const placed: PlacedItem[] = [];
  let cursorX = usable.x + pad;
  let cursorY = usable.y + pad;
  let rowHeight = 0;
  let colorIndex = 0;

  for (const item of items.slice(0, 6)) {
    const w = Math.max(8, item.placed_width_cm * scale);
    const h = Math.max(8, item.placed_depth_cm * scale);
    if (w > usable.w - pad * 2 || h > usable.h - pad * 2) continue;

    if (cursorX + w > usable.x + usable.w - pad + 0.01) {
      cursorX = usable.x + pad;
      cursorY += rowHeight + gap;
      rowHeight = 0;
    }
    if (cursorY + h > usable.y + usable.h - pad + 0.01) break;

    placed.push({ item, x: cursorX, y: cursorY, w, h, colorIndex });
    cursorX += w + gap;
    rowHeight = Math.max(rowHeight, h);
    colorIndex += 1;
  }
  return placed;
}

export function LayoutPlan({
  lengthCm,
  widthCm,
  clearanceCm,
  items = [],
  mode = "after",
  variant = "full",
  highlightSku,
  label,
  className,
}: {
  lengthCm: number;
  widthCm: number;
  clearanceCm: number;
  items?: LayoutItem[];
  mode?: "before" | "after";
  variant?: "full" | "thumb";
  highlightSku?: string;
  label?: string;
  className?: string;
}) {
  const full = variant === "full";
  const W = full ? 520 : 240;
  const H = full ? 292 : 156;
  const margin = full ? { left: 46, right: 18, top: 18, bottom: 42 } : { left: 10, right: 10, top: 10, bottom: 10 };
  const innerW = W - margin.left - margin.right;
  const innerH = H - margin.top - margin.bottom;

  const safeLength = Number.isFinite(lengthCm) && lengthCm >= 100 ? lengthCm : 320;
  const safeWidth = Number.isFinite(widthCm) && widthCm >= 100 ? widthCm : 280;
  const safeClearance = Number.isFinite(clearanceCm) && clearanceCm >= 0 ? clearanceCm : 50;

  const scale = Math.min(innerW / safeLength, innerH / safeWidth);
  const roomW = safeLength * scale;
  const roomH = safeWidth * scale;
  const roomX = margin.left + (innerW - roomW) / 2;
  const roomY = margin.top + (innerH - roomH) / 2;

  const inset = Math.min(Math.min(roomW, roomH) * 0.18, safeClearance * scale);
  const usable = {
    x: roomX + inset,
    y: roomY + inset,
    w: Math.max(4, roomW - 2 * inset),
    h: Math.max(4, roomH - 2 * inset),
  };

  const placed = mode === "after" ? packItems(items, usable, scale, full ? 7 : 2.6, full ? 4 : 1.5) : [];
  const ariaLabel =
    label ??
    `Denah ${mode === "before" ? "ruang kosong" : "tata letak usulan"} berukuran ${safeLength} kali ${safeWidth} sentimeter dengan clearance ${safeClearance} sentimeter`;

  // Faint 50 cm floor grid inside the room.
  const gridLines: React.ReactNode[] = [];
  for (let cm = 50; cm < safeLength; cm += 50) {
    const x = roomX + cm * scale;
    if (x > roomX + 4 && x < roomX + roomW - 4) {
      gridLines.push(
        <line key={`vx-${cm}`} x1={x} y1={roomY + 2} x2={x} y2={roomY + roomH - 2} stroke="#0058A3" strokeWidth={0.7} opacity={0.12} />,
      );
    }
  }
  for (let cm = 50; cm < safeWidth; cm += 50) {
    const y = roomY + cm * scale;
    if (y > roomY + 4 && y < roomY + roomH - 4) {
      gridLines.push(
        <line key={`hy-${cm}`} x1={roomX + 2} y1={y} x2={roomX + roomW - 2} y2={y} stroke="#0058A3" strokeWidth={0.7} opacity={0.12} />,
      );
    }
  }

  return (
    <svg
      className={className}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={ariaLabel}
      style={{ width: "100%", height: "auto", display: "block" }}
    >
      <title>{ariaLabel}</title>

      {/* Room floor */}
      <rect x={roomX} y={roomY} width={roomW} height={roomH} rx={full ? 9 : 5} fill="#FFFFFF" stroke="#0058A3" strokeWidth={full ? 3.2 : 2.4} />
      {gridLines}

      {/* Clearance zone / usable area */}
      <rect
        x={usable.x}
        y={usable.y}
        width={usable.w}
        height={usable.h}
        rx={full ? 5 : 3}
        fill={mode === "before" ? "#EAF3FB" : "#F4F9FD"}
        stroke="#0058A3"
        strokeWidth={full ? 1.4 : 1}
        strokeDasharray={full ? "6 5" : "3 3"}
        opacity={0.95}
      />

      {/* Door swing arc for a subtle architectural cue */}
      <path
        d={`M${roomX + roomW - Math.min(38, roomW * 0.18)} ${roomY + roomH} A ${Math.min(38, roomW * 0.18)} ${Math.min(38, roomW * 0.18)} 0 0 0 ${roomX + roomW} ${roomY + roomH - Math.min(38, roomW * 0.18)}`}
        fill="none"
        stroke="#0058A3"
        strokeWidth={full ? 1.4 : 1}
        strokeDasharray="4 4"
        opacity={0.55}
      />

      {mode === "before" ? (
        full ? (
          <>
            <text
              x={usable.x + usable.w / 2}
              y={usable.y + usable.h / 2 - 10}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={11}
              fontWeight={600}
              fill="#0058A3"
              letterSpacing="0.06em"
            >
              RUANG KOSONG
            </text>
            <text
              x={usable.x + usable.w / 2}
              y={usable.y + usable.h / 2 + 8}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={10}
              fill="#484848"
            >
              {Math.round(safeLength)} × {Math.round(safeWidth)} cm
            </text>
            <text
              x={usable.x + usable.w / 2}
              y={usable.y + usable.h / 2 + 24}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={9.5}
              fill="#6B6B6B"
            >
              clearance {Math.round(safeClearance)} cm
            </text>
          </>
        ) : null
      ) : placed.length === 0 ? (
        full ? (
          <>
            <text
              x={usable.x + usable.w / 2}
              y={usable.y + usable.h / 2 - 4}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={11}
              fontWeight={600}
              fill="#6B6B6B"
            >
              BELUM ADA TATA LETAK
            </text>
            <text
              x={usable.x + usable.w / 2}
              y={usable.y + usable.h / 2 + 13}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={9.5}
              fill="#6B6B6B"
            >
              belum ada furnitur yang muat
            </text>
          </>
        ) : null
      ) : null}

      {/* Placed furniture footprints drawn to scale */}
      {placed.map(({ item, x, y, w, h, colorIndex }) => {
        const highlighted = highlightSku === item.sku || (highlightSku === undefined && colorIndex === 0);
        const fill = highlighted ? "#FFDB0A" : FILLS[colorIndex % FILLS.length] === "#FFDB0A" ? "#0058A3" : FILLS[colorIndex % FILLS.length];
        const textColor = highlighted ? "#111111" : TEXT_COLORS[colorIndex % TEXT_COLORS.length];
        const shortName = item.name.split(" ")[0].replace(/[^A-Za-zÀ-ÿ]/g, "").slice(0, 9).toUpperCase();
        const showLabel = full && w > 34 && h > 18;
        return (
          <g key={item.sku}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={full ? 4 : 2.5}
              fill={fill}
              stroke={highlighted ? "#111111" : "#0058A3"}
              strokeWidth={highlighted ? 2 : 1.2}
              opacity={fill === "#FFFFFF" ? 0.95 : 1}
            />
            {showLabel ? (
              <text
                x={x + w / 2}
                y={y + h / 2 + 3.5}
                textAnchor="middle"
                fontFamily={FONT}
                fontSize={Math.min(10, Math.max(7.5, w / 8))}
                fontWeight={600}
                fill={textColor}
                style={{ pointerEvents: "none" }}
              >
                {shortName}
              </text>
            ) : null}
          </g>
        );
      })}

      {/* Dimension rulers */}
      {full ? (
        <>
          <g stroke="#111111" strokeWidth={1.1} fill="none">
            <path d={`M${roomX} ${roomY + roomH + 18} H${roomX + roomW}`} />
            <path d={`M${roomX} ${roomY + roomH + 13} v10 M${roomX + roomW} ${roomY + roomH + 13} v10`} />
            <path d={`M${roomX - 18} ${roomY} V${roomY + roomH}`} />
            <path d={`M${roomX - 23} ${roomY} h10 M${roomX - 23} ${roomY + roomH} h10`} />
          </g>
          <rect x={roomX + roomW / 2 - 30} y={roomY + roomH + 12} width={60} height={17} fill="#FFFFFF" />
          <text x={roomX + roomW / 2} y={roomY + roomH + 24.5} textAnchor="middle" fontFamily={FONT} fontSize={10.5} fontWeight={600} fill="#111111">
            {Math.round(safeLength)} cm
          </text>
          <text
            x={roomX - 27}
            y={roomY + roomH / 2}
            textAnchor="middle"
            fontFamily={FONT}
            fontSize={10.5}
            fontWeight={600}
            fill="#111111"
            transform={`rotate(-90 ${roomX - 27} ${roomY + roomH / 2})`}
          >
            {Math.round(safeWidth)} cm
          </text>
        </>
      ) : null}
    </svg>
  );
}

export function BeforeAfterLayout({
  lengthCm,
  widthCm,
  clearanceCm,
  items,
  highlightSku,
  beforeLabel = "Before · Ruang kosong",
  afterLabel = "After · Tata letak usulan",
  note,
}: {
  lengthCm: number;
  widthCm: number;
  clearanceCm: number;
  items: LayoutItem[];
  highlightSku?: string;
  beforeLabel?: string;
  afterLabel?: string;
  note?: string;
}) {
  const legendItems = items.slice(0, 4);
  const areaLabel = `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format((lengthCm * widthCm) / 10_000)} m²`;
  return (
    <div className="ss-beforeafter">
      <figure className="ss-plan-card">
        <figcaption className="ss-plan-head">
          <span className="ss-plan-badge ss-plan-badge-before">Before</span>
          <span className="ss-plan-title">{beforeLabel.replace(/^Before\s*·\s*/, "")}</span>
          <span className="ss-plan-dim mono">
            {Math.round(lengthCm)} × {Math.round(widthCm)} cm
          </span>
        </figcaption>
        <div className="ss-plan-canvas">
          <LayoutPlan
            lengthCm={lengthCm}
            widthCm={widthCm}
            clearanceCm={clearanceCm}
            mode="before"
            label={`Denah ruang kosong ${lengthCm} kali ${widthCm} sentimeter dengan area bersih setelah clearance ${clearanceCm} sentimeter`}
          />
        </div>
        <p className="ss-plan-caption">
          Ruang kosong {areaLabel}. Garis putus-putus menunjukkan area bersih setelah clearance{" "}
          {Math.round(clearanceCm)} cm di tiap sisi.
        </p>
      </figure>

      <figure className="ss-plan-card ss-plan-card-after">
        <figcaption className="ss-plan-head">
          <span className="ss-plan-badge ss-plan-badge-after">After</span>
          <span className="ss-plan-title">{afterLabel.replace(/^After\s*·\s*/, "")}</span>
          <span className="ss-plan-dim mono">{legendItems.length > 0 ? `${legendItems.length} furnitur` : "—"}</span>
        </figcaption>
        <div className="ss-plan-canvas">
          <LayoutPlan
            lengthCm={lengthCm}
            widthCm={widthCm}
            clearanceCm={clearanceCm}
            items={items}
            mode="after"
            highlightSku={highlightSku}
            label={`Denah tata letak usulan ${lengthCm} kali ${widthCm} sentimeter berisi ${items.length} furnitur teratas yang muat`}
          />
        </div>
        {legendItems.length > 0 ? (
          <ul className="ss-plan-legend" aria-label="Furnitur pada tata letak After">
            {legendItems.map((item, index) => (
              <li key={item.sku}>
                <span className={`ss-legend-dot ss-legend-dot-${index}`} aria-hidden="true" />
                <span>{item.name.split(" ").slice(0, 2).join(" ")}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ss-plan-caption">{note || "Belum ada furnitur yang bisa ditempatkan di ruang ini."}</p>
        )}
        {legendItems.length > 0 && note ? <p className="ss-plan-caption">{note}</p> : null}
      </figure>
    </div>
  );
}
