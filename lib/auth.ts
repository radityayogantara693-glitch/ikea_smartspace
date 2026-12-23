import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { Role, SessionPayload } from "./types";

export const SESSION_COOKIE = "roomfit_session";
const CUSTOMER_TTL_SECONDS = 60 * 60 * 24 * 7;
const ADMIN_TTL_SECONDS = 60 * 60 * 12;

function secret(): string {
  return process.env.AUTH_SECRET || "roomfit-dev-secret-change-me-in-production-2026";
}

function sign(value: string): string {
  return crypto.createHmac("sha256", secret()).update(value).digest("base64url");
}

export interface SessionProfile {
  name?: string;
  email?: string;
}

export function createSessionToken(role: Role, profile: SessionProfile = {}): string {
  const exp = Math.floor(Date.now() / 1000) + (role === "admin" ? ADMIN_TTL_SECONDS : CUSTOMER_TTL_SECONDS);
  const payload: SessionPayload = {
    role,
    exp,
    name: profile.name?.trim().slice(0, 60) || (role === "admin" ? "Catalog Admin" : "Pelanggan Demo"),
    email: profile.email?.trim().slice(0, 120) || undefined,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = sign(encoded);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (payload.role !== "customer" && payload.role !== "admin") return null;
    if (typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

export async function setSessionCookie(role: Role, profile: SessionProfile = {}): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(role, profile), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: role === "admin" ? ADMIN_TTL_SECONDS : CUSTOMER_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function verifyAdminPin(input: unknown): boolean {
  const expected = process.env.ADMIN_DEMO_PIN || process.env.NEXT_PUBLIC_ADMIN_PIN || "1234";
  if (typeof input !== "string") return false;
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    // Still compare equal-length buffers to avoid leaking length through timing.
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(expected));
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export async function isAdminSession(): Promise<boolean> {
  const session = await getSession();
  return session?.role === "admin";
}

export function serverAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
}
