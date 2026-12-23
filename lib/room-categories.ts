import type { Product, RecommendationItem, RoomType } from "./types";
import { ROOM_TYPES } from "./types";

/**
 * Strict room-to-category policy (Stage 1: Room Match).
 *
 * A product may only enter the recommendation, AI-ranking, or layout pipeline
 * when BOTH its catalog category AND its room-role tags are allowed for the
 * user's selected room type. Products from other rooms are never substituted.
 */
export type RoomRole =
  | "bed"
  | "wardrobe"
  | "side_table"
  | "clothing_storage"
  | "sofa"
  | "coffee_table"
  | "tv_shelf"
  | "display_shelf"
  | "lounge_chair"
  | "desk"
  | "office_chair"
  | "office_shelf"
  | "dining_table"
  | "dining_chair"
  | "kitchen_storage";

export const ROOM_RULE_VERSION = "room-allowlist-v1";

/**
 * Canonical allowlist per room type.
 * - Kamar Tidur: bed, wardrobe, side table/nightstand, clothing storage
 * - Ruang Tamu: sofa, coffee/guest table, display/TV shelf, lounge chair
 * - Ruang Kerja: desk, ergonomic/work chair, archive/storage shelf
 * - Dapur / Ruang Makan: dining table, dining chair, kitchen cabinet/storage
 */
export const ROOM_CATEGORY_MAP: Record<RoomType, readonly RoomRole[]> = {
  "Kamar Tidur": ["bed", "wardrobe", "side_table", "clothing_storage"],
  "Ruang Tamu": ["sofa", "coffee_table", "tv_shelf", "display_shelf", "lounge_chair"],
  "Ruang Kerja": ["desk", "office_chair", "office_shelf"],
  Dapur: ["dining_table", "dining_chair", "kitchen_storage"],
};

/** Catalog category labels that may appear for each room type. */
export const ROOM_CATEGORY_ALLOWLIST: Record<RoomType, readonly string[]> = {
  "Kamar Tidur": ["Tempat Tidur", "Lemari", "Meja Kopi", "Penyimpanan"],
  "Ruang Tamu": ["Sofa", "Kursi", "Meja Kopi", "Rak Buku", "TV Bench", "Penyimpanan"],
  "Ruang Kerja": ["Meja Kerja", "Kursi", "Rak Buku", "Penyimpanan"],
  Dapur: ["Meja Makan", "Kursi", "Penyimpanan"],
};

export const ROOM_ROLE_LABELS: Record<RoomRole, string> = {
  bed: "tempat tidur",
  wardrobe: "lemari pakaian",
  side_table: "meja nakas / side table",
  clothing_storage: "penyimpanan pakaian",
  sofa: "sofa",
  coffee_table: "meja tamu / kopi",
  tv_shelf: "rak TV",
  display_shelf: "rak pajangan / buku",
  lounge_chair: "kursi santai",
  desk: "meja kerja",
  office_chair: "kursi kerja ergonomis",
  office_shelf: "rak arsip / penyimpanan kerja",
  dining_table: "meja makan",
  dining_chair: "kursi makan",
  kitchen_storage: "kabinet / rak penyimpanan dapur",
};

/**
 * Explicit role tags for the seeded catalog. Room-role tags are deliberately
 * narrower than the broad catalog category so e.g. a wing chair is not treated
 * as a dining chair and a kitchen trolley is not treated as office storage.
 */
