"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  FileSpreadsheet,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  TrendingUp,
  UserRound,
  X,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { AdminAnalytics } from "@/components/admin/admin-analytics";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { AdminProducts } from "@/components/admin/admin-products";
import { AdminSettings } from "@/components/admin/admin-settings";
import type { AdminOverview, AdminSection } from "@/components/admin/types";

const DEMO_ADMIN_PIN = process.env.NEXT_PUBLIC_ADMIN_PIN || "1234";

const NAV: Array<{ key: AdminSection; label: string; title: string; sub: string; icon: typeof LayoutDashboard }> = [
  {
    key: "dashboard",
    label: "Dashboard",
    title: "Dashboard Admin",
    sub: "Ringkasan aktivitas SmartSpace",
    icon: LayoutDashboard,
  },
  {
    key: "products",
    label: "Products",
    title: "Kelola Produk",
    sub: "Tambah, edit, atau hapus produk IKEA",
    icon: Package,
  },
  {
    key: "analytics",
    label: "Analytics",
    title: "Analytics",
    sub: "Tren dan performa rekomendasi",
    icon: TrendingUp,
  },
  {
    key: "settings",
    label: "Settings",
    title: "Pengaturan",
    sub: "Aturan clearance dan status sistem",
    icon: Settings,
  },
];

type AuthState = "checking" | "locked" | "unlocked";

