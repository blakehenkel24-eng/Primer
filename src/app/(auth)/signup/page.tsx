"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) { setError(error.message); setLoading(false); }
    else { router.push("/"); router.refresh(); }
  }

  return (
    <>
      <h1 className="text-center text-3xl">Create your Primer account</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="font-mono-label block" style={{ color: "var(--color-stone)" }}>Email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="brand-input mt-2" />
        </div>
        <div>
          <label htmlFor="password" className="font-mono-label block" style={{ color: "var(--color-stone)" }}>Password</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} className="brand-input mt-2" />
        </div>
        {error && <p className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--color-sienna)", color: "var(--color-sienna)" }}>{error}</p>}
        <button type="submit" disabled={loading} className="brand-button w-full px-4 py-2 disabled:opacity-50">
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>
      <p className="text-center text-sm" style={{ color: "var(--color-stone)" }}>Already have an account? <Link href="/login" className="brand-link hover:underline">Sign in</Link></p>
    </>
  );
}
