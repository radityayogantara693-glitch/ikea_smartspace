import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const store = await getStore();
    const rules = await store.listRules();
    return NextResponse.json({ rules });
  } catch (error) {
    console.error("[api/rules GET]", error);
    return NextResponse.json({ error: "Gagal memuat aturan clearance." }, { status: 500 });
  }
}
