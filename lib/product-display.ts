import type { Product } from "./types";

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/** Deterministic dummy rating so it stays stable between server and client renders. */
export function productRating(product: Pick<Product, "sku">): { rating: number; reviews: number } {
  const hash = hashString(product.sku);
  const rating = 4.3 + ((hash % 7) * 0.1);
  const reviews = 42 + (hash % 260);
  return { rating: Math.round(rating * 10) / 10, reviews };
}

/** Prototype variants derived from category + base colour; no extra database column needed. */
export function productVariants(product: Pick<Product, "category" | "style" | "color">): string[] {
  const base = product.color?.trim() || "Natural";
  const palettes: Record<string, string[]> = {
    Minimalis: ["White", "Light Grey", "Birch"],
    Modern: [base, "Graphite", "Oak"],
    Scandinavian: [base, "Birch", "White"],
    Industrial: [base, "Black", "Concrete Grey"],
  };
  const candidates = palettes[product.style] ?? [base, "White", "Oak"];
  const variants = Array.from(new Set([base, ...candidates.map((c) => c.replace(/\b\w/g, (m) => m.toUpperCase()))]));
  return variants.slice(0, 3);
}

export interface SizeVariant {
  label: string;
  width_cm: number;
  depth_cm: number;
  height_cm: number;
  note?: string;
}

/**
 * Prototype size variants derived from the catalog dimensions. Only categories
 * where IKEA commonly offers several sizes get alternative chips; the base
 * product dimensions used by the fit engine are always the first/selected one.
 */
export function productSizeVariants(
  product: Pick<Product, "category" | "name" | "width_cm" | "depth_cm" | "height_cm">,
): SizeVariant[] {
  const { width_cm: w, depth_cm: d, height_cm: h, category, name } = product;
  const base: SizeVariant = { label: `${w}×${d} cm`, width_cm: w, depth_cm: d, height_cm: h, note: "Sesuai katalog" };
  if (category === "Tempat Tidur" && /160x200/i.test(name)) {
    return [
      { label: "140×200", width_cm: w - 20, depth_cm: d, height_cm: h, note: "Kasur 140×200 cm" },
      { label: "160×200", width_cm: w, depth_cm: d, height_cm: h, note: "Sesuai katalog" },
      { label: "180×200", width_cm: w + 20, depth_cm: d, height_cm: h, note: "Kasur 180×200 cm" },
    ];
  }
  if (category === "Lemari" && w >= 70) {
    return [
      { label: `${w - 20}×${d} cm`, width_cm: w - 20, depth_cm: d, height_cm: h, note: "1 pintu" },
      base,
      { label: `${w + 20}×${d} cm`, width_cm: w + 20, depth_cm: d, height_cm: h, note: "Versi lebih lebar" },
    ];
  }
  if (category === "Meja Makan" && w >= 120) {
    return [
      { label: `${w - 20}×${d} cm`, width_cm: w - 20, depth_cm: d, height_cm: h, note: "Versi ringkas" },
      base,
      { label: `${w + 20}×${d} cm`, width_cm: w + 20, depth_cm: d, height_cm: h, note: "Versi diperpanjang" },
    ];
  }
  if (category === "Sofa" && w >= 160) {
    return [
      { label: `${w - 20}×${d} cm`, width_cm: w - 20, depth_cm: d, height_cm: h, note: "Versi lebih ringkas" },
      base,
      { label: `${w + 20}×${d} cm`, width_cm: w + 20, depth_cm: d, height_cm: h, note: "Versi lebih lebar" },
    ];
  }
  return [base];
}

export function shortProductName(name: string, words = 2): string {
  return name.split(" ").slice(0, words).join(" ");
}

export function colorHexForVariant(variant: string): string {
  const value = variant.toLowerCase();
  if (value.includes("white")) return "#F7F6F2";
  if (value.includes("black") || value.includes("dark") || value.includes("graphite")) return "#2B2B2B";
  if (value.includes("oak") || value.includes("birch") || value.includes("ash") || value.includes("wood")) return "#C79A63";
  if (value.includes("grey") || value.includes("gray") || value.includes("concrete")) return "#9EA4AA";
  if (value.includes("beige") || value.includes("natural") || value.includes("light")) return "#D8C8AE";
  if (value.includes("walnut")) return "#6B4A32";
  if (value.includes("blue")) return "#0058A3";
  return "#B9C4CC";
}
