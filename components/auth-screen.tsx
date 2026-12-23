"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { IkeaLogo } from "@/components/ikea-logo";
import { ProductImage } from "@/components/product-image";
import { INTERIOR_IMAGES } from "@/lib/product-images";
import type { SmartSession } from "@/components/site-header";

const DEMO_ADMIN_PIN = process.env.NEXT_PUBLIC_ADMIN_PIN || "1234";

type AuthMode = "login" | "register";

function safeNext(): string {
  if (typeof window === "undefined") return "";
  const raw = new URLSearchParams(window.location.search).get("next") || "";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "";
  return raw.slice(0, 200);
}

function nameFromEmail(email: string): string {
  const local = email.split("@")[0]?.replace(/[._-]+/g, " ").trim() || "";
  if (!local) return "Pelanggan Demo";
  return local
    .split(/\s+/)
    .slice(0, 3)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
    .slice(0, 60);
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.6-.2-2.3H12v4.3h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-.9 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.9-2.1-6.8-5H1.1v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.2 14.3a7 7 0 0 1 0-4.6V6.6H1.1a12 12 0 0 0 0 10.8l4.1-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.6 11.6 0 0 0 12 0 12 12 0 0 0 1.1 6.6l4.1 3.1C6.1 6.9 8.8 4.8 12 4.8Z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M16.6 12.7c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.8-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.4-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.2 3.2-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.8-1.1-2.8-4Zm-2.6-7.4c.7-.9 1.2-2.1 1.1-3.3-1.1 0-2.4.7-3.1 1.6-.7.8-1.3 2-1.1 3.2 1.2.1 2.4-.6 3.1-1.5Z" />
    </svg>
  );
}

