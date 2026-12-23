import type { Metadata } from "next";
import { AuthScreen } from "@/components/auth-screen";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Daftar",
  description: "Buat akun prototipe IKEA SmartSpace untuk menyimpan furnitur favorit dan rekomendasi ruangan.",
};

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getSession();
  return (
    <AuthScreen
      mode="register"
      session={session ? { role: session.role, name: session.name, email: session.email } : null}
    />
  );
}
