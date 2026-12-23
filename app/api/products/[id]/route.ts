import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { validateProductPayload } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Sesi Catalog Admin diperlukan untuk mengubah produk." }, { status: 401 });
  }
  const { id } = await context.params;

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
    const existing = await store.getProductById(id);
    if (!existing) {
      return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
    }
    const skuOwner = await store.getProductBySku(parsed.value.sku);
    if (skuOwner && skuOwner.id !== id) {
      return NextResponse.json(
        { error: `SKU ${parsed.value.sku} sudah dipakai oleh ${skuOwner.name}.`, errors: { sku: "SKU harus unik." } },
        { status: 409 },
      );
    }
    const product = await store.updateProduct(id, {
      ...parsed.value,
      updated_at: new Date().toISOString(),
    });
    return NextResponse.json({ product });
  } catch (error) {
    console.error("[api/products PATCH]", error);
    return NextResponse.json({ error: "Gagal memperbarui produk." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Sesi Catalog Admin diperlukan untuk menghapus produk." }, { status: 401 });
  }
  const { id } = await context.params;
  try {
    const store = await getStore();
    const existing = await store.getProductById(id);
    if (!existing) {
      return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
    }
    await store.deleteProduct(id);
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("[api/products DELETE]", error);
    return NextResponse.json({ error: "Gagal menghapus produk." }, { status: 500 });
  }
}
