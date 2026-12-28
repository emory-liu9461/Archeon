"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Briefcase, Building2, HardHat, KeyRound, Lock, Users } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

const DEMO_ACCOUNTS = [
  {
    label: "Company Admin · Property Owner",
    name: "Elena Vance — Northbridge Capital Partners",
    email: "elena@northbridge.ca",
    role: "PROJECT_OWNER",
    icon: Building2,
  },
  {
    label: "Company Employee · Development Coordinator",
    name: "David Chen — Northbridge Capital Partners",
    email: "david.chen@northbridge.ca",
    role: "PROJECT_OWNER",
    icon: Users,
  },
  {
    label: "Company Employee · Acquisitions Analyst",
    name: "Sophie Martin, CFA — Northbridge Capital Partners",
    email: "sophie.martin@northbridge.ca",
    role: "PROJECT_OWNER",
    icon: Users,
  },
  {
    label: "Service Provider · Development Manager",
    name: "Claire Desjardins, PMP, P.Eng. — Keystone Development Mgmt",
    email: "dm@keystonepm.ca",
    role: "SERVICE_PROVIDER",
    icon: HardHat,
  },
  {
    label: "Service Provider · Property Manager",
    name: "Claire Tremblay, CPM — Harbourstone Property Mgmt",
    email: "pm@harbourstonepm.ca",
    role: "SERVICE_PROVIDER",
    icon: Briefcase,
  },
  {
    label: "Service Provider · Lender",
    name: "Marcus Vance — Meridian Commercial Debt",
    email: "mvance@meridiandebt.ca",
    role: "SERVICE_PROVIDER",
    icon: Briefcase,
  },
  {
    label: "Service Provider · Real Estate Lawyer",
    name: "Nadia Benali, LL.B. — Vanguard Real Estate Law",
    email: "nbenali@vanguardrelaw.ca",
    role: "SERVICE_PROVIDER",
    icon: Briefcase,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function doLogin(loginEmail: string, loginPassword: string) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials.");
        setSubmitting(false);
        return;
      }

      setUser(data.user);
      if (data.user.role === "SERVICE_PROVIDER" && data.user.providerId) {
        router.push(`/provider?id=${data.user.providerId}`);
      } else {
        router.push("/");
      }
      router.refresh();
    } catch {
      setError("Network error while logging in.");
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await doLogin(email, password);
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="text-center space-y-2">
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-pine font-medium">
          Archeon · Canada
        </p>
        <h1 className="font-editorial text-4xl text-ink">Sign in to your workspace</h1>
        <p className="text-sm text-ink-secondary">
          Access your commercial real estate projects, deal rooms, or service provider portal.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="arch-card rounded-xl p-6 space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-xs font-medium text-ink-secondary mb-1">
            Work Email
          </label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.ca"
            className="w-full px-3.5 py-2.5 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-xs font-medium text-ink-secondary mb-1">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full px-3.5 py-2.5 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
          />
        </div>

        {error && (
          <p className="text-xs text-[#a63a2b] bg-[#fbeae7] px-3 py-2 rounded-md border border-[#ecc4be]">
            {error}
          </p>
        )}

        <button
          type="submit"
          id="login-submit-btn"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 transition-colors shadow-xs"
        >
          <Lock className="w-4 h-4" />
          <span>{submitting ? "Signing in..." : "Log In"}</span>
        </button>

        <div className="pt-3 border-t border-hairline text-center text-xs text-ink-secondary">
          New to Archeon?{" "}
          <Link href="/signup?role=owner" className="font-semibold text-pine hover:underline">
            Sign up as Project Owner
          </Link>{" "}
          or{" "}
          <Link href="/signup?role=provider" className="font-semibold text-pine hover:underline">
            Service Provider
          </Link>
        </div>
      </form>

      {/* Seeded Canadian Demo Accounts for Instant Testing */}
      <section className="arch-card rounded-xl p-5 space-y-3 bg-surface/80">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            <KeyRound className="w-3.5 h-3.5 text-brass" />
            Demo Accounts (Quick Sign-In)
          </span>
          <span className="font-mono text-[10px] text-ink-muted">pw: archeon2026</span>
        </div>

        <div className="space-y-2">
          {DEMO_ACCOUNTS.map((acc) => {
            const Icon = acc.icon;
            return (
              <button
                key={acc.email}
                type="button"
                disabled={submitting}
                onClick={() => {
                  setEmail(acc.email);
                  setPassword("archeon2026");
                  doLogin(acc.email, "archeon2026");
                }}
                className="w-full text-left p-3 rounded-lg border border-hairline bg-canvas hover:border-pine transition-colors flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 text-pine shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink truncate">{acc.name}</p>
                    <p className="text-[11px] font-mono text-ink-muted">
                      {acc.label} · {acc.email}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
