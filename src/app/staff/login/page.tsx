"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Lock, AlertCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function StaffLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="min-h-screen bg-[#F7F7F2]" />;
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(authError.message);
        return;
      }
      router.push("/staff");
      router.refresh();
    } catch {
      setError("Unable to sign in. Check your Supabase configuration.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F7F7F2] px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-900 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Player Booking
        </Link>

        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="bg-[#133223] px-6 py-5 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C4F249] text-sm font-extrabold text-[#133223]">
                MPC
              </div>
              <div>
                <p className="text-xs font-bold tracking-wider text-[#C4F249] uppercase">
                  Staff Workspace
                </p>
                <h1 className="text-lg font-bold">Mactan Pickleball Club</h1>
              </div>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 p-6">
            <div>
              <label
                htmlFor="staff-email"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Staff Email
              </label>
              <input
                id="staff-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@mactanpickleball.ph"
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
              />
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Password
              </label>
              <input
                id="staff-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#133223] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1a4530] focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-60"
            >
              <Lock className="h-4 w-4 text-[#C4F249]" />
              {loading ? "Signing in..." : "Sign in to Staff Dashboard"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
