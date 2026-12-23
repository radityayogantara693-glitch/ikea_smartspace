import type { Metadata } from "next";
import { AuthScreen } from "@/components/auth-screen";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk ke IKEA SmartSpace untuk menyimpan favorit dan melanjutkan rencana ruangan Anda.",
};

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getSession();
  return (
    <AuthScreen
      mode="login"
      session={session ? { role: session.role, name: session.name, email: session.email } : null}
    />
  );
}
