import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function NotFound() {
  const session = await getSession();
  return (
    <>
      <SiteHeader session={session ? { role: session.role, name: session.name, email: session.email } : null} />
      <main id="main" tabIndex={-1}>
        <div className="container page-shell">
          <div className="ss-notfound blueprint-surface on-brand">
            <span className="ss-notfound-icon" aria-hidden="true">
              <Compass size={30} />
            </span>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#BFDDF6]">
              Error 404 · halaman tidak ditemukan
            </p>
            <h1 className="display display-lg max-w-2xl">Ruangan ini belum ada di denah kami.</h1>
            <p className="lede max-w-xl" style={{ color: "#d8e9f7" }}>
              Tautan yang Anda buka mungkin sudah berubah atau produknya sudah dihapus dari katalog.
              Mari kembali ke ruang yang sudah terukur.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/" className="btn btn-accent btn-lg">
                Kembali ke beranda <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/recommend" className="btn btn-outline-light btn-lg">
                Mulai rekomendasi ruangan
              </Link>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