export const SKU_ROOM_ROLES: Record<string, readonly RoomRole[]> = {
  "STRANDMON-01": ["lounge_chair"],
  "KIVIK-03": ["sofa"],
  "UPPLAND-02": ["sofa"],
  "FRIHETEN-03": ["sofa"],
  "POANG-01": ["lounge_chair"],
  "LACK-01": ["coffee_table", "side_table"],
  "STOCKHOLM-01": ["coffee_table"],
  "BILLY-01": ["display_shelf", "office_shelf"],
  "KALLAX-02": ["display_shelf", "office_shelf"],
  "MICKE-01": ["desk"],
  "LAGKAPTEN-ALEX-01": ["desk"],
  "MARKUS-01": ["office_chair"],
  "MALM-01": ["bed"],
  "HEMNES-01": ["bed"],
  "KLEPPSTAD-01": ["wardrobe", "clothing_storage"],
  "PAX-GRIMO-01": ["wardrobe", "clothing_storage"],
  "SANDSBERG-01": ["dining_table"],
  "NORDVIKEN-01": ["dining_table"],
  "LISABO-01": ["dining_table"],
  "BESTA-01": ["tv_shelf"],
  "HEMNES-02": ["tv_shelf"],
  "EKET-01": ["clothing_storage", "office_shelf", "kitchen_storage"],
  "RASKOG-01": ["office_shelf", "kitchen_storage"],
  "FORHOJA-01": ["kitchen_storage"],
  "HYLTARP-01": ["sofa"],
  "DYVLINGE-01": ["lounge_chair"],
  "LACK-02": ["side_table", "coffee_table"],
  "BRIMNES-01": ["wardrobe", "clothing_storage"],
  "LISABO-CHAIR-01": ["dining_chair"],
};

const ROOM_TYPE_ALIASES: Record<string, RoomType> = {
  "kamar tidur": "Kamar Tidur",
  bedroom: "Kamar Tidur",
  "ruang tamu": "Ruang Tamu",
  "living room": "Ruang Tamu",
  lounge: "Ruang Tamu",
  "ruang kerja": "Ruang Kerja",
  "home office": "Ruang Kerja",
  workspace: "Ruang Kerja",
  "study room": "Ruang Kerja",
  dapur: "Dapur",
  "ruang makan": "Dapur",
  "dapur / ruang makan": "Dapur",
  "dining room": "Dapur",
  kitchen: "Dapur",
  "kitchen / dining room": "Dapur",
};

/** Normalizes exact room types and common aliases (e.g. "Ruang Makan" → "Dapur"). */
export function normalizeRoomType(value: unknown): RoomType | null {
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase().replace(/\s+/g, " ");
  if (!key) return null;
  return ROOM_TYPE_ALIASES[key] ?? null;
}

function uniqueRoles(roles: readonly RoomRole[]): RoomRole[] {
  return Array.from(new Set(roles));
}

/**
 * Resolves room-role tags for a catalog product. Seeded SKUs use the explicit
 * map above; products created later through Catalog Admin fall back to strict
 * category + room_types heuristics so cross-room categories stay excluded.
 */
export function getProductRoomRoles(product: Pick<Product, "sku" | "name" | "category" | "room_types">): RoomRole[] {
  const explicit = SKU_ROOM_ROLES[product.sku.trim().toUpperCase()];
  if (explicit) return uniqueRoles(explicit);

  const category = product.category.trim();
  const rooms = Array.isArray(product.room_types) ? product.room_types : [];
  const name = product.name.toLowerCase();

  switch (category) {
    case "Tempat Tidur":
      return ["bed"];
    case "Lemari":
      return ["wardrobe", "clothing_storage"];
    case "Sofa":
      return ["sofa"];
    case "TV Bench":
      return ["tv_shelf"];
    case "Meja Kerja":
      return ["desk"];
    case "Meja Makan":
      return ["dining_table"];
    case "Rak Buku":
      return ["display_shelf", "office_shelf"];
    case "Meja Kopi":
      return rooms.includes("Kamar Tidur") ? ["coffee_table", "side_table"] : ["coffee_table"];
    case "Kursi": {
      if (/kerja|office|ergonom|mesh|staff|desk/.test(name)) return ["office_chair"];
      if (/makan|dining/.test(name)) return ["dining_chair"];
      if (rooms.includes("Ruang Kerja") && !rooms.includes("Ruang Tamu")) return ["office_chair"];
      if (rooms.includes("Dapur") && !rooms.includes("Ruang Tamu")) return ["dining_chair"];
      return ["lounge_chair"];
    }
    case "Penyimpanan": {
      const roles: RoomRole[] = [];
      if (rooms.includes("Kamar Tidur")) roles.push("clothing_storage");
      if (rooms.includes("Ruang Kerja")) roles.push("office_shelf");
      if (rooms.includes("Dapur")) roles.push("kitchen_storage");
      if (rooms.includes("Ruang Tamu") && /rak|shelf|display|pajangan/.test(name)) roles.push("display_shelf");
      return uniqueRoles(roles);
    }
    default:
      return [];
  }
}

