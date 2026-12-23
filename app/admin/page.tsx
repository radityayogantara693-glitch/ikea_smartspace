import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/admin-app";

export const metadata: Metadata = {
  title: "Panel Admin",
  description: "Panel admin IKEA SmartSpace: dashboard KPI, kelola produk, analitik, pengaturan clearance, dan riwayat permintaan.",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminApp />;
}
