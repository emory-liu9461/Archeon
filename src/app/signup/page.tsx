"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import {
  ASSET_CLASSES,
  CANADIAN_PROVINCES,
  SERVICE_CATEGORY_LIST,
} from "@/lib/constants";
import { useAuth } from "@/components/AuthProvider";

type SignupRole = "PROJECT_OWNER" | "PROPERTY_MANAGER" | "SERVICE_PROVIDER";

function SignupFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();

  const roleParam = searchParams.get("role");
  const initialRole: SignupRole =
    roleParam === "provider"
      ? "SERVICE_PROVIDER"
      : roleParam === "pm"
        ? "PROPERTY_MANAGER"
        : "PROJECT_OWNER";

  const [role, setRole] = useState<SignupRole>(initialRole);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Shared Account Details
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [province, setProvince] = useState("ON");

  // Service Provider Onboarding Fields
  const [category, setCategory] = useState("APPRAISER");
  const [secondaryCategories, setSecondaryCategories] = useState<string[]>([]);
  const [hqCity, setHqCity] = useState("Toronto");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [regionsServed, setRegionsServed] = useState<string[]>(["ON", "BC"]);
  const [assetClasses, setAssetClasses] = useState<string[]>([
    "MULTIFAMILY",
    "INDUSTRIAL",
    "MIXED_USE",
  ]);
  const [minDealSize, setMinDealSize] = useState(5_000_000);
  const [maxDealSize, setMaxDealSize] = useState(150_000_000);
  const [typicalTurnaroundDays, setTypicalTurnaroundDays] = useState(14);
  const [typicalFeeRange, setTypicalFeeRange] = useState("CA$8k – CA$16k fixed");
  const [credentialsText, setCredentialsText] = useState("AACI, P.App, CMHC Panel Approved");

  const toggleMulti = (list: string[], value: string, setter: (v: string[]) => void) => {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (role === "SERVICE_PROVIDER") {
      if (regionsServed.length === 0) {
        setError("Select at least one Canadian province your firm serves.");
        return;
      }
      if (assetClasses.length === 0) {
        setError("Select at least one commercial asset class.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload =
        role === "SERVICE_PROVIDER"
          ? {
              role,
              name,
              title: title || "Partner",
              email,
              password,
              organizationName,
              province,
              providerProfile: {
                category,
                secondaryCategories,
                hqCity,
                tagline,
                description,
                regionsServed,
                assetClasses,
                minDealSize: Number(minDealSize),
                maxDealSize: Number(maxDealSize),
                typicalTurnaroundDays: Number(typicalTurnaroundDays),
                typicalFeeRange,
                credentials: credentialsText
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
                availability: "AVAILABLE",
              },
            }
          : {
              role,
              name,
              title:
                title ||
                (role === "PROPERTY_MANAGER" ? "Property Manager (CPM)" : "Managing Principal"),
              email,
              password,
              organizationName,
              province,
            };

      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account.");
        setSubmitting(false);
        return;
      }

      setUser(data.user);
      if (role === "SERVICE_PROVIDER") {
        router.push(`/provider?id=${data.user.providerId}`);
      } else if (role === "PROPERTY_MANAGER") {
        router.push("/property-manager");
      } else {
        router.push("/projects/new");
      }
      router.refresh();
    } catch {
      setError("Network error while creating your account.");
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="text-center space-y-2 max-w-2xl mx-auto">
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-pine font-medium">
          Join Archeon · Canadian Commercial Real Estate
        </p>
        <h1 className="font-editorial text-4xl text-ink">Create your Archeon account</h1>
        <p className="text-sm text-ink-secondary">
          Select your role in the portfolio & inter-party workflow to set up your workspace.
        </p>
      </div>

      {/* Role Selector Cards */}
      <section aria-label="Account type" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          id="role-project-owner"
          type="button"
          onClick={() => {
            setRole("PROJECT_OWNER");
            setError(null);
          }}
          className={`text-left p-5 rounded-xl border transition-all space-y-2.5 ${
            role === "PROJECT_OWNER"
              ? "bg-surface border-pine ring-1 ring-pine shadow-xs"
              : "bg-surface/70 border-hairline hover:border-border-strong"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-lg bg-pine-soft text-pine flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </span>
            {role === "PROJECT_OWNER" && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-pine">
                <Check className="w-4 h-4" /> Selected
              </span>
            )}
          </div>
          <div>
            <h2 className="text-base font-semibold text-ink">Property Owner / Sponsor</h2>
            <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
              Manage your commercial portfolio, set privacy & file-sharing rules, match specialists, and track connected deliverables.
            </p>
          </div>
        </button>

        <button
          id="role-property-manager"
          type="button"
          onClick={() => {
            setRole("PROPERTY_MANAGER");
            setError(null);
          }}
          className={`text-left p-5 rounded-xl border transition-all space-y-2.5 ${
            role === "PROPERTY_MANAGER"
              ? "bg-surface border-pine ring-1 ring-pine shadow-xs"
              : "bg-surface/70 border-hairline hover:border-border-strong"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-lg bg-[#e6f0ec] text-[#28594b] flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </span>
            {role === "PROPERTY_MANAGER" && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-pine">
                <Check className="w-4 h-4" /> Selected
              </span>
            )}
          </div>
          <div>
            <h2 className="text-base font-semibold text-ink">Property Manager</h2>
            <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
              See all related parties across managed assets, upload leases & operating bills on behalf of owners, and coordinate handoffs.
            </p>
          </div>
        </button>

        <button
          id="role-service-provider"
          type="button"
          onClick={() => {
            setRole("SERVICE_PROVIDER");
            setError(null);
          }}
          className={`text-left p-5 rounded-xl border transition-all space-y-2.5 ${
            role === "SERVICE_PROVIDER"
              ? "bg-surface border-pine ring-1 ring-pine shadow-xs"
              : "bg-surface/70 border-hairline hover:border-border-strong"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-lg bg-brass-soft text-brass flex items-center justify-center">
              <Briefcase className="w-5 h-5" />
            </span>
            {role === "SERVICE_PROVIDER" && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-pine">
                <Check className="w-4 h-4" /> Selected
              </span>
            )}
          </div>
          <div>
            <h2 className="text-base font-semibold text-ink">Canadian Service Provider</h2>
            <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
              Register your firm&apos;s services, match to active properties, request items from peer parties, and auto-route reports.
            </p>
          </div>
        </button>
      </section>

      {/* Sign Up Form */}
      <form onSubmit={handleSubmit} className="arch-card rounded-xl p-6 sm:p-8 space-y-6">
        {/* Account & Contact Section */}
        <div className="space-y-4">
          <div className="border-b border-hairline pb-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-pine">
              01 · Account & Contact Information
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="signup-name" className="block text-xs font-medium text-ink-secondary mb-1">
                Full Name
              </label>
              <input
                id="signup-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={role === "PROJECT_OWNER" ? "e.g., Jordan Chen" : "e.g., Claire Tremblay, AACI"}
                className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
              />
            </div>

            <div>
              <label htmlFor="signup-title" className="block text-xs font-medium text-ink-secondary mb-1">
                Title / Designation
              </label>
              <input
                id="signup-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={role === "PROJECT_OWNER" ? "e.g., VP Acquisitions" : "e.g., Managing Partner"}
                className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
              />
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-xs font-medium text-ink-secondary mb-1">
                Work Email
              </label>
              <input
                id="signup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.ca"
                className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
              />
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-xs font-medium text-ink-secondary mb-1">
                Password (min 6 characters)
              </label>
              <input
                id="signup-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a secure password"
                className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
              />
            </div>

            <div>
              <label htmlFor="signup-org" className="block text-xs font-medium text-ink-secondary mb-1">
                {role === "PROJECT_OWNER"
                  ? "Sponsor / Ownership Company Name"
                  : "Service Provider Firm Name"}
              </label>
              <input
                id="signup-org"
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder={
                  role === "PROJECT_OWNER"
                    ? "e.g., Maplecrest Real Estate Group"
                    : "e.g., Harbourview Valuations Inc."
                }
                className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
              />
            </div>

            <div>
              <label htmlFor="signup-province" className="block text-xs font-medium text-ink-secondary mb-1">
                Primary Province (Canada)
              </label>
              <select
                id="signup-province"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
              >
                {CANADIAN_PROVINCES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Service Provider Onboarding Profile (only when SERVICE_PROVIDER selected) */}
        {role === "SERVICE_PROVIDER" && (
          <div className="space-y-4 pt-2">
            <div className="border-b border-hairline pb-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-brass">
                02 · Services You Provide & Canadian Deal Appetite
              </span>
              <p className="text-xs text-ink-secondary mt-0.5">
                Archeon uses these parameters to score your firm (0–100) and surface matching Canadian projects immediately after sign-up.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="provider-category" className="block text-xs font-medium text-ink-secondary mb-1">
                  Primary Service Discipline
                </label>
                <select
                  id="provider-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
                >
                  {SERVICE_CATEGORY_LIST.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="provider-city" className="block text-xs font-medium text-ink-secondary mb-1">
                  Headquarters City
                </label>
                <input
                  id="provider-city"
                  required
                  value={hqCity}
                  onChange={(e) => setHqCity(e.target.value)}
                  placeholder="e.g., Toronto, Vancouver, Montréal, Calgary"
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="provider-tagline" className="block text-xs font-medium text-ink-secondary mb-1">
                  One-Line Service Positioning
                </label>
                <input
                  id="provider-tagline"
                  required
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g., Lender-compliant AACI commercial appraisals for GTA & BC multifamily and industrial"
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="provider-description" className="block text-xs font-medium text-ink-secondary mb-1">
                  Firm Overview & Capabilities
                </label>
                <textarea
                  id="provider-description"
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your firm's Canadian CRE experience, institutional panels, and execution strengths..."
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-pine"
                />
              </div>

              <div>
                <label htmlFor="provider-min-size" className="block text-xs font-medium text-ink-secondary mb-1">
                  Min Deal Size (CAD)
                </label>
                <input
                  id="provider-min-size"
                  type="number"
                  step={1}
                  value={minDealSize}
                  onChange={(e) => setMinDealSize(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm font-mono text-ink"
                />
              </div>

              <div>
                <label htmlFor="provider-max-size" className="block text-xs font-medium text-ink-secondary mb-1">
                  Max Deal Size (CAD)
                </label>
                <input
                  id="provider-max-size"
                  type="number"
                  step={1}
                  value={maxDealSize}
                  onChange={(e) => setMaxDealSize(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm font-mono text-ink"
                />
              </div>

              <div>
                <label htmlFor="provider-turnaround" className="block text-xs font-medium text-ink-secondary mb-1">
                  Typical Turnaround (Days)
                </label>
                <input
                  id="provider-turnaround"
                  type="number"
                  step={1}
                  min={1}
                  value={typicalTurnaroundDays}
                  onChange={(e) => setTypicalTurnaroundDays(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm font-mono text-ink"
                />
              </div>

              <div>
                <label htmlFor="provider-fee" className="block text-xs font-medium text-ink-secondary mb-1">
                  Indicative Fee / Spread Band
                </label>
                <input
                  id="provider-fee"
                  required
                  value={typicalFeeRange}
                  onChange={(e) => setTypicalFeeRange(e.target.value)}
                  placeholder="e.g., CA$8k – CA$16k fixed or 5Y GoC + 175 bps"
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="provider-creds" className="block text-xs font-medium text-ink-secondary mb-1">
                  Designations, Licenses & Lender Panels (comma-separated)
                </label>
                <input
                  id="provider-creds"
                  value={credentialsText}
                  onChange={(e) => setCredentialsText(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-md border border-hairline bg-canvas text-sm text-ink"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Canadian Provinces Served
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CANADIAN_PROVINCES.map((p) => {
                    const active = regionsServed.includes(p.code);
                    return (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => toggleMulti(regionsServed, p.code, setRegionsServed)}
                        className={`px-2.5 py-1 rounded text-xs font-medium border ${
                          active
                            ? "bg-pine text-white border-pine"
                            : "bg-canvas text-ink-secondary border-hairline"
                        }`}
                      >
                        {p.code}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => toggleMulti(regionsServed, "ALL_CA", setRegionsServed)}
                    className={`px-2.5 py-1 rounded text-xs font-medium border ${
                      regionsServed.includes("ALL_CA")
                        ? "bg-pine text-white border-pine"
                        : "bg-canvas text-ink-secondary border-hairline"
                    }`}
                  >
                    National Canada
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Target Asset Classes
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ASSET_CLASSES.map((a) => {
                    const active = assetClasses.includes(a.value);
                    return (
                      <button
                        key={a.value}
                        type="button"
                        onClick={() => toggleMulti(assetClasses, a.value, setAssetClasses)}
                        className={`px-2.5 py-1 rounded text-xs font-medium border ${
                          active
                            ? "bg-pine text-white border-pine"
                            : "bg-canvas text-ink-secondary border-hairline"
                        }`}
                      >
                        {a.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Optional Secondary Services Also Offered
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SERVICE_CATEGORY_LIST.filter((c) => c.value !== category).map((c) => {
                    const active = secondaryCategories.includes(c.value);
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() =>
                          toggleMulti(secondaryCategories, c.value, setSecondaryCategories)
                        }
                        className={`px-2.5 py-1 rounded text-xs font-medium border ${
                          active
                            ? "bg-pine-soft text-pine border-pine"
                            : "bg-canvas text-ink-secondary border-hairline"
                        }`}
                      >
                        {c.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {error && (
          <p className="text-xs text-[#a63a2b] bg-[#fbeae7] px-3.5 py-2.5 rounded-md border border-[#ecc4be]">
            {error}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-hairline">
          <p className="text-xs text-ink-secondary flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-pine shrink-0" />
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-pine hover:underline">
              Log in here
            </Link>
          </p>

          <button
            type="submit"
            id="signup-submit-btn"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md text-sm font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 transition-colors shadow-xs"
          >
            <span>
              {submitting
                ? "Creating Account..."
                : role === "PROJECT_OWNER"
                  ? "Create Project Owner Account"
                  : "Register Firm & Open Provider Portal"}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto p-10 text-center text-sm text-ink-muted">
          Loading sign-up flow...
        </div>
      }
    >
      <SignupFormContent />
    </Suspense>
  );
}