export interface RoomPolicy {
  roomType: RoomType;
  allowedRoles: readonly RoomRole[];
  allowedCategories: readonly string[];
  allowedRoleLabels: string[];
  version: typeof ROOM_RULE_VERSION;
}

export function getRoomPolicy(roomType: unknown): RoomPolicy | null {
  const normalized = normalizeRoomType(roomType);
  if (!normalized) return null;
  const allowedRoles = ROOM_CATEGORY_MAP[normalized];
  return {
    roomType: normalized,
    allowedRoles,
    allowedCategories: ROOM_CATEGORY_ALLOWLIST[normalized],
    allowedRoleLabels: allowedRoles.map((role) => ROOM_ROLE_LABELS[role]),
    version: ROOM_RULE_VERSION,
  };
}

export interface RoomMatchResult {
  allowed: boolean;
  roomType: RoomType | null;
  roles: RoomRole[];
  matchedRoles: RoomRole[];
  reason?: string;
}

/** Hard Stage-1 filter: category allowlist AND at least one allowed role tag. */
export function explainRoomMatch(
  product: Pick<Product, "sku" | "name" | "category" | "room_types">,
  roomType: unknown,
): RoomMatchResult {
  const normalized = normalizeRoomType(roomType);
  const roles = getProductRoomRoles(product);
  if (!normalized) {
    return { allowed: false, roomType: null, roles, matchedRoles: [], reason: "Jenis ruangan tidak dikenal." };
  }
  const policy = getRoomPolicy(normalized)!;
  const categoryAllowed = policy.allowedCategories.includes(product.category);
  const matchedRoles = roles.filter((role) => policy.allowedRoles.includes(role));
  if (!categoryAllowed) {
    return {
      allowed: false,
      roomType: normalized,
      roles,
      matchedRoles,
      reason: `Kategori ${product.category} tidak diizinkan untuk ${normalized}.`,
    };
  }
  if (matchedRoles.length === 0) {
    return {
      allowed: false,
      roomType: normalized,
      roles,
      matchedRoles,
      reason: `${product.name} bukan furnitur yang relevan untuk ${normalized}.`,
    };
  }
  return { allowed: true, roomType: normalized, roles, matchedRoles };
}

export function isProductAllowedForRoom(
  product: Pick<Product, "sku" | "name" | "category" | "room_types">,
  roomType: unknown,
): boolean {
  return explainRoomMatch(product, roomType).allowed;
}

export function filterProductsForRoom<T extends Pick<Product, "sku" | "name" | "category" | "room_types">>(
  products: T[],
  roomType: unknown,
): T[] {
  const policy = getRoomPolicy(roomType);
  if (!policy) return [];
  return products.filter((product) => isProductAllowedForRoom(product, policy.roomType));
}

/**
 * Single source of truth for whether a recommendation may be presented as a
 * match (fit + clearance + budget + room). Old stored items without the new
 * flags fall back to geometric fit_status for backwards compatibility.
 */
export function isRecommendationEligible(
  item: Pick<RecommendationItem, "fit_status" | "room_allowed" | "within_budget" | "eligible">,
): boolean {
  if (item.room_allowed === false) return false;
  if (item.within_budget === false) return false;
  if (typeof item.eligible === "boolean") return item.eligible;
  return item.fit_status;
}

export function isKnownRoomType(value: unknown): value is RoomType {
  return typeof value === "string" && (ROOM_TYPES as readonly string[]).includes(value);
}
