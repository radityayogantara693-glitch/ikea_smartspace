import type { LayoutItem } from "./types";

/**
 * Server-side Stage-4 layout renderer. It only receives LayoutItem objects that
 * have already passed the strict room allowlist + fitEngine + budget filters
 * from /api/visualize-layout; this module itself never looks up or adds SKUs.
 */

const W = 520;
const H = 292;
const MARGIN = { left: 46, right: 18, top: 18, bottom: 42 };
const GAP = 7;
const PAD = 4;
const FILLS = ["#FFDB0A", "#0058A3", "#B9D3EA", "#FFE98A", "#7FB0D9", "#FFFFFF"];
const TEXT_COLORS = ["#111111", "#FFFFFF", "#111111", "#111111", "#111111", "#111111"];

export interface LayoutPlacement {
  sku: string;
  name: string;
  category: string;
  x_svg: number;
  y_svg: number;
  width_svg: number;
  height_svg: number;
  x_cm: number;
  y_cm: number;
  placed_width_cm: number;
  placed_depth_cm: number;
  orientation: string;
  highlighted: boolean;
}

export interface LayoutImage {
  mode: "before" | "after";
  label: string;
  length_cm: number;
  width_cm: number;
  clearance_cm: number;
  items: LayoutItem[];
  placements: LayoutPlacement[];
  svg: string;
}

