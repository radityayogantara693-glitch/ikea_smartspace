import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, role: null, name: null, email: null });
  }
  return NextResponse.json({
    authenticated: true,
    role: session.role,
    name: session.name || (session.role === "admin" ? "Catalog Admin" : "Pelanggan Demo"),
    email: session.email || null,
  });
}
