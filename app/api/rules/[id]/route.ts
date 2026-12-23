import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { validateRulePayload } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Sesi Catalog Admin diperlukan untuk mengubah aturan clearance." }, { status: 401 });
  }
  const { id } = await context.params;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = validateRulePayload(body);
  if (!parsed.ok || !parsed.value) {
    return NextResponse.json({ error: "Periksa kembali aturan clearance.", errors: parsed.errors }, { status: 422 });
  }

  try {
    const store = await getStore();
    const rule = await store.updateRule(id, { ...parsed.value, updated_at: new Date().toISOString() });
    if (!rule) return NextResponse.json({ error: "Aturan clearance tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ rule });
  } catch (error) {
    console.error("[api/rules PATCH]", error);
    return NextResponse.json({ error: "Gagal menyimpan aturan clearance." }, { status: 500 });
  }
}