export interface LayoutVisualization {
  room_area_cm2: number;
  usable_width_cm: number;
  usable_depth_cm: number;
  before: LayoutImage;
  after: LayoutImage;
  placements: LayoutPlacement[];
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clampRoom(lengthCm: number, widthCm: number, clearanceCm: number) {
  const length = Number.isFinite(lengthCm) && lengthCm >= 100 ? lengthCm : 320;
  const width = Number.isFinite(widthCm) && widthCm >= 100 ? widthCm : 280;
  const clearance = Number.isFinite(clearanceCm) && clearanceCm >= 0 ? clearanceCm : 50;
  const innerW = W - MARGIN.left - MARGIN.right;
  const innerH = H - MARGIN.top - MARGIN.bottom;
  const scale = Math.min(innerW / length, innerH / width);
  const roomW = length * scale;
  const roomH = width * scale;
  const roomX = MARGIN.left + (innerW - roomW) / 2;
  const roomY = MARGIN.top + (innerH - roomH) / 2;
  const inset = Math.min(Math.min(roomW, roomH) * 0.18, clearance * scale);
  const usable = {
    x: roomX + inset,
    y: roomY + inset,
    w: Math.max(4, roomW - 2 * inset),
    h: Math.max(4, roomH - 2 * inset),
  };
  return { length, width, clearance, scale, roomW, roomH, roomX, roomY, usable };
}

function packPlacements(items: LayoutItem[], geometry: ReturnType<typeof clampRoom>, highlightSku?: string): LayoutPlacement[] {
  const { scale, usable, roomX, roomY } = geometry;
  const placed: LayoutPlacement[] = [];
  let cursorX = usable.x + PAD;
  let cursorY = usable.y + PAD;
  let rowHeight = 0;
  let colorIndex = 0;

  for (const item of items.slice(0, 6)) {
    const w = Math.max(8, item.placed_width_cm * scale);
    const h = Math.max(8, item.placed_depth_cm * scale);
    if (w > usable.w - PAD * 2 || h > usable.h - PAD * 2) continue;

    if (cursorX + w > usable.x + usable.w - PAD + 0.01) {
      cursorX = usable.x + PAD;
      cursorY += rowHeight + GAP;
      rowHeight = 0;
    }
    if (cursorY + h > usable.y + usable.h - PAD + 0.01) break;

    const highlighted = highlightSku === item.sku || (highlightSku === undefined && colorIndex === 0);
    placed.push({
      sku: item.sku,
      name: item.name,
      category: item.category,
      x_svg: round(cursorX),
      y_svg: round(cursorY),
      width_svg: round(w),
      height_svg: round(h),
      x_cm: Math.round((cursorX - roomX) / scale),
      y_cm: Math.round((cursorY - roomY) / scale),
      placed_width_cm: item.placed_width_cm,
      placed_depth_cm: item.placed_depth_cm,
      orientation: item.orientation ?? "as-is",
      highlighted,
    });

    cursorX += w + GAP;
    rowHeight = Math.max(rowHeight, h);
    colorIndex += 1;
  }
  return placed;
}

function buildSvg(args: {
  mode: "before" | "after";
  geometry: ReturnType<typeof clampRoom>;
  placements: LayoutPlacement[];
  label: string;
}): string {
  const { mode, geometry, placements, label } = args;
  const { length, width, clearance, scale, roomW, roomH, roomX, roomY, usable } = geometry;
  const font = "Arial, 'Plus Jakarta Sans', sans-serif";

  const grid: string[] = [];
  for (let cm = 50; cm < length; cm += 50) {
    const x = roomX + cm * scale;
    if (x > roomX + 4 && x < roomX + roomW - 4) {
      grid.push(`<line x1="${round(x)}" y1="${round(roomY + 2)}" x2="${round(x)}" y2="${round(roomY + roomH - 2)}" stroke="#0058A3" stroke-width="0.7" opacity="0.12"/>`);
    }
  }
  for (let cm = 50; cm < width; cm += 50) {
    const y = roomY + cm * scale;
    if (y > roomY + 4 && y < roomY + roomH - 4) {
      grid.push(`<line x1="${round(roomX + 2)}" y1="${round(y)}" x2="${round(roomX + roomW - 2)}" y2="${round(y)}" stroke="#0058A3" stroke-width="0.7" opacity="0.12"/>`);
    }
  }

  const door = Math.min(38, roomW * 0.18);
  const parts: string[] = [];
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#FFFFFF"/>`);
  parts.push(`<rect x="${round(roomX)}" y="${round(roomY)}" width="${round(roomW)}" height="${round(roomH)}" rx="9" fill="#FFFFFF" stroke="#0058A3" stroke-width="3.2"/>`);
  parts.push(...grid);
  parts.push(`<rect x="${round(usable.x)}" y="${round(usable.y)}" width="${round(usable.w)}" height="${round(usable.h)}" rx="5" fill="${mode === "before" ? "#EAF3FB" : "#F4F9FD"}" stroke="#0058A3" stroke-width="1.4" stroke-dasharray="${mode === "after" ? "6 5" : "none"}" opacity="0.95"/>`);
  parts.push(`<path d="M${round(roomX + roomW - door)} ${round(roomY + roomH)} A ${round(door)} ${round(door)} 0 0 0 ${round(roomX + roomW)} ${round(roomY + roomH - door)}" fill="none" stroke="#0058A3" stroke-width="1.4" stroke-dasharray="4 4" opacity="0.55"/>`);

  if (mode === "before") {
    const cx = usable.x + usable.w / 2;
    const cy = usable.y + usable.h / 2;
    parts.push(`<text x="${round(cx)}" y="${round(cy - 10)}" text-anchor="middle" font-family="${font}" font-size="11" font-weight="700" fill="#0058A3" letter-spacing="0.06em">RUANG KOSONG</text>`);
    parts.push(`<text x="${round(cx)}" y="${round(cy + 8)}" text-anchor="middle" font-family="${font}" font-size="10" fill="#484848">${Math.round(length)} × ${Math.round(width)} cm</text>`);
    parts.push(`<text x="${round(cx)}" y="${round(cy + 24)}" text-anchor="middle" font-family="${font}" font-size="9.5" fill="#6B6B6B">clearance ${Math.round(clearance)} cm</text>`);
  } else {
    placements.forEach((placement, index) => {
      const paletteIndex = (index + 1) % FILLS.length;
      const candidateFill = FILLS[paletteIndex];
      const actualFill = placement.highlighted ? "#FFDB0A" : candidateFill === "#FFDB0A" ? "#0058A3" : candidateFill;
      const textFill = placement.highlighted ? "#111111" : TEXT_COLORS[paletteIndex];
      const shortName = escapeXml(placement.name.split(" ")[0].replace(/[^A-Za-zÀ-ÿ]/g, "").slice(0, 9).toUpperCase());
      parts.push(`<g><title>${escapeXml(placement.name)}</title><rect x="${placement.x_svg}" y="${placement.y_svg}" width="${placement.width_svg}" height="${placement.height_svg}" rx="4" fill="${actualFill}" stroke="${placement.highlighted ? "#111111" : "#0058A3"}" stroke-width="${placement.highlighted ? 2 : 1.2}"/>`);
      if (placement.width_svg > 34 && placement.height_svg > 18) {
        const fontSize = Math.min(10, Math.max(7.5, placement.width_svg / 8));
        parts.push(`<text x="${round(placement.x_svg + placement.width_svg / 2)}" y="${round(placement.y_svg + placement.height_svg / 2 + 3.5)}" text-anchor="middle" font-family="${font}" font-size="${round(fontSize)}" font-weight="700" fill="${textFill}">${shortName}</text>`);
      }
      parts.push(`</g>`);
    });
  }

  parts.push(`<g stroke="#111111" stroke-width="1.1" fill="none"><path d="M${round(roomX)} ${round(roomY + roomH + 18)} H${round(roomX + roomW)}"/><path d="M${round(roomX)} ${round(roomY + roomH + 13)} v10 M${round(roomX + roomW)} ${round(roomY + roomH + 13)} v10"/><path d="M${round(roomX - 18)} ${round(roomY)} V${round(roomY + roomH)}"/><path d="M${round(roomX - 23)} ${round(roomY)} h10 M${round(roomX - 23)} ${round(roomY + roomH)} h10"/></g>`);
  parts.push(`<rect x="${round(roomX + roomW / 2 - 30)}" y="${round(roomY + roomH + 12)}" width="60" height="17" fill="#FFFFFF"/>`);
  parts.push(`<text x="${round(roomX + roomW / 2)}" y="${round(roomY + roomH + 24.5)}" text-anchor="middle" font-family="${font}" font-size="10.5" font-weight="600" fill="#111111">${Math.round(length)} cm</text>`);
  parts.push(`<text x="${round(roomX - 27)}" y="${round(roomY + roomH / 2)}" text-anchor="middle" font-family="${font}" font-size="10.5" font-weight="600" fill="#111111" transform="rotate(-90 ${round(roomX - 27)} ${round(roomY + roomH / 2)})">${Math.round(width)} cm</text>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXml(label)}"><title>${escapeXml(label)}</title>${parts.join("")}</svg>`;
}

export function buildLayoutVisualization(args: {
  lengthCm: number;
  widthCm: number;
  clearanceCm: number;
  items: LayoutItem[];
  highlightSku?: string;
  maxItems?: number;
}): LayoutVisualization {
  const geometry = clampRoom(args.lengthCm, args.widthCm, args.clearanceCm);
  const { length, width, clearance } = geometry;
  const limit = Math.min(6, Math.max(1, args.maxItems ?? 4));
  const slice = args.items.slice(0, limit);
  const highlight = args.highlightSku && slice.some((item) => item.sku === args.highlightSku) ? args.highlightSku : slice[0]?.sku;
  const placements = packPlacements(slice, geometry, highlight);
  const placedSkus = new Set(placements.map((placement) => placement.sku));
  const placedItems = slice.filter((item) => placedSkus.has(item.sku));

  const beforeLabel = `Before: ruang kosong ${length} kali ${width} cm dengan clearance ${clearance} cm`;
  const afterLabel = `After: tata letak ${placedItems.length} furnitur untuk ruangan ${length} kali ${width} cm`;

  const before: LayoutImage = {
    mode: "before",
    label: beforeLabel,
    length_cm: length,
    width_cm: width,
    clearance_cm: clearance,
    items: [],
    placements: [],
    svg: buildSvg({ mode: "before", geometry, placements: [], label: beforeLabel }),
  };

  const after: LayoutImage = {
    mode: "after",
    label: afterLabel,
    length_cm: length,
    width_cm: width,
    clearance_cm: clearance,
    items: placedItems,
    placements,
    svg: buildSvg({ mode: "after", geometry, placements, label: afterLabel }),
  };

  return {
    room_area_cm2: Math.round(length * width),
    usable_width_cm: Math.round(Math.max(0, length - 2 * clearance)),
    usable_depth_cm: Math.round(Math.max(0, width - 2 * clearance)),
    before,
    after,
    placements,
  };
}