export function AuthScreen({ mode, session }: { mode: AuthMode; session: SmartSession | null }) {
  const router = useRouter();
  const isLogin = mode === "login";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"form" | "customer" | "admin" | null>(null);
  const [nextTarget, setNextTarget] = useState("");

  useEffect(() => {
    setNextTarget(safeNext());
  }, []);

  function authHref(path: "/login" | "/register"): string {
    return nextTarget ? `${path}?next=${encodeURIComponent(nextTarget)}` : path;
  }

  function finish(destination: string) {
    router.push(destination);
  }

  function resolveDestination(fallback: string): string {
    const next = safeNext();
    return next || fallback;
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    setFormError("");
    setNotice("");
    const nextErrors: Record<string, string> = {};

    if (!isLogin && (name.trim().length < 2 || name.trim().length > 60)) {
      nextErrors.name = "Nama 2–60 karakter.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      nextErrors.email = "Masukkan email yang valid (boleh email dummy).";
    }
    if (isLogin && password.length < 6) {
      nextErrors.password = "Kata sandi minimal 6 karakter.";
    }
    if (!isLogin && phone.trim() && !/^[0-9+\-\s()]{8,18}$/.test(phone.trim())) {
      nextErrors.phone = "Nomor telepon 8–18 digit.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy("form");
    try {
      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
      const payload = isLogin
        ? {
            role: "customer",
            name: nameFromEmail(email.trim()),
            email: email.trim(),
            password,
          }
        : {
            name: name.trim(),
            email: email.trim(),
            // Register screen follows the reference (name, email, phone, city);
            // the demo backend still receives a non-empty password placeholder.
            password: "smartspace-demo",
          };
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; errors?: Record<string, string> };
      if (!response.ok) {
        setErrors(data.errors || {});
        setFormError(data.error || "Gagal memproses permintaan. Coba lagi.");
        return;
      }
      finish(resolveDestination(isLogin ? "/" : "/recommend"));
    } catch {
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function quickDemo(role: "customer" | "admin") {
    setFormError("");
    setNotice("");
    setBusy(role);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          role === "admin"
            ? { role: "admin", pin: DEMO_ADMIN_PIN }
            : { role: "customer", name: "Sari Demo", email: "sari.demo@smartspace.local" },
        ),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setFormError(data.error || "Gagal masuk dengan akun demo.");
        return;
      }
      finish(role === "admin" ? "/admin" : resolveDestination("/recommend"));
    } catch {
      setFormError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  function socialNotice(provider: string) {
    setNotice(`Masuk dengan ${provider} hanya pemanis prototipe. Gunakan formulir atau tombol masuk cepat demo.`);
  }

  return (
    <main id="main" tabIndex={-1} className={`ss-auth-page ss-auth-page-${mode}`}>
      <section className="ss-auth-visual" aria-label={isLogin ? "Foto interior ruang keluarga IKEA" : "IKEA SmartSpace"}>
        {isLogin ? (
          <div className="ss-auth-photo" style={{ backgroundImage: `url(${INTERIOR_IMAGES.livingRoom})` }}>
            <div className="ss-auth-photo-inner">
              <IkeaLogo size="lg" variant="light" />
              <h1 id="auth-visual-title">IKEA SmartSpace</h1>
              <p>Design your space, smarter.</p>
            </div>
            <span className="ss-auth-photo-cap">Inspirasi ruang keluarga dengan KIVIK · Foto: IKEA</span>
          </div>
        ) : (
          <div className="ss-auth-blue">
            <div className="ss-auth-blue-top">
              <IkeaLogo size="lg" variant="light" />
              <span className="ss-auth-blue-brand">IKEA SmartSpace</span>
            </div>
            <div className="ss-auth-blue-copy">
              <h1 id="auth-visual-title">A better home for a better everyday</h1>
              <p>Temukan furnitur yang pas untuk ruanganmu, dengan bantuan AI.</p>
            </div>
            <div className="ss-auth-blue-photo">
              <ProductImage
                src={INTERIOR_IMAGES.livingRoomDetail}
                alt="Sudut ruang keluarga IKEA dengan sofa, lampu lantai, dan tanaman hijau"
                priority
              />
            </div>
          </div>
        )}
      </section>

      <section className="ss-auth-panel" aria-labelledby="auth-title">
        <div className="ss-auth-card">
          <div className="ss-auth-topline">
            <Link href="/" className="ss-auth-back">
              <ArrowLeft size={16} aria-hidden="true" /> <span>Kembali ke beranda</span>
            </Link>
            <span className="ss-auth-demo-tag">Prototipe demo</span>
          </div>

          {session ? (
            <div className="alert alert-info">
              <Info size={17} aria-hidden="true" />
              <span>
                Anda sudah masuk sebagai{" "}
                <strong>{session.name || (session.role === "admin" ? "Catalog Admin" : "Customer")}</strong>. Pilih peran
                di bawah untuk berganti sesi, atau{" "}
                <Link href={session.role === "admin" ? "/admin" : "/"} className="link">
                  lanjutkan
                </Link>
                .
              </span>
            </div>
          ) : null}

          {isLogin ? (
            <>
              <div className="ss-auth-tabs" role="tablist" aria-label="Masuk atau daftar">
                <Link href="/login" className="ss-auth-tab" role="tab" aria-selected={true} id="tab-login">
                  Login
                </Link>
                <Link href={authHref("/register")} className="ss-auth-tab" role="tab" aria-selected={false} id="tab-register">
                  Register
                </Link>
              </div>
              <div className="ss-auth-heading stack-xs">
                <h2 id="auth-title">Welcome back!</h2>
                <p>Masuk untuk menyimpan favorit dan melanjutkan rencana ruangan Anda.</p>
              </div>
            </>
          ) : (
            <div className="ss-auth-heading ss-auth-heading-register stack-xs">
              <h2 id="auth-title">Create Account</h2>
              <p>Join IKEA SmartSpace today! Daftar gratis untuk menyimpan favorit dan riwayat rekomendasi.</p>
            </div>
          )}

          <div aria-live="polite" className="stack-xs">
            {notice ? (
              <div className="alert alert-info" role="status">
                <Info size={17} aria-hidden="true" />
                <span>{notice}</span>
              </div>
            ) : null}
            {formError ? (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{formError}</span>
              </div>
            ) : null}
          </div>

          <form className="ss-auth-form stack-m" onSubmit={submitForm} noValidate>
            {!isLogin ? (
              <div className="field">
                <label htmlFor="auth-name">Full Name</label>
                <div className="input-group">
                  <span className="input-prefix" aria-hidden="true">
                    <UserRound size={16} />
                  </span>
                  <input
                    id="auth-name"
                    className="input has-prefix"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      setErrors((current) => ({ ...current, name: "" }));
                    }}
                    placeholder="Nama lengkap (boleh dummy)"
                    autoComplete="name"
                    maxLength={60}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? "auth-name-error" : undefined}
                  />
                </div>
                {errors.name ? (
                  <p id="auth-name-error" className="field-error">
                    <AlertCircle size={14} aria-hidden="true" /> {errors.name}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="field">
              <label htmlFor="auth-email">Email Address</label>
              <div className="input-group">
                <span className="input-prefix" aria-hidden="true">
                  <Mail size={16} />
                </span>
                <input
                  id="auth-email"
                  className="input has-prefix"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setErrors((current) => ({ ...current, email: "" }));
                  }}
                  placeholder="nama@contoh.com"
                  autoComplete="email"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "auth-email-error" : undefined}
                />
              </div>
              {errors.email ? (
                <p id="auth-email-error" className="field-error">
                  <AlertCircle size={14} aria-hidden="true" /> {errors.email}
                </p>
              ) : null}
            </div>

            {!isLogin ? (
              <>
                <div className="field">
                  <label htmlFor="auth-phone">Phone Number</label>
                  <div className="input-group">
                    <span className="input-prefix" aria-hidden="true">
                      <Phone size={16} />
                    </span>
                    <input
                      id="auth-phone"
                      className="input has-prefix"
                      type="tel"
                      value={phone}
                      onChange={(event) => {
                        setPhone(event.target.value);
                        setErrors((current) => ({ ...current, phone: "" }));
                      }}
                      placeholder="08xx-xxxx-xxxx (opsional)"
                      autoComplete="tel"
                      maxLength={18}
                      aria-invalid={Boolean(errors.phone)}
                      aria-describedby={errors.phone ? "auth-phone-error" : undefined}
                    />
                  </div>
                  {errors.phone ? (
                    <p id="auth-phone-error" className="field-error">
                      <AlertCircle size={14} aria-hidden="true" /> {errors.phone}
                    </p>
                  ) : null}
                </div>
                <div className="field">
                  <label htmlFor="auth-city">City</label>
                  <div className="input-group">
                    <span className="input-prefix" aria-hidden="true">
                      <MapPin size={16} />
                    </span>
                    <input
                      id="auth-city"
                      className="input has-prefix"
                      value={city}
                      onChange={(event) => setCity(event.target.value)}
                      placeholder="Contoh: Jakarta Selatan (opsional)"
                      autoComplete="address-level2"
                      maxLength={60}
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="auth-password">Password</label>
                  <div className="ss-password-wrap">
                    <span className="input-prefix" aria-hidden="true">
                      <LockKeyhole size={16} />
                    </span>
                    <input
                      id="auth-password"
                      className="input has-prefix"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setErrors((current) => ({ ...current, password: "" }));
                      }}
                      placeholder="Minimal 6 karakter"
                      autoComplete="current-password"
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={errors.password ? "auth-password-error" : undefined}
                    />
                    <button
                      type="button"
                      className="ss-password-toggle"
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((value) => !value)}
                    >
                      {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    </button>
                  </div>
                  {errors.password ? (
                    <p id="auth-password-error" className="field-error">
                      <AlertCircle size={14} aria-hidden="true" /> {errors.password}
                    </p>
                  ) : null}
                </div>

                <div className="ss-auth-row">
                  <label className="checkbox-row text-sm text-[var(--ink-2)]">
                    <input type="checkbox" defaultChecked />
                    <span>Remember me</span>
                  </label>
                  <button
                    type="button"
                    className="ss-auth-link"
                    onClick={() => setNotice("Fitur lupa kata sandi belum tersedia di prototipe. Gunakan masuk cepat demo.")}
                  >
                    Forgot password?
                  </button>
                </div>
              </>
            )}

            <button type="submit" className="btn btn-primary btn-lg btn-block ss-auth-submit" disabled={busy !== null}>
              {busy === "form" ? (
                <LoaderCircle size={19} className="animate-spin" aria-hidden="true" />
              ) : isLogin ? (
                <LockKeyhole size={18} aria-hidden="true" />
              ) : (
                <UserRound size={18} aria-hidden="true" />
              )}
              {busy === "form" ? "Memproses…" : isLogin ? "Login" : "Register"}
            </button>
          </form>

          {isLogin ? (
            <>
              <div className="ss-divider-label">
                <span>or continue with</span>
              </div>
              <div className="ss-social-row">
                <button type="button" className="ss-social-btn" onClick={() => socialNotice("Google")}>
                  <GoogleIcon /> Google
                </button>
                <button type="button" className="ss-social-btn" onClick={() => socialNotice("Apple")}>
                  <AppleIcon /> Apple
                </button>
              </div>
            </>
          ) : null}

          <div className="ss-demo-box">
            <p className="ss-demo-title">Masuk cepat demo · tanpa kata sandi</p>
            <div className="ss-auth-demo-grid">
              <button
                type="button"
                className="ss-demo-btn"
                onClick={() => void quickDemo("customer")}
                disabled={busy !== null}
              >
                <span className="ss-demo-icon ss-demo-icon-blue" aria-hidden="true">
                  {busy === "customer" ? <LoaderCircle size={18} className="animate-spin" /> : <UserRound size={18} />}
                </span>
                <span>
                  <strong>Demo Customer</strong>
                  <small>Langsung ke rekomendasi</small>
                </span>
                <ArrowRight size={16} className="ml-auto flex-none" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="ss-demo-btn"
                onClick={() => void quickDemo("admin")}
                disabled={busy !== null}
              >
                <span className="ss-demo-icon ss-demo-icon-yellow" aria-hidden="true">
                  {busy === "admin" ? <LoaderCircle size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
                </span>
                <span>
                  <strong>Demo Admin</strong>
                  <small>Langsung ke Panel Admin</small>
                </span>
                <ArrowRight size={16} className="ml-auto flex-none" aria-hidden="true" />
              </button>
            </div>
            <p className="field-hint">
              Admin juga bisa masuk lewat PIN di halaman{" "}
              <Link href="/admin" className="link">
                /admin
              </Link>
              . Gunakan email dummy — tidak ada data pribadi asli yang disimpan.
            </p>
          </div>

          <p className="ss-auth-switch">
            {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
            <Link href={authHref(isLogin ? "/register" : "/login")} className="link">
              {isLogin ? "Register here" : "Login here"}
            </Link>
          </p>

          <p className="ss-auth-legal">
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>Prototipe fokus pada rekomendasi ruangan. Sesi disimpan di cookie browser Anda.</span>
          </p>
        </div>
      </section>
    </main>
  );
}
