/**
 * Local, verified IKEA product/lifestyle photography (sourced from IKEA's
 * official US image CDN and bundled in /public/images) keyed by catalog SKU.
 */

const PRODUCT_GALLERY: Record<string, string[]> = {
  "STRANDMON-01": [
    "/images/products/strandmon-wing-chair.jpg",
    "/images/products/strandmon-wing-chair-alt.jpg",
    "/images/products/strandmon-wing-chair-detail.jpg",
  ],
  "KIVIK-03": [
    "/images/products/kivik-3-seat.jpg",
    "/images/products/kivik-3-seat-room.jpg",
    "/images/products/kivik-3-seat-detail.jpg",
  ],
  "UPPLAND-02": ["/images/products/uppland-sofa.jpg"],
  "FRIHETEN-03": ["/images/products/friheten-sleeper.jpg"],
  "POANG-01": ["/images/products/poang-armchair.jpg"],
  "LACK-01": ["/images/products/lack-coffee-table.jpg"],
  "STOCKHOLM-01": ["/images/products/stockholm-coffee-table.jpg"],
  "BILLY-01": [
    "/images/products/billy-bookcase.jpg",
    "/images/products/billy-bookcase-room.jpg",
    "/images/products/billy-bookcase-detail.jpg",
  ],
  "KALLAX-02": ["/images/products/kallax-shelf.jpg"],
  "MICKE-01": [
    "/images/products/micke-desk.jpg",
    "/images/products/micke-desk-room.jpg",
    "/images/products/micke-desk-detail.jpg",
  ],
  "LAGKAPTEN-ALEX-01": ["/images/products/lagkapten-alex-desk.jpg"],
  "MARKUS-01": ["/images/products/markus-office-chair.jpg"],
  "MALM-01": ["/images/products/malm-bed.jpg", "/images/products/malm-bed-room.jpg", "/images/products/malm-bed-detail.jpg"],
  "HEMNES-01": ["/images/products/hemnes-daybed.jpg"],
  "KLEPPSTAD-01": ["/images/products/kleppstad-wardrobe.jpg"],
  "PAX-GRIMO-01": ["/images/products/pax-grimo-wardrobe.jpg"],
  "SANDSBERG-01": ["/images/products/sandsberg-table.jpg"],
  "NORDVIKEN-01": ["/images/products/nordviken-table.jpg"],
  "LISABO-01": ["/images/products/lisabo-table.jpg"],
  "BESTA-01": ["/images/products/besta-tv-bench.jpg"],
  "HEMNES-02": ["/images/products/hemnes-tv-unit.jpg"],
  "EKET-01": ["/images/products/eket-cabinet.jpg"],
  "RASKOG-01": ["/images/products/raskog-cart.jpg"],
  "FORHOJA-01": ["/images/products/forhoja-cart.jpg"],
  "HYLTARP-01": ["/images/products/hyltarp-sofa.jpg"],
  "DYVLINGE-01": ["/images/products/dyvlinge-chair.jpg"],
  "LACK-02": ["/images/products/lack-side-table.jpg"],
  "BRIMNES-01": ["/images/products/brimnes-wardrobe.jpg"],
  "LISABO-CHAIR-01": ["/images/products/lisabo-chair.jpg"],
};

export const FALLBACK_PRODUCT_IMAGE = "/images/products/fallback.svg";

export function getProductImages(sku: string): string[] {
  const images = PRODUCT_GALLERY[sku];
  if (images && images.length > 0) return images;
  return [FALLBACK_PRODUCT_IMAGE];
}

export function getProductImage(sku: string): string {
  return getProductImages(sku)[0];
}

export const INTERIOR_IMAGES = {
  livingRoom: "/images/interiors/living-room.jpg",
  livingRoomDetail: "/images/interiors/living-room-detail.jpg",
  bedroom: "/images/interiors/bedroom.jpg",
  workspace: "/images/interiors/workspace.jpg",
  study: "/images/interiors/study.jpg",
  kitchen: "/images/interiors/kitchen.jpg",
} as const;
