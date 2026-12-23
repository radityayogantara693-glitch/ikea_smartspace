"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  History,
  LoaderCircle,
  Pencil,
  Plus,
  Save,
  Search,
  SearchX,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { LayoutPlan } from "@/components/layout-preview";
import { ProductImage } from "@/components/product-image";
import { Modal } from "@/components/ui/modal";
import type { AdminOverview } from "@/components/admin/types";
import { formatArea, formatDateTime, formatIDR, formatNumber } from "@/lib/format";
import { getProductImage } from "@/lib/product-images";
import { CATEGORIES, ROOM_TYPES, STYLES, type Product } from "@/lib/types";

interface ProductForm {
  sku: string;
  name: string;
  category: string;
  style: string;
  width_cm: string;
  depth_cm: string;
  height_cm: string;
  price_idr: string;
  color: string;
  description: string;
  room_types: string[];
}

const EMPTY_FORM: ProductForm = {
  sku: "",
  name: "",
  category: CATEGORIES[0],
  style: STYLES[0],
  width_cm: "",
  depth_cm: "",
  height_cm: "",
  price_idr: "",
  color: "",
  description: "",
  room_types: ["Ruang Tamu"],
};

function productToForm(product: Product): ProductForm {
  return {
    sku: product.sku,
    name: product.name,
    category: product.category,
    style: product.style,
    width_cm: String(product.width_cm),
    depth_cm: String(product.depth_cm),
    height_cm: String(product.height_cm),
    price_idr: String(product.price_idr),
    color: product.color,
    description: product.description,
    room_types: product.room_types.filter((room) => ROOM_TYPES.includes(room as (typeof ROOM_TYPES)[number])),
  };
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error">
      <AlertCircle size={14} aria-hidden="true" /> {message}
    </p>
  );
}

