"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GitPullRequest } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Vsrun (PR author)", email: "vsrun@demo.dev" },
  { label: "Priya Nair (reviewer)", email: "priya@demo.dev" },
  { label: "Alex Chen (reviewer)", email: "alex@demo.dev" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    setLoading(false);
    if (res?.error) {
      setError("Invalid email or password.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 mb-8 justify-center">
          <GitPullRequest className="w-6 h-6 text-indigo-400" />
          <span className="text-lg font-semibold">CodeReview</span>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6">
          <h1 className="text-xl font-semibold mb-1">Sign in</h1>
          <p className="text-sm text-neutral-400 mb-6">
            Demo credentials auth — see below for instant demo accounts.
          </p>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="text-xs text-neutral-400 mb-1 block">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                placeholder="you@demo.dev"
              />
            </div>
            <div>
              <label className="text-xs text-neutral-400 mb-1 block">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                placeholder="••••••••"
              />
            </div>

            {error && <p className="text-sm text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 transition-colors py-2 text-sm font-medium"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="text-xs text-neutral-500 mt-4 text-center">
            No account? <Link href="/register" className="text-indigo-400 hover:underline">Register</Link>
          </p>
        </div>

        <div className="mt-6 bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
          <p className="text-xs text-neutral-400 mb-3">
            Quick demo login (password: <code className="text-neutral-300">demo1234</code>) — open two of these in
            separate browser windows to see live collaboration:
          </p>
          <div className="flex flex-col gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                onClick={() => {
                  setEmail(acc.email);
                  setPassword("demo1234");
                }}
                className="text-left text-xs px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 transition-colors"
              >
                {acc.label} <span className="text-neutral-500">— {acc.email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
