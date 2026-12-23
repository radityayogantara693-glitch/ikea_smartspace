import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * Prototype registration: validates the form, creates a signed customer
 * session cookie, and stores the display name in that cookie. No real account
 * database or personal data is persisted.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const errors: Record<string, string> = {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (name.length < 2 || name.length > 60) errors.name = "Nama 2–60 karakter.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "Masukkan alamat email yang valid (boleh dummy).";
  if (password.length < 6) errors.password = "Kata sandi minimal 6 karakter.";

  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ error: "Periksa kembali data pendaftaran.", errors }, { status: 422 });
  }

  await setSessionCookie("customer", { name: name.slice(0, 60), email: email.slice(0, 120) });
  return NextResponse.json({ ok: true, role: "customer", name: name.slice(0, 60), email }, { status: 201 });
}
