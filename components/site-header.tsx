"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Heart,
  LogIn,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { useWishlist } from "@/lib/wishlist";

export interface SmartSession {
  role: "customer" | "admin";
  name?: string;
  email?: string;
}

const NAV_LINKS = [
  { href: "/", label: "Home", match: (path: string) => path === "/" },
  { href: "/#inspiration", label: "Inspiration", match: () => false },
  { href: "/products", label: "Products", match: (path: string) => path.startsWith("/products") },
  { href: "/recommend", label: "SmartSpace", match: (path: string) => path.startsWith("/recommend") },
];

function initials(name: string | undefined): string {
  const parts = (name || "Akun").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

export function SiteHeader({ session }: { session: SmartSession | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const wishlist = useWishlist();
  // Visitors on the homepage are asked to sign in before leaving it.
  const requireAuth = pathname === "/" && !session;
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) setAccountOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [accountOpen]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    window.location.assign("/");
  }

  const displayName = session?.name || "Akun saya";
  const wishlistBadge = wishlist.ready && wishlist.count > 0 ? String(wishlist.count) : null;

  function gatedHref(href: string): string {
    if (!requireAuth || href === "/") return href;
    return `/login?next=${encodeURIComponent(href)}`;
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (!requireAuth) return;
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("q") || "").trim();
    const target = query ? `/products?q=${encodeURIComponent(query)}` : "/products";
    router.push(`/login?next=${encodeURIComponent(target)}`);
  }

  return (
    <header className="ss-header">
      <div className="ss-header-inner container">
        <Brand className="ss-brand-header" />

        <nav className="ss-nav-desktop" aria-label="Navigasi utama">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={gatedHref(link.href)}
              className="ss-nav-link"
              aria-current={link.match(pathname) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <form className="ss-header-search" action="/products" method="get" role="search" onSubmit={handleSearchSubmit}>
          <Search size={17} aria-hidden="true" />
          <label htmlFor="site-search" className="sr-only">
            Cari furnitur
          </label>
          <input id="site-search" type="search" name="q" placeholder="Search furniture..." autoComplete="off" />
        </form>

        <div className="ss-header-actions">
          <Link
            href={gatedHref("/wishlist")}
            className="ss-header-icon"
            aria-label={wishlist.count > 0 ? `Favorit, ${wishlist.count} produk tersimpan` : "Favorit"}
            title="Favorit"
          >
            <Heart size={21} aria-hidden="true" fill={pathname.startsWith("/wishlist") ? "currentColor" : "none"} />
            {wishlistBadge ? <span className="ss-count-badge">{wishlistBadge}</span> : null}
          </Link>

          {session ? (
            <div className="ss-account-wrap" ref={accountRef}>
              <button
                type="button"
                className="ss-header-icon ss-avatar-btn"
                aria-label={`Menu akun ${displayName}`}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                onClick={() => setAccountOpen((value) => !value)}
              >
                <span aria-hidden="true">{initials(session.name)}</span>
              </button>
              {accountOpen ? (
                <div className="ss-account-menu" role="menu" aria-label="Menu akun">
                  <div className="ss-account-head">
                    <span className="ss-account-avatar" aria-hidden="true">
                      {session.role === "admin" ? <ShieldCheck size={18} /> : initials(session.name)}
                    </span>
                    <span className="min-w-0">
                      <strong>{displayName}</strong>
                      <small>{session.role === "admin" ? "Catalog Admin" : "Customer"}</small>
                    </span>
                  </div>
                  <Link href="/wishlist" className="ss-account-item" role="menuitem" onClick={() => setAccountOpen(false)}>
                    <Heart size={16} aria-hidden="true" /> Favorit saya
                  </Link>
                  <Link href="/recommend" className="ss-account-item" role="menuitem" onClick={() => setAccountOpen(false)}>
                    <Sparkles size={16} aria-hidden="true" /> Mulai rekomendasi
                  </Link>
                  {session.role === "admin" ? (
                    <Link href="/admin" className="ss-account-item" role="menuitem" onClick={() => setAccountOpen(false)}>
                      <ShieldCheck size={16} aria-hidden="true" /> Panel Admin
                    </Link>
                  ) : null}
                  <button type="button" className="ss-account-item ss-account-logout" role="menuitem" onClick={() => void logout()}>
                    <LogOut size={16} aria-hidden="true" /> Keluar
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <Link href="/login" className="ss-header-icon ss-avatar-btn" aria-label="Masuk atau daftar akun" title="Masuk / Daftar">
              <UserRound size={20} aria-hidden="true" />
            </Link>
          )}

          <button
            type="button"
            className="ss-hamburger"
            aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            aria-expanded={menuOpen}
            aria-controls="ss-mobile-menu"
            onClick={() => setMenuOpen((value) => !value)}
          >
            {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div id="ss-mobile-menu" className={`ss-mobile-menu ${menuOpen ? "open" : ""}`}>
        <div className="container stack-s">
          <form className="ss-mobile-search" action="/products" method="get" role="search" onSubmit={handleSearchSubmit}>
            <Search size={17} aria-hidden="true" />
            <label htmlFor="site-search-mobile" className="sr-only">
              Cari furnitur
            </label>
            <input id="site-search-mobile" type="search" name="q" placeholder="Search furniture..." autoComplete="off" />
          </form>
          <nav aria-label="Navigasi seluler" className="flex flex-col">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={gatedHref(link.href)}
                className="ss-mobile-link"
                aria-current={link.match(pathname) ? "page" : undefined}
              >
                {link.label}
              </Link>
            ))}
            <Link href={gatedHref("/wishlist")} className="ss-mobile-link">
              Favorit {wishlist.count > 0 ? `(${wishlist.count})` : ""}
            </Link>
          </nav>
          <div className="stack-xs pt-3 border-t border-[var(--line)]">
            {session ? (
              <>
                <div className="ss-mobile-user">
                  <span className="ss-account-avatar" aria-hidden="true">
                    {session.role === "admin" ? <ShieldCheck size={17} /> : initials(session.name)}
                  </span>
                  <span>
                    <strong>{displayName}</strong>
                    <small>{session.role === "admin" ? "Catalog Admin" : "Customer"}</small>
                  </span>
                </div>
                {session.role === "admin" ? (
                  <Link href="/admin" className="btn btn-primary btn-block">
                    <ShieldCheck size={17} aria-hidden="true" /> Panel Admin
                  </Link>
                ) : (
                  <Link href="/recommend" className="btn btn-primary btn-block">
                    <Sparkles size={17} aria-hidden="true" /> Mulai Rekomendasi
                  </Link>
                )}
                <button type="button" className="btn btn-secondary btn-block" onClick={() => void logout()}>
                  <LogOut size={17} aria-hidden="true" /> Keluar
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/login" className="btn btn-secondary btn-block">
                  <LogIn size={17} aria-hidden="true" /> Masuk
                </Link>
                <Link href="/register" className="btn btn-primary btn-block">
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
