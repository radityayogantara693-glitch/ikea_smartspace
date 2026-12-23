import { getProductRoomRoles, getRoomPolicy, ROOM_ROLE_LABELS, type RoomRole } from "./room-categories";
import type { Product, RoomType } from "./types";

/**
 * Optional "Jenis produk" preference (Step 4).
 * Chips are shortcuts; free-text chips/terms are also accepted. Empty / "Semua"
 * means no type preference (normal room-allowlist recommendation).
 * The preference only PRIORITIZES room-valid candidates — it never bypasses
 * the Stage-1 room hard-filter or the Stage-2 fit/budget checks.
 */
export const PRODUCT_TYPE_CHIPS = ["Kursi", "Meja", "Sofa", "Rak", "Lemari", "Tempat Tidur"] as const;
export const ALL_PRODUCT_TYPES_LABEL = "Semua";
export const MAX_PRODUCT_TYPES = 8;
export const MAX_PRODUCT_TYPE_LENGTH = 30;

const ALL_TOKENS = new Set([
  "semua",
  "all",
  "semua jenis",
  "semua jenis sesuai ruangan",
  "semua produk",
  "apa saja",
  "any",
]);

function canonicalChip(value: string): string {
  const match = PRODUCT_TYPE_CHIPS.find((chip) => chip.toLowerCase() === value.toLowerCase());
  return match ?? value;
}

/** Splits free text by comma/semicolon/newline into normalized type tokens. */
export function parseProductTypeInput(value: string): string[] {
  return normalizeProductTypes(value);
}

/** Normalizes a string or array of strings; drops "Semua"/"all" and duplicates. */
export function normalizeProductTypes(value: unknown): string[] {
  const raw: string[] = [];
  const push = (item: unknown) => {
    if (typeof item === "string") {
      for (const part of item.split(/[,;\n]+/)) {
        const cleaned = part.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
        if (cleaned) raw.push(cleaned);
      }
    }
  };
  if (Array.isArray(value)) value.forEach(push);
  else push(value);

  const result: string[] = [];
  const seen = new Set<string>();
  for (const token of raw) {
    const clipped = token.slice(0, MAX_PRODUCT_TYPE_LENGTH).trim();
    if (!clipped) continue;
    const lower = clipped.toLowerCase();
    if (ALL_TOKENS.has(lower)) continue;
    if (seen.has(lower)) continue;
    seen.add(lower);
    result.push(canonicalChip(clipped));
    if (result.length >= MAX_PRODUCT_TYPES) break;
  }
  return result;
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const WORD_SYNONYMS: Record<string, string[]> = {
  // "Lemari" is kept strict (wardrobe/cabinet furniture only); "kabinet" can
  // still be typed as free text to target cabinet products explicitly.
  lemari: ["lemari", "wardrobe", "closet"],
  kabinet: ["kabinet", "cabinet"],
  meja: ["meja", "table", "desk"],
  kursi: ["kursi", "chair"],
  rak: ["rak", "shelf", "shelves"],
  sofa: ["sofa", "couch"],
  bed: ["tempat tidur", "bed", "daybed"],
  "tempat tidur": ["tempat tidur", "bed", "daybed"],
  tv: ["tv", "televisi"],
};

function padded(haystack: string): string {
  return ` ${haystack} `;
}

function hasWord(haystackPadded: string, word: string): boolean {
  return haystackPadded.includes(` ${word} `);
}

function termMatches(haystack: string, term: string): boolean {
  const normalizedTerm = normalizeText(term);
  if (!normalizedTerm) return false;
  const hay = padded(haystack);
  const words = normalizedTerm.split(" ").filter(Boolean);
  return words.every((word) => {
    // Direct word or known synonym expansion (e.g. lemari → kabinet).
    const alternatives = WORD_SYNONYMS[word] ?? [word];
    return alternatives.some((alt) => hasWord(hay, alt));
  });
}

/**
 * Returns 2 for a direct name/category match, 1 for a role/alias match, 0 if
 * the product doesn't match any requested type.
 */
export function getProductTypePriority(
  product: Pick<Product, "sku" | "name" | "category" | "room_types">,
  productTypes: unknown,
  roomType?: RoomType | string | null,
): number {
  const requested = normalizeProductTypes(productTypes);
  if (requested.length === 0) return 0;

  const categories = (product.category || "").split(/[\/,]/).map((part) => part.trim());
  const directHaystack = normalizeText(`${product.name} ${product.category}`);
  const roomPolicy = roomType ? getRoomPolicy(roomType) : null;
  // Only consider room-role labels that the selected room actually allows, so
  // e.g. EKET's kitchen role does not make it look like a "Rak" in a bedroom.
  const roles = getProductRoomRoles(product).filter(
    (role) => !roomPolicy || roomPolicy.allowedRoles.includes(role as RoomRole),
  );
  const shelfOnlyRoles = roles.filter((role) => role === "display_shelf" || role === "tv_shelf");
  const roleText = roles.map((role) => `${role.replace(/_/g, " ")} ${ROOM_ROLE_LABELS[role]}`).join(" ");
  const shelfText = shelfOnlyRoles
    .map((role) => `${role.replace(/_/g, " ")} ${ROOM_ROLE_LABELS[role]}`)
    .join(" ");
  // Also include category fragments split by " / " for names like "LAGKAPTEN / ALEX".
  const extendedHaystack = normalizeText(
    `${product.name} ${product.category} ${categories.join(" ")} ${roleText}`,
  );
  const shelfHaystack = normalizeText(
    `${product.name} ${product.category} ${categories.join(" ")} ${shelfText}`,
  );

  let best = 0;
  for (const term of requested) {
    // Canonical "Rak" only matches bookcases / display shelves / TV shelves,
    // not generic trolleys or cabinets whose role label happens to say "rak".
    if (normalizeText(term) === "rak") {
      if (termMatches(directHaystack, term)) {
        best = 2;
        break;
      }
      if (termMatches(shelfHaystack, term)) {
        best = Math.max(best, 1);
      }
      continue;
    }
    if (termMatches(directHaystack, term)) {
      best = 2;
      break;
    }
    if (termMatches(extendedHaystack, term)) {
      best = Math.max(best, 1);
    }
  }
  return best;
}

export function productMatchesProductTypes(
  product: Pick<Product, "sku" | "name" | "category" | "room_types">,
  productTypes: unknown,
  roomType?: RoomType | string | null,
): boolean {
  return getProductTypePriority(product, productTypes, roomType) > 0;
}

/** Stage-1 hard-filter: keeps only products matching the selected types. */
export function filterProductsByProductTypes<T extends Pick<Product, "sku" | "name" | "category" | "room_types">>(
  products: T[],
  productTypes: unknown,
  roomType?: RoomType | string | null,
): T[] {
  const requested = normalizeProductTypes(productTypes);
  if (requested.length === 0) return products;
  return products.filter((product) => productMatchesProductTypes(product, requested, roomType));
}