export function AdminApp() {
  const [auth, setAuth] = useState<AuthState>("checking");
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [sessionName, setSessionName] = useState("Catalog Admin");
  const [isCustomerSession, setIsCustomerSession] = useState(false);

  const [section, setSection] = useState<AdminSection>("dashboard");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const loadOverview = useCallback(async (): Promise<boolean> => {
    setOverviewLoading(true);
    setOverviewError("");
    try {
      const response = await fetch("/api/admin/overview", { cache: "no-store" });
      if (response.status === 401) {
        setAuth("locked");
        setOverview(null);
        return false;
      }
      const data = (await response.json().catch(() => ({}))) as Partial<AdminOverview> & { error?: string };
      if (!response.ok || !data.stats || !data.products || !data.requests || !data.rules || !data.meta) {
        setOverviewError(data.error || "Gagal memuat data admin.");
        return false;
      }
      setOverviewError("");
      setOverview(data as AdminOverview);
      return true;
    } catch {
      setOverviewError("Tidak dapat terhubung ke server.");
      return false;
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store" });
        const data = (await response.json().catch(() => ({}))) as {
          authenticated?: boolean;
          role?: string | null;
          name?: string | null;
        };
        if (!active) return;
        if (data.authenticated && data.role === "admin") {
          setSessionName(data.name || "Catalog Admin");
          setAuth("unlocked");
          void loadOverview();
        } else {
          setIsCustomerSession(Boolean(data.authenticated));
          setAuth("locked");
        }
      } catch {
        if (active) setAuth("locked");
      }
    })();
    return () => {
      active = false;
    };
  }, [loadOverview]);

  async function unlock(event: React.FormEvent) {
    event.preventDefault();
    setPinError("");
    if (!pin.trim()) {
      setPinError("Masukkan PIN terlebih dahulu.");
      return;
    }
    setUnlocking(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "admin", pin: pin.trim() }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; name?: string };
      if (!response.ok) {
        setPinError(data.error || "PIN admin salah.");
        return;
      }
      setPin("");
      setSessionName(data.name || "Catalog Admin");
      setIsCustomerSession(false);
      setAuth("unlocked");
      await loadOverview();
    } catch {
      setPinError("Tidak dapat terhubung ke server.");
    } finally {
      setUnlocking(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    window.location.assign("/login");
  }

  function selectSection(next: AdminSection) {
    setSection(next);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }

  if (auth === "checking") {
    return (
      <main id="main" tabIndex={-1} className="ss-admin-checking" role="status" aria-live="polite">
        <LoaderCircle size={26} className="animate-spin text-[var(--brand)]" aria-hidden="true" />
        <p>Memeriksa sesi admin…</p>
      </main>
    );
  }

  if (auth === "locked") {
    return (
      <main id="main" tabIndex={-1} className="ss-admin-lock">
        <section className="ss-admin-lock-visual" aria-labelledby="admin-lock-title">
          <div className="ss-admin-lock-visual-inner">
            <Brand light />
            <div className="stack-s">
              <span className="eyebrow eyebrow-light">IKEA SmartSpace</span>
              <h1 id="admin-lock-title" className="display display-lg">
                Panel Admin
              </h1>
              <p className="ss-lock-sub">Katalog, analitik, dan riwayat dalam satu tempat.</p>
            </div>
            <div className="ss-lock-pills">
              <span>KPI</span>
              <span>Produk</span>
              <span>Analitik</span>
              <span>Export Excel</span>
            </div>
          </div>
        </section>

        <section className="ss-admin-lock-panel" aria-label="Formulir PIN admin">
          <div className="ss-admin-lock-card stack-m">
            <Link href="/" className="ss-auth-back">
              <ArrowLeft size={16} aria-hidden="true" /> Beranda
            </Link>
            <span className="ss-lock-icon" aria-hidden="true">
              <LockKeyhole size={24} />
            </span>
            <div className="stack-xs">
              <h2 className="display display-md">Masuk dengan PIN</h2>
              <p className="ss-page-sub">Khusus Catalog Admin.</p>
            </div>

            {isCustomerSession ? (
              <div className="alert alert-info">
                <UserRound size={17} aria-hidden="true" />
                <span>Anda masuk sebagai Customer. Masukkan PIN untuk berganti ke admin.</span>
              </div>
            ) : null}

            <form className="stack-m" onSubmit={unlock} noValidate>
              <div className="field">
                <label htmlFor="admin-pin-input">PIN Admin</label>
                <div className="input-group">
                  <span className="input-prefix" aria-hidden="true">
                    <LockKeyhole size={16} />
                  </span>
                  <input
                    id="admin-pin-input"
                    className="input has-prefix mono"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={12}
                    placeholder="Masukkan PIN"
                    value={pin}
                    onChange={(event) => {
                      setPin(event.target.value);
                      setPinError("");
                    }}
                    aria-invalid={Boolean(pinError)}
                    aria-describedby={pinError ? "admin-pin-error" : "admin-pin-hint"}
                    disabled={unlocking}
                  />
                </div>
                {pinError ? (
                  <p id="admin-pin-error" className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" /> {pinError}
                  </p>
                ) : (
                  <span id="admin-pin-hint" className="field-hint">
                    PIN demo: <strong className="mono text-[var(--ink)]">{DEMO_ADMIN_PIN}</strong>
                  </span>
                )}
              </div>

              <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={unlocking}>
                {unlocking ? (
                  <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                ) : (
                  <LockKeyhole size={17} aria-hidden="true" />
                )}
                {unlocking ? "Memeriksa…" : "Buka Panel Admin"}
              </button>
            </form>

            <div className="ss-lock-links">
              <Link href="/login" className="ss-text-link">
                Halaman Masuk
              </Link>
              <Link href="/recommend" className="ss-text-link">
                Coba SmartSpace
              </Link>
            </div>
            <p className="meta">Data dummy prototipe.</p>
          </div>
        </section>
      </main>
    );
  }

  const activeNav = NAV.find((item) => item.key === section) ?? NAV[0];

  return (
    <main id="main" tabIndex={-1} className="ss-admin-shell">
      <aside className={`ss-admin-sidebar ${sidebarOpen ? "open" : ""}`} aria-label="Sidebar panel admin">
        <div className="ss-admin-sidebar-head">
          <Brand href="/admin" light />
          <span className="ss-admin-sidebar-label">Admin Panel</span>
          <button
            type="button"
            className="ss-admin-sidebar-close"
            aria-label="Tutup menu admin"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <nav className="ss-admin-nav" aria-label="Navigasi panel admin">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className="ss-admin-nav-btn"
                aria-current={active ? "page" : undefined}
                onClick={() => selectSection(item.key)}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="ss-admin-sidebar-foot">
          <div className="ss-admin-user">
            <span className="ss-account-avatar" aria-hidden="true">
              <ShieldCheck size={16} />
            </span>
            <span className="min-w-0">
              <strong>{sessionName}</strong>
              <small>Catalog Admin</small>
            </span>
          </div>
          <button type="button" className="ss-admin-logout" onClick={() => void logout()}>
            <LogOut size={16} aria-hidden="true" /> Logout
          </button>
        </div>
      </aside>

      {sidebarOpen ? (
        <button
          type="button"
          className="ss-admin-backdrop"
          aria-label="Tutup menu admin"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <div className="ss-admin-content">
        <header className="ss-admin-topbar">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              className="ss-admin-menu-btn"
              aria-label="Buka menu admin"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <div className="ss-admin-title-wrap">
              <h1 className="ss-admin-page-title">{activeNav.title}</h1>
              <p className="ss-admin-page-sub">{activeNav.sub}</p>
            </div>
          </div>
          <div className="ss-admin-top-actions">
            <a href="/api/admin/export" className="btn btn-primary btn-sm ss-export-btn" download>
              <FileSpreadsheet size={15} aria-hidden="true" /> Export Excel
            </a>
            <button
              type="button"
              className="icon-btn icon-btn-bordered"
              onClick={() => void loadOverview()}
              aria-label="Muat ulang data admin"
              title="Muat ulang"
              disabled={overviewLoading}
            >
              <RefreshCw size={16} className={overviewLoading ? "animate-spin" : ""} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="ss-admin-body">
          {overviewLoading && !overview ? (
            <div className="panel ss-loading-card" role="status" aria-live="polite">
              <span className="ss-loading-pulse" aria-hidden="true">
                <LoaderCircle size={24} className="animate-spin" />
              </span>
              <h2 className="display display-sm">Memuat data admin…</h2>
            </div>
          ) : overviewError && !overview ? (
            <div className="panel panel-pad stack-m">
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{overviewError}</span>
              </div>
              <button type="button" className="btn btn-primary self-start" onClick={() => void loadOverview()}>
                <RefreshCw size={16} aria-hidden="true" /> Coba lagi
              </button>
            </div>
          ) : overview ? (
            <>
              {overviewError ? (
                <div className="alert alert-warning mb-4" role="alert">
                  <AlertCircle size={17} aria-hidden="true" />
                  <span>{overviewError} Menampilkan data terakhir.</span>
                </div>
              ) : null}
              <div key={section} className="ss-admin-section-panel">
                {section === "dashboard" ? <AdminDashboard overview={overview} onNavigate={selectSection} /> : null}
                {section === "products" ? (
                  <AdminProducts
                    overview={overview}
                    onRefresh={async () => {
                      await loadOverview();
                    }}
                  />
                ) : null}
                {section === "analytics" ? <AdminAnalytics overview={overview} /> : null}
                {section === "settings" ? (
                  <AdminSettings
                    overview={overview}
                    onRefresh={async () => {
                      await loadOverview();
                    }}
                  />
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </main>
  );
}
