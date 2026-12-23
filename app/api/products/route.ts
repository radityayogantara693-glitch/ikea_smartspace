import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { isAdminSession } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { validateProductPayload } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const store = await getStore();
    const products = await store.listProducts();
    return NextResponse.json({ products });
  } catch (error) {
    console.error("[api/products GET]", error);
    return NextResponse.json({ error: "Gagal memuat katalog produk." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Sesi Catalog Admin diperlukan untuk menambah produk." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = validateProductPayload(body);
  if (!parsed.ok || !parsed.value) {
    return NextResponse.json({ error: "Periksa kembali data produk.", errors: parsed.errors }, { status: 422 });
  }

  try {
    const store = await getStore();
    const existing = await store.getProductBySku(parsed.value.sku);
    if (existing) {
      return NextResponse.json(
        { error: `SKU ${parsed.value.sku} sudah dipakai oleh ${existing.name}.`, errors: { sku: "SKU harus unik." } },
        { status: 409 },
      );
    }
    const now = new Date().toISOString();
    const product = await store.createProduct({
      ...parsed.value,
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("[api/products POST]", error);
    return NextResponse.json({ error: "Gagal menyimpan produk baru." }, { status: 500 });
  }
}
