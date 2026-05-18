import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import Link from "next/link";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-screen">
      <nav
        className="border-b px-6 py-4"
        style={{
          background: "color-mix(in srgb, var(--color-paper) 92%, white)",
          borderColor: "var(--color-line)",
        }}
      >
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <Link
            href="/"
            className="font-newsreader text-2xl font-medium"
            style={{ color: "var(--color-ink)" }}
          >
            Primer
          </Link>
          <span className="font-mono-label" style={{ color: "var(--color-stone)" }}>
            {user.email}
          </span>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
