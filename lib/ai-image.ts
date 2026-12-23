import type { RoomProfile } from "./types";

/**
 * AI image-editing layer for the "uploaded room photo" visualization.
 *
 * It is intentionally separate from the text/recommendation AI config so the
 * image model can be swapped independently (e.g. a newer Gemini image model)
 * without changing the recommendation model.
 */
export interface ImageEditConfig {
  provider: "gemini";
  apiKey: string;
  model: string;
}

function runtimeEnv(name: string): string {
  const env = process.env as Record<string, string | undefined>;
  return (env[name] ?? "").trim();
}

export function getImageEditConfig(): ImageEditConfig | null {
  // GEMINI_IMAGE_API_KEY is optional; by default reuse GEMINI_API_KEY so users
  // only need one Google AI Studio key for text + image editing.
  const apiKey = runtimeEnv("GEMINI_IMAGE_API_KEY") || runtimeEnv("GEMINI_API_KEY");
  if (!apiKey) return null;
  return {
    provider: "gemini",
    apiKey,
    model: runtimeEnv("GEMINI_IMAGE_MODEL") || "gemini-2.5-flash-image",
  };
}

export function isImageEditConfigured(): boolean {
  return getImageEditConfig() !== null;
}

export interface RoomPhotoEditProduct {
  sku: string;
  name: string;
  category: string;
  style?: string;
  color?: string;
  width_cm: number;
  depth_cm: number;
  height_cm?: number;
}

export interface RoomPhotoEditResult {
  buffer: Buffer;
  mime: "image/jpeg" | "image/png" | "image/webp";
  model: string;
  note: string;
}

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType?: string; data?: string };
  inline_data?: { mime_type?: string; data?: string };
}

interface GeminiImageResponse {
  candidates?: Array<{
    content?: { parts?: GeminiPart[] };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
}

function normalizeGeneratedMime(value: string | undefined): RoomPhotoEditResult["mime"] {
  const mime = (value || "").toLowerCase().split(";")[0].trim();
  if (mime === "image/png" || mime === "image/webp" || mime === "image/jpeg") return mime;
  // Gemini image editing normally returns PNG. If a provider labels it as JPG
  // or omits the MIME, PNG is the safest default for raw image bytes.
  if (mime === "image/jpg") return "image/jpeg";
  return "image/png";
}

function buildEditingPrompt(args: {
  room: RoomProfile;
  products: RoomPhotoEditProduct[];
  photoMime: string;
}): string {
  const { room, products } = args;
  const productNames = products.map((item) => item.name).join(", ");
  const productDetails = products
    .map(
      (item) =>
        `- ${item.name} (${item.category}${item.style ? `, gaya ${item.style}` : ""}${
          item.color ? `, warna ${item.color}` : ""
        }; sekitar ${Math.round(item.width_cm)} × ${Math.round(item.depth_cm)} × ${Math.round(item.height_cm ?? 0)} cm L × D × T)`,
    )
    .join("\n");

  // Exact requested image-to-image instruction, followed by strict staging
  // guardrails so the model only adds the validated IKEA products.
  return [
    `Place these exact IKEA furniture items naturally onto the floor of this empty room: ${productNames}. Match the room perspective, camera angle, natural daylight from the windows, and cast realistic soft shadows on the floor. Keep the walls, ceiling, doors, and windows unchanged.`,
    "",
    "Additional requirements for this image edit:",
    "- Use the attached room photo as the base image; keep its original framing, aspect ratio, architectural lines, perspective, and window light direction.",
    `- Place only these validated IKEA products, at realistic human scale and styled for a ${room.room_type} with ${room.style} interior style:`,
    productDetails,
    "- Do not add any other furniture, decor, people, pets, logos, watermarks, captions, or text overlays.",
    "- The final result must look like a photorealistic interior staging photograph, with believable 3D perspective, contact points on the floor, soft cast shadows, and natural daylight matching the windows.",
  ].join("\n");
}

async function requestGeminiEdit(
  config: ImageEditConfig,
  prompt: string,
  photo: { buffer: Buffer; mime: string },
  responseModalities: string[] | null,
): Promise<Response> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;
  const generationConfig: Record<string, unknown> = {};
  if (responseModalities) generationConfig.responseModalities = responseModalities;

  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": config.apiKey },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            { inline_data: { mime_type: photo.mime, data: photo.buffer.toString("base64") } },
          ],
        },
      ],
      generationConfig,
    }),
    signal: AbortSignal.timeout(90_000),
    cache: "no-store",
  });
}

/**
 * Uses a Gemini image-editing model (Nano Banana family by default) to composite
 * only the already-eligible IKEA products into the user's uploaded room photo.
 * No product names are invented here: callers must pass the validated list.
 */
export async function editRoomPhotoWithAi(args: {
  photo: { buffer: Buffer; mime: string };
  room: RoomProfile;
  products: RoomPhotoEditProduct[];
}): Promise<RoomPhotoEditResult> {
  const config = getImageEditConfig();
  if (!config) {
    throw new Error(
      "AI image editing belum dikonfigurasi. Isi GEMINI_API_KEY (atau GEMINI_IMAGE_API_KEY) di .env.local.",
    );
  }
  if (args.products.length === 0) {
    throw new Error("Tidak ada produk eligible untuk ditambahkan ke foto ruangan.");
  }

  const prompt = buildEditingPrompt({
    room: args.room,
    products: args.products,
    photoMime: args.photo.mime,
  });

  // Gemini image models differ slightly on responseModalities; try the common
  // ["TEXT", "IMAGE"], then ["IMAGE"], then the model default before failing.
  const attempts: Array<string[] | null> = [["TEXT", "IMAGE"], ["IMAGE"], null];
  let lastError = "";
  let response: Response | null = null;
  for (const modalities of attempts) {
    response = await requestGeminiEdit(config, prompt, args.photo, modalities);
    if (response.ok) break;
    const detail = (await response.text().catch(() => "")).slice(0, 400);
    lastError = `Gemini image API error ${response.status}: ${detail}`;
    // Auth/quota/server errors will not be fixed by changing modalities.
    if (response.status !== 400) break;
  }
  if (!response || !response.ok) {
    throw new Error(lastError || "Gemini image API tidak merespons.");
  }

  const json = (await response.json().catch(() => null)) as GeminiImageResponse | null;
  if (!json) throw new Error("Respons model gambar bukan JSON yang valid.");

  const parts = json.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find((part) => {
    const data = part.inlineData?.data ?? part.inline_data?.data;
    return typeof data === "string" && data.length > 0;
  });
  if (!imagePart) {
    const text = parts
      .map((part) => part.text || "")
      .join(" ")
      .trim()
      .slice(0, 240);
    const blocked = json.promptFeedback?.blockReason || json.candidates?.[0]?.finishReason || "";
    throw new Error(
      `Model gambar tidak mengembalikan gambar.${blocked ? ` Alasan: ${blocked}.` : ""}${text ? ` ${text}` : ""}`,
    );
  }

  const rawMime = imagePart.inlineData?.mimeType ?? imagePart.inline_data?.mime_type;
  const base64 = imagePart.inlineData?.data ?? imagePart.inline_data?.data ?? "";
  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64, "base64");
  } catch {
    throw new Error("Gambar hasil AI tidak dapat didekode.");
  }
  if (buffer.length < 100) throw new Error("Gambar hasil AI kosong atau terlalu kecil.");

  const note = parts
    .map((part) => part.text || "")
    .join(" ")
    .trim()
    .slice(0, 240);

  return {
    buffer,
    mime: normalizeGeneratedMime(rawMime),
    model: config.model,
    note,
  };
}