export function AdminProducts({
  overview,
  onRefresh,
}: {
  overview: AdminOverview;
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [styleFilter, setStyleFilter] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [showAllHistory, setShowAllHistory] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const products = overview.products;
  const requests = overview.requests;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((product) => {
      if (categoryFilter && product.category !== categoryFilter) return false;
      if (styleFilter && product.style !== styleFilter) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.style.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, styleFilter]);

  const hasFilter = Boolean(search.trim() || categoryFilter || styleFilter);
  const historyShown = showAllHistory ? requests : requests.slice(0, 4);

  function resetFilters() {
    setSearch("");
    setCategoryFilter("");
    setStyleFilter("");
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setFormError("");
    setFormOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setForm(productToForm(product));
    setErrors({});
    setFormError("");
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setFormError("");
    setErrors({});
  }

  function setField<K extends keyof ProductForm>(key: K, value: ProductForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key as string]) return current;
      const next = { ...current };
      delete next[key as string];
      return next;
    });
  }

  function toggleRoomType(roomType: string) {
    setForm((current) => ({
      ...current,
      room_types: current.room_types.includes(roomType)
        ? current.room_types.filter((item) => item !== roomType)
        : [...current.room_types, roomType],
    }));
    setErrors((current) => {
      if (!current.room_types) return current;
      const next = { ...current };
      delete next.room_types;
      return next;
    });
  }

  function validateForm(): boolean {
    const next: Record<string, string> = {};
    if (!/^[A-Z0-9][A-Z0-9-]{2,23}$/.test(form.sku)) next.sku = "SKU 3–24 karakter: huruf kapital, angka, tanda hubung.";
    if (form.name.trim().length < 3 || form.name.trim().length > 80) next.name = "Nama produk 3–80 karakter.";
    const dims: Array<[keyof ProductForm, string]> = [
      ["width_cm", "Lebar"],
      ["depth_cm", "Kedalaman"],
      ["height_cm", "Tinggi"],
    ];
    for (const [key, label] of dims) {
      const value = Number(form[key]);
      if (!Number.isInteger(value) || value < 10 || value > 500) next[key] = `${label} 10–500 cm (bilangan bulat).`;
    }
    const price = Number(form.price_idr);
    if (!form.price_idr || !Number.isInteger(price) || price < 0 || price > 1_000_000_000) {
      next.price_idr = "Harga harus bilangan bulat Rp 0–Rp 1.000.000.000.";
    }
    if (form.color.trim().length > 40) next.color = "Warna maksimal 40 karakter.";
    if (form.description.trim().length > 400) next.description = "Deskripsi maksimal 400 karakter.";
    if (form.room_types.length === 0) next.room_types = "Pilih minimal satu jenis ruang.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submitForm(event: React.FormEvent) {
    event.preventDefault();
    setFormError("");
    if (!validateForm()) return;
    setSaving(true);
    try {
      const payload = {
        sku: form.sku,
        name: form.name.trim(),
        category: form.category,
        style: form.style,
        width_cm: Number(form.width_cm),
        depth_cm: Number(form.depth_cm),
        height_cm: Number(form.height_cm),
        price_idr: Number(form.price_idr),
        // Stock is intentionally not managed in the UI (no stock feature); keep a
        // positive compatibility value for the scoring engine and database schema.
        stock: editing ? editing.stock : 10,
        color: form.color.trim() || "Netral",
        description: form.description.trim(),
        room_types: form.room_types,
      };
      const response = await fetch(editing ? `/api/products/${editing.id}` : "/api/products", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as {
        product?: Product;
        error?: string;
        errors?: Record<string, string>;
      };
      if (!response.ok || !data.product) {
        setErrors(data.errors || {});
        setFormError(data.error || "Gagal menyimpan produk. Coba lagi.");
        return;
      }
      const saved = data.product;
      setFormOpen(false);
      await onRefresh();
      setToast({
        type: "success",
        message: editing ? `${saved.name} berhasil diperbarui.` : `${saved.name} ditambahkan ke katalog.`,
      });
    } catch {
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const response = await fetch(`/api/products/${deleteTarget.id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!response.ok) {
        setDeleteError(data.error || "Gagal menghapus produk.");
        return;
      }
      const name = deleteTarget.name;
      setDeleteTarget(null);
      await onRefresh();
      setToast({ type: "success", message: `${name} dihapus dari katalog.` });
    } catch {
      setDeleteError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="stack-l">
      {/* Product management */}
      <section className="stack-m" aria-labelledby="admin-products-title">
        <div className="ss-admin-section-head">
          <div>
            <h2 id="admin-products-title" className="display display-md">
              Katalog furnitur
            </h2>
            <p className="ss-page-sub">Tambah, ubah, atau hapus produk.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={17} aria-hidden="true" /> Tambah Produk
          </button>
        </div>

        <div className="ss-catalog-toolbar">
          <div className="search-box">
            <label htmlFor="admin-product-search" className="sr-only">
              Cari produk berdasarkan nama atau SKU
            </label>
            <Search size={18} aria-hidden="true" />
            <input
              id="admin-product-search"
              className="input"
              type="search"
              placeholder="Cari nama produk atau SKU…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="ss-toolbar-select">
            <label htmlFor="admin-product-category" className="sr-only">
              Saring kategori
            </label>
            <select
              id="admin-product-category"
              className="select"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="">Semua kategori</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
          <div className="ss-toolbar-select">
            <label htmlFor="admin-product-style" className="sr-only">
              Saring gaya
            </label>
            <select
              id="admin-product-style"
              className="select"
              value={styleFilter}
              onChange={(event) => setStyleFilter(event.target.value)}
            >
              <option value="">Semua gaya</option>
              {STYLES.map((style) => (
                <option key={style} value={style}>
                  {style}
                </option>
              ))}
            </select>
          </div>
          {hasFilter ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
              Reset filter
            </button>
          ) : null}
          <span className="meta ml-auto" aria-live="polite">
            {filtered.length} dari {products.length} produk
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="panel empty-state">
            <span className="empty-icon" aria-hidden="true">
              {products.length === 0 ? <Plus size={26} /> : <SearchX size={26} />}
            </span>
            <h3>{products.length === 0 ? "Katalog masih kosong" : "Tidak ada produk yang cocok"}</h3>
            <p>
              {products.length === 0
                ? "Tambahkan produk pertama agar pelanggan bisa mulai mengecek ruangan."
                : "Coba kata kunci lain atau longgarkan filter kategori dan gaya."}
            </p>
            {products.length === 0 ? (
              <button type="button" className="btn btn-primary mt-2" onClick={openCreate}>
                <Plus size={17} aria-hidden="true" /> Tambah Produk
              </button>
            ) : (
              <button type="button" className="btn btn-secondary mt-2" onClick={resetFilters}>
                Reset filter
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table ss-admin-table">
              <caption className="sr-only">Daftar produk katalog SmartSpace dengan gambar, kategori, gaya, dan harga</caption>
              <thead>
                <tr>
                  <th scope="col">Gambar</th>
                  <th scope="col">Nama Produk</th>
                  <th scope="col">Kategori</th>
                  <th scope="col">Gaya</th>
                  <th scope="col">Harga</th>
                  <th scope="col" className="text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <span className="table-thumb">
                        <ProductImage
                          src={getProductImage(product.sku)}
                          alt={`Foto ${product.name} — ${product.category} IKEA`}
                          className="table-thumb-img"
                        />
                      </span>
                    </td>
                    <td>
                      <div className="table-product table-product-name">
                        <span className="min-w-0">
                          <strong>{product.name}</strong>
                          <span className="mono">{product.sku}</span>
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap">
                      <span className="badge badge-neutral">{product.category}</span>
                    </td>
                    <td className="whitespace-nowrap">{product.style}</td>
                    <td className="table-price">{formatIDR(product.price_idr)}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => openEdit(product)}
                          aria-label={`Ubah produk ${product.name}`}
                          title="Ubah produk"
                        >
                          <Pencil size={17} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-danger"
                          onClick={() => {
                            setDeleteTarget(product);
                            setDeleteError("");
                          }}
                          aria-label={`Hapus produk ${product.name}`}
                          title="Hapus produk"
                        >
                          <Trash2 size={17} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Request history with layout thumbnails */}
      <section className="stack-m" aria-labelledby="admin-history-title">
        <div className="ss-admin-section-head">
          <div>
            <h2 id="admin-history-title" className="display display-md">
              Riwayat Permintaan
            </h2>
            <p className="ss-page-sub">Thumbnail tata letak, ukuran ruangan, dan ringkasan.</p>
          </div>
          <span className="ss-spec-chip">{requests.length} permintaan</span>
        </div>

        {requests.length === 0 ? (
          <div className="panel empty-state">
            <span className="empty-icon" aria-hidden="true">
              <History size={24} />
            </span>
            <h3>Belum ada riwayat</h3>
            <p>Permintaan dari halaman SmartSpace akan tampil di sini.</p>
            <Link href="/recommend" className="btn btn-primary btn-sm mt-2" target="_blank" rel="noreferrer">
              Buka SmartSpace <ExternalLink size={13} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            <div className="ss-history-list">
              {historyShown.map((request) => (
                <article key={request.id} className="ss-history-card">
                  <div className="ss-history-thumb ss-history-thumb-large" aria-hidden="true">
                    <LayoutPlan
                      lengthCm={request.room.length_cm}
                      widthCm={request.room.width_cm}
                      clearanceCm={request.room.clearance_cm}
                      items={request.layout_items}
                      highlightSku={request.layout_items[0]?.sku}
                      variant="thumb"
                      mode="after"
                    />
                    <span className="ss-history-thumb-label">Tata letak</span>
                  </div>
                  <div className="ss-history-body">
                    <div className="ss-history-top">
                      <div className="min-w-0">
                        <h3>{request.project_name}</h3>
                        <p className="meta">
                          {request.customer_name} · {formatDateTime(request.created_at)}
                        </p>
                      </div>
                      <div className="ss-chip-row">
                        <span className="ss-spec-chip">{request.room.room_type}</span>
                        <span className="ss-spec-chip">{request.room.style}</span>
                        <span className={`ss-fit-pill ${request.fit_pass_rate >= 75 ? "is-high" : "is-mid"}`}>
                          Muat {formatNumber(request.fit_pass_rate)}%
                        </span>
                      </div>
                    </div>

                    <div className="ss-chip-row">
                      <span className="ss-spec-chip ss-spec-chip-strong">
                        {formatNumber(request.room.length_cm)} × {formatNumber(request.room.width_cm)} ×{" "}
                        {formatNumber(request.room.height_cm)} cm
                      </span>
                      <span className="ss-spec-chip">
                        Bersih {formatNumber(request.fit_check.usable_width_cm)} ×{" "}
                        {formatNumber(request.fit_check.usable_depth_cm)} cm
                      </span>
                      <span className="ss-spec-chip">{formatIDR(request.room.budget_idr)}</span>
                    </div>

                    <div className="ss-history-foot">
                      <span className="meta">
                        {request.fit_count}/{request.total_evaluated} muat · teratas{" "}
                        <strong className="text-[var(--ink-2)]">{request.top_item_name.split(" ").slice(0, 2).join(" ")}</strong>{" "}
                        ({request.top_item_score}% Fit)
                      </span>
                      <Link
                        href={`/recommend?result=${request.id}`}
                        className="btn btn-secondary btn-sm"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Buka hasil <ExternalLink size={13} aria-hidden="true" />
                      </Link>
                    </div>

                    <details className="ss-details ss-history-details">
                      <summary>
                        <span>
                          <History size={15} aria-hidden="true" /> Log &amp; ringkasan
                        </span>
                        <ChevronDown size={16} className="ss-details-chevron" aria-hidden="true" />
                      </summary>
                      <div className="ss-details-body stack-s">
                        <p className="ss-details-text">{request.summary}</p>
                        <dl className="ss-history-facts">
                          <div>
                            <dt>Luas &amp; clearance</dt>
                            <dd>
                              {formatArea(request.fit_check.room_area_cm2)} · {formatNumber(request.room.clearance_cm)} cm
                            </dd>
                          </div>
                          <div>
                            <dt>Anggaran</dt>
                            <dd>{formatIDR(request.room.budget_idr)}</dd>
                          </div>
                          <div>
                            <dt>Produk teratas</dt>
                            <dd>
                              {request.top_item_name} ({request.top_item_score}% Fit)
                            </dd>
                          </div>
                        </dl>
                        <p className="meta">
                          Engine: {request.engine === "llm" ? "AI" : "Scoring lokal"} · {request.model}
                        </p>
                      </div>
                    </details>
                  </div>
                </article>
              ))}
            </div>
            {requests.length > 4 ? (
              <div className="flex justify-center">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAllHistory((value) => !value)}>
                  {showAllHistory ? (
                    <>
                      <ChevronUp size={16} aria-hidden="true" /> Tampilkan lebih sedikit
                    </>
                  ) : (
                    <>
                      <ChevronDown size={16} aria-hidden="true" /> Tampilkan semua {requests.length} permintaan
                    </>
                  )}
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* Add / edit modal */}
      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editing ? "Ubah produk" : "Tambah produk baru"}
        subtitle={
          editing
            ? `Perbarui data ${editing.name}. Perubahan berlaku untuk rekomendasi berikutnya.`
            : "Lengkapi data furnitur. SKU harus unik dan harga menggunakan Rupiah."
        }
      >
        <form className="modal-form" onSubmit={submitForm} noValidate>
          <div className="modal-body stack-m">
            {formError ? (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="ap-sku">SKU</label>
                <input
                  id="ap-sku"
                  className="input mono uppercase"
                  value={form.sku}
                  onChange={(event) => setField("sku", event.target.value.toUpperCase().replace(/\s+/g, "-"))}
                  maxLength={24}
                  placeholder="Contoh: BILLY-02"
                  aria-invalid={Boolean(errors.sku)}
                  aria-describedby={errors.sku ? "ap-sku-error" : "ap-sku-hint"}
                  autoComplete="off"
                />
                {errors.sku ? (
                  <FieldError id="ap-sku-error" message={errors.sku} />
                ) : (
                  <span id="ap-sku-hint" className="field-hint">
                    Huruf kapital, angka, tanda hubung.
                  </span>
                )}
              </div>
              <div className="field">
                <label htmlFor="ap-name">Nama produk</label>
                <input
                  id="ap-name"
                  className="input"
                  value={form.name}
                  onChange={(event) => setField("name", event.target.value)}
                  maxLength={80}
                  placeholder="Contoh: BILLY Rak Buku"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "ap-name-error" : undefined}
                  autoComplete="off"
                />
                <FieldError id="ap-name-error" message={errors.name} />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="ap-category">Kategori</label>
                <select id="ap-category" className="select" value={form.category} onChange={(event) => setField("category", event.target.value)}>
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ap-style">Gaya</label>
                <select id="ap-style" className="select" value={form.style} onChange={(event) => setField("style", event.target.value)}>
                  {STYLES.map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              {(
                [
                  ["width_cm", "Panjang (P)", "cm", "ap-width"],
                  ["depth_cm", "Lebar (L)", "cm", "ap-depth"],
                  ["height_cm", "Tinggi (T)", "cm", "ap-height"],
                ] as Array<[keyof ProductForm, string, string, string]>
              ).map(([key, label, suffix, id]) => (
                <div key={key} className="field">
                  <label htmlFor={id}>{label}</label>
                  <div className="input-group">
                    <input
                      id={id}
                      className="input"
                      type="number"
                      min={0}
                      max={500}
                      step={1}
                      value={form[key]}
                      onChange={(event) => setField(key, event.target.value)}
                      aria-invalid={Boolean(errors[key])}
                      aria-describedby={errors[key] ? `${id}-error` : undefined}
                    />
                    <span className="input-suffix" aria-hidden="true">
                      {suffix}
                    </span>
                  </div>
                  <FieldError id={`${id}-error`} message={errors[key]} />
                </div>
              ))}
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="ap-price">Harga</label>
                <div className="input-group">
                  <span className="input-prefix" aria-hidden="true">
                    Rp
                  </span>
                  <input
                    id="ap-price"
                    className="input has-prefix"
                    inputMode="numeric"
                    value={form.price_idr ? formatNumber(Number(form.price_idr)) : ""}
                    onChange={(event) => setField("price_idr", event.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="0"
                    aria-invalid={Boolean(errors.price_idr)}
                    aria-describedby={errors.price_idr ? "ap-price-error" : undefined}
                  />
                </div>
                <FieldError id="ap-price-error" message={errors.price_idr} />
              </div>
              <div className="field">
                <label htmlFor="ap-color">Warna / finishing</label>
                <input
                  id="ap-color"
                  className="input"
                  value={form.color}
                  onChange={(event) => setField("color", event.target.value)}
                  maxLength={40}
                  placeholder="Contoh: White / Oak"
                  aria-invalid={Boolean(errors.color)}
                  aria-describedby={errors.color ? "ap-color-error" : undefined}
                />
                <FieldError id="ap-color-error" message={errors.color} />
              </div>
            </div>

            <div className="field">
              <label htmlFor="ap-description">Deskripsi singkat</label>
              <textarea
                id="ap-description"
                className="textarea"
                value={form.description}
                onChange={(event) => setField("description", event.target.value)}
                maxLength={400}
                rows={3}
                placeholder="Material, keunggulan, dan catatan pemakaian…"
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? "ap-desc-error" : "ap-desc-hint"}
              />
              <span id="ap-desc-hint" className="field-hint">
                {form.description.length}/400 karakter
              </span>
              <FieldError id="ap-desc-error" message={errors.description} />
            </div>

            <fieldset className="border-0 p-0 m-0" aria-describedby={errors.room_types ? "ap-rooms-error" : undefined}>
              <legend className="field-label mb-2">Cocok untuk jenis ruang</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {ROOM_TYPES.map((roomType) => (
                  <label key={roomType} className="checkbox-row text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={form.room_types.includes(roomType)}
                      onChange={() => toggleRoomType(roomType)}
                    />
                    {roomType}
                  </label>
                ))}
              </div>
              <FieldError id="ap-rooms-error" message={errors.room_types} />
            </fieldset>
          </div>

          <div className="modal-foot">
            <button type="button" className="btn btn-secondary" onClick={closeForm} disabled={saving}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <Save size={17} aria-hidden="true" />}
              {saving ? "Menyimpan…" : editing ? "Simpan perubahan" : "Tambah Produk"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title="Hapus produk dari katalog?"
        size="sm"
      >
        <div className="modal-body stack-s">
          {deleteError ? (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{deleteError}</span>
            </div>
          ) : null}
          <div className="alert alert-warning">
            <TriangleAlert size={18} aria-hidden="true" />
            <span>
              <strong className="font-bold">{deleteTarget?.name}</strong> ({deleteTarget?.sku}) akan dihapus permanen
              dari katalog. Riwayat permintaan lama tetap tersimpan, tetapi produk ini tidak muncul di rekomendasi
              berikutnya.
            </span>
          </div>
          <p className="meta">
            Tindakan ini tidak bisa dibatalkan. Produk yang dihapus tidak lagi tampil di katalog maupun rekomendasi
            berikutnya.
          </p>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
            Batal
          </button>
          <button type="button" className="btn btn-danger" onClick={() => void confirmDelete()} disabled={deleting}>
            {deleting ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <Trash2 size={17} aria-hidden="true" />}
            {deleting ? "Menghapus…" : "Hapus permanen"}
          </button>
        </div>
      </Modal>

      <div aria-live="polite" className="sr-only">
        {toast?.message}
      </div>
      {toast ? (
        <div className={`toast ${toast.type === "error" ? "toast-error" : ""}`} role="status">
          {toast.type === "success" ? <CheckCircle2 size={18} aria-hidden="true" /> : <AlertCircle size={18} aria-hidden="true" />}
          <span>{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}
