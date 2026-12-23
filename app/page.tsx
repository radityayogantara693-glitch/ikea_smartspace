import Link from "next/link";
import { ArrowRight, Heart, LayoutTemplate, Lightbulb, Package, Sparkles } from "lucide-react";
import { EditorialCarousel, type CarouselItem } from "@/components/editorial-carousel";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSession } from "@/lib/auth";
import { INTERIOR_IMAGES } from "@/lib/product-images";

export const dynamic = "force-dynamic";

const QUICK_ACTIONS = [
  {
    href: "/recommend",
    label: "Smart Recommendation",
    desc: "Rekomendasi AI sesuai ukuran ruangan",
    icon: Sparkles,
    tone: "blue",
  },
  {
    href: "/recommend",
    label: "Room Planner",
    desc: "Lihat Before / After tata letak",
    icon: LayoutTemplate,
    tone: "yellow",
  },
  {
    href: "/#inspiration",
    label: "Inspiration Ideas",
    desc: "Ide ruangan nyata dari IKEA",
    icon: Lightbulb,
    tone: "blue",
  },
  {
    href: "/products",
    label: "Our Products",
    desc: "Jelajahi katalog furnitur pilihan",
    icon: Package,
    tone: "yellow",
  },
];

const CAROUSEL_ITEMS: CarouselItem[] = [
  {
    id: "living-scandinavian",
    room: "Ruang Tamu",
    style: "Scandinavian",
    title: "Ruang tamu hangat untuk bersantai",
    href: "/recommend?room=Ruang+Tamu&style=Scandinavian",
    image: INTERIOR_IMAGES.livingRoom,
    imageAlt: "Ruang keluarga IKEA dengan sofa KIVIK, rak buku, dan tanaman hijau",
  },
  {
    id: "bedroom-minimalis",
    room: "Kamar Tidur",
    style: "Minimalis",
    title: "Kamar tidur tenang dengan MALM",
    href: "/recommend?room=Kamar+Tidur&style=Minimalis",
    image: INTERIOR_IMAGES.bedroom,
    imageAlt: "Kamar tidur IKEA dengan tempat tidur MALM putih dan rak buku",
  },
  {
    id: "work-modern",
    room: "Ruang Kerja",
    style: "Modern",
    title: "Sudut kerja rapi di rumah",
    href: "/recommend?room=Ruang+Kerja&style=Modern",
    image: INTERIOR_IMAGES.workspace,
    imageAlt: "Ruang kerja IKEA dengan meja MICKE putih dan kursi kerja",
  },
  {
    id: "kitchen-scandinavian",
    room: "Dapur",
    style: "Scandinavian",
    title: "Dapur terang yang fungsional",
    href: "/recommend?room=Dapur&style=Scandinavian",
    image: INTERIOR_IMAGES.kitchen,
    imageAlt: "Dapur IKEA dengan kitchen island kayu berwarna off-white",
  },
  {
    id: "study-industrial",
    room: "Ruang Kerja",
    style: "Industrial",
    title: "Rak buku yang jadi pusat ruangan",
    href: "/recommend?room=Ruang+Kerja&style=Industrial",
    image: INTERIOR_IMAGES.study,
    imageAlt: "Ruang belajar IKEA dengan rak buku BILLY putih penuh buku",
  },
];

export default async function HomePage() {
  const session = await getSession();
  // Guests can browse the homepage, but every action link first routes to /login
  // with a safe `next` target so they continue where they intended after signing in.
  const requireAuth = !session;
  const gatedHref = (href: string) =>
    requireAuth && href !== "/" ? `/login?next=${encodeURIComponent(href)}` : href;
  const carouselItems = CAROUSEL_ITEMS.map((item) => ({ ...item, href: gatedHref(item.href) }));

  return (
    <>
      <SiteHeader session={session ? { role: session.role, name: session.name, email: session.email } : null} />

      <main id="main" tabIndex={-1} className="ss-home">
        <section className="ss-home-hero container" aria-labelledby="home-hero-title">
          <div
            className="ss-home-banner"
            style={{ backgroundImage: `url(${INTERIOR_IMAGES.livingRoom})` }}
          >
            <div className="ss-home-banner-copy">
              <span className="ss-home-eyebrow ss-anim-fade-up">IKEA SmartSpace</span>
              <h1 id="home-hero-title" className="ss-anim-fade-up" style={{ animationDelay: "70ms" }}>
                Find the perfect furniture for your space
              </h1>
              <p className="ss-anim-fade-up" style={{ animationDelay: "140ms" }}>
                Masukkan ukuran ruangan dan dapatkan rekomendasi furnitur terbaik dari AI — lengkap dengan tata letak
                Before / After.
              </p>
              <Link
                href={gatedHref("/recommend")}
                className="ss-home-cta ss-anim-fade-up"
                style={{ animationDelay: "210ms" }}
              >
                Mulai Sekarang <ArrowRight size={19} aria-hidden="true" />
              </Link>
            </div>
            <div className="ss-home-banner-card ss-anim-fade-up" style={{ animationDelay: "300ms" }} aria-hidden="true">
              <span className="ss-home-banner-card-icon">
                <Heart size={18} />
              </span>
              <span>
                <strong>3.000+ ruangan</strong>
                <small>sudah ditemukan furniturnya</small>
              </span>
            </div>
          </div>

          <nav
            className="ss-quickbar ss-anim-fade-up"
            style={{ animationDelay: "320ms" }}
            aria-label="Aksi cepat SmartSpace"
          >
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <Link key={action.label} href={gatedHref(action.href)} className="ss-quickbar-item">
                  <span className={`ss-quickbar-icon ss-quickbar-icon-${action.tone}`} aria-hidden="true">
                    <Icon size={21} />
                  </span>
                  <span className="ss-quickbar-copy">
                    <strong>{action.label}</strong>
                    <small>{action.desc}</small>
                  </span>
                  <ArrowRight size={17} className="ss-quickbar-arrow" aria-hidden="true" />
                </Link>
              );
            })}
          </nav>
        </section>

        <EditorialCarousel items={carouselItems} title="Ide ruangan untukmu" />
      </main>

      <SiteFooter requireAuth={requireAuth} />
    </>
  );
}
