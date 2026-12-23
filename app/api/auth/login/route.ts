import { NextResponse } from "next/server";
import { setSessionCookie, verifyAdminPin } from "@/lib/auth";
import type { Role } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const role = body.role;
  if (role !== "customer" && role !== "admin") {
    return NextResponse.json({ error: "Peran tidak dikenal. Pilih Customer atau Admin." }, { status: 400 });
  }

  if (role === "admin" && !verifyAdminPin(body.pin)) {
    return NextResponse.json({ error: "PIN admin salah. Gunakan PIN demo bawaan 1234." }, { status: 401 });
  }

  const rawName = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
  const rawEmail = typeof body.email === "string" ? body.email.trim().slice(0, 120) : "";

  if (role === "admin") {
    await setSessionCookie("admin", { name: "Catalog Admin", email: rawEmail || "admin@smartspace.demo" });
    return NextResponse.json({ ok: true, role, name: "Catalog Admin", email: rawEmail || "admin@smartspace.demo" });
  }

  const name = rawName.length >= 2 ? rawName : "Pelanggan Demo";
  await setSessionCookie("customer" as Role, { name, email: rawEmail || undefined });
  return NextResponse.json({ ok: true, role: "customer", name, email: rawEmail || null });
}
