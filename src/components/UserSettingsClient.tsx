"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Lock,
  Save,
  Settings,
  ShieldCheck,
  User,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { CompanyHubClient } from "./CompanyHubClient";
import { BillingHubClient } from "./BillingHubClient";
import {
  COMPANY_PERMISSION_META,
  COMPANY_ROLE_PRESETS,
} from "@/lib/company-permissions";

type SettingsTab = "profile" | "company" | "billing";

const PROVINCES = ["ON", "BC", "AB", "QC", "MB", "SK", "NS", "NB", "NL", "PE"];

export function UserSettingsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, setUser, refreshUser } = useAuth();

  const initialTabParam = searchParams.get("tab");
  const resolvedInitialTab: SettingsTab =
    initialTabParam === "company" || initialTabParam === "billing"
      ? initialTabParam
      : "profile";

  const [activeTab, setActiveTab] = useState<SettingsTab>(resolvedInitialTab);

  // Personal profile state
  const [name, setName] = useState(user?.name ?? "");
  const [title, setTitle] = useState(user?.title ?? "");
  const [organizationName, setOrganizationName] = useState(user?.organizationName ?? "");
  const [province, setProvince] = useState(user?.province ?? "ON");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const param = searchParams.get("tab");
    if (param === "company" || param === "billing" || param === "profile") {
      setActiveTab(param);
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setTitle(user.title ?? "");
      setOrganizationName(user.organizationName);
      setProvince(user.province || "ON");
    }
  }, [user]);

  function selectTab(next: SettingsTab) {
    setActiveTab(next);
    router.replace(next === "profile" ? "/settings" : `/settings?tab=${next}`, {
      scroll: false,
    });
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          title,
          organizationName,
          province,
          currentPassword: newPassword ? currentPassword : "",
          newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to update profile.");
      } else {
        if (json.user) setUser(json.user);
        await refreshUser();
        setCurrentPassword("");
        setNewPassword("");
        setFeedback(
          newPassword
            ? "Your profile and password have been updated."
            : "Your personal profile has been saved."
        );
      }
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  const isCompanyManager =
    !user?.company || Boolean(user.company.permissions.canManageCompany);

  const canManageBilling =
    !user?.company || Boolean(user.company.permissions.canManageBilling);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Unified User Settings Header & Tab Bar */}
      <section className="arch-card rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-pine font-semibold">
              <Settings className="w-3.5 h-3.5" />
              User Settings
            </div>
            <h1 className="text-2xl font-semibold text-ink tracking-tight">
              {user ? user.name : "Account & Company Settings"}
            </h1>
            <p className="text-xs text-ink-secondary">
              {user
                ? `${user.email} · ${user.organizationName}`
                : "Manage your personal profile, company profile, employee permissions, and billing."}
            </p>
          </div>

          {user?.company && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="font-mono text-[10px] uppercase px-2.5 py-1 rounded-md bg-pine-soft text-pine font-semibold border border-pine/20">
                {COMPANY_ROLE_PRESETS[user.company.companyRole]?.label ?? user.company.companyRole}
              </span>
              {isCompanyManager && (
                <span className="font-mono text-[10px] uppercase px-2.5 py-1 rounded-md bg-brass-soft text-brass font-semibold">
                  Company Manager
                </span>
              )}
            </div>
          )}
        </div>

        {/* Settings Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-hairline">
          <button
            type="button"
            id="settings-tab-profile"
            onClick={() => selectTab("profile")}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
              activeTab === "profile"
                ? "bg-pine text-white shadow-xs"
                : "bg-canvas text-ink-secondary border border-hairline hover:text-ink hover:border-border-strong"
            }`}
          >
            <User className="w-3.5 h-3.5" />
            My Profile
          </button>

          <button
            type="button"
            id="settings-tab-company"
            onClick={() => selectTab("company")}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
              activeTab === "company"
                ? "bg-pine text-white shadow-xs"
                : "bg-canvas text-ink-secondary border border-hairline hover:text-ink hover:border-border-strong"
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            {isCompanyManager ? "Company Profile & Employees" : "Company & My Permissions"}
          </button>

          <button
            type="button"
            id="settings-tab-billing"
            onClick={() => selectTab("billing")}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
              activeTab === "billing"
                ? "bg-pine text-white shadow-xs"
                : "bg-canvas text-ink-secondary border border-hairline hover:text-ink hover:border-border-strong"
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Billing &amp; Subscription
            {!canManageBilling && (
              <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-subtle text-ink-muted">
                View Only
              </span>
            )}
          </button>
        </div>
      </section>

      {/* TAB 1: MY PROFILE */}
      {activeTab === "profile" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            {!user ? (
              <div className="arch-card rounded-xl p-6 text-center space-y-3">
                <Lock className="w-6 h-6 text-ink-muted mx-auto" />
                <p className="text-sm font-semibold text-ink">Sign in to manage your personal profile</p>
                <p className="text-xs text-ink-secondary">
                  Log in as a Company Admin, Employee, or Service Provider to edit your name, title,
                  and password.
                </p>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                >
                  Sign In
                </Link>
              </div>
            ) : (
              <form
                onSubmit={handleSaveProfile}
                className="arch-card rounded-xl p-5 sm:p-6 space-y-5"
              >
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-ink">Personal Profile</h2>
                  <p className="text-xs text-ink-secondary">
                    Update your display name, job title, province, and account password.
                  </p>
                </div>

                {feedback && (
                  <div className="rounded-lg bg-pine-soft border border-pine/20 px-4 py-2.5 text-xs text-pine flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {feedback}
                  </div>
                )}
                {error && (
                  <div className="rounded-lg bg-[#fdecea] border border-[#a63026]/20 px-4 py-2.5 text-xs text-[#a63026] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-sm text-ink focus:outline-none focus:border-pine"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Work Email
                    </label>
                    <input
                      type="email"
                      disabled
                      value={user.email}
                      className="w-full px-3 py-2 rounded-md bg-subtle border border-hairline text-sm text-ink-muted cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Job Title
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Managing Partner, Development Coordinator"
                      className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-sm text-ink focus:outline-none focus:border-pine"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Province
                    </label>
                    <select
                      value={province}
                      onChange={(e) => setProvince(e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-sm text-ink focus:outline-none focus:border-pine"
                    >
                      {PROVINCES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Organization / Firm Name
                    </label>
                    <input
                      type="text"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-sm text-ink focus:outline-none focus:border-pine"
                    />
                  </div>
                </div>

                {/* Optional Password Update */}
                <div className="pt-4 border-t border-hairline space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <KeyRound className="w-3.5 h-3.5 text-pine" />
                    Change Password (Optional)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-ink-secondary mb-1">
                        Current Password
                      </label>
                      <input
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter current password"
                        className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-sm text-ink focus:outline-none focus:border-pine"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-ink-secondary mb-1">
                        New Password
                      </label>
                      <input
                        type="password"
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min. 6 characters"
                        className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-sm text-ink focus:outline-none focus:border-pine"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50 shadow-xs"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingProfile ? "Saving Profile..." : "Save Profile"}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Right Rail: My Company Role & Permissions Summary */}
          <div className="space-y-4">
            <div className="arch-card rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">My Access &amp; Permissions</h3>
                {isCompanyManager && (
                  <button
                    type="button"
                    onClick={() => selectTab("company")}
                    className="text-[11px] font-semibold text-pine hover:underline"
                  >
                    Manage Company →
                  </button>
                )}
              </div>

              {user?.company ? (
                <>
                  <p className="text-xs text-ink-secondary">
                    Company: <strong className="text-ink">{user.company.name}</strong>
                    {user.company.department ? ` · ${user.company.department}` : ""}
                  </p>
                  <div className="space-y-1.5 pt-1">
                    {COMPANY_PERMISSION_META.map((perm) => {
                      const allowed = user.company?.permissions[perm.key];
                      return (
                        <div
                          key={perm.key}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border text-xs ${
                            allowed
                              ? "bg-pine-soft/60 border-pine/20 text-pine"
                              : "bg-canvas border-hairline text-ink-muted"
                          }`}
                        >
                          <span className="font-medium">{perm.label}</span>
                          {allowed ? (
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Lock className="w-3 h-3 shrink-0" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="space-y-2 text-xs text-ink-secondary">
                  <p>
                    Open the <strong>Company Profile &amp; Employees</strong> tab to manage your
                    company profile, invite employees, and configure granular permissions.
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTab("company")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    Open Company Profile
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COMPANY PROFILE & EMPLOYEES */}
      {activeTab === "company" && <CompanyHubClient embedded />}

      {/* TAB 3: BILLING & SUBSCRIPTION */}
      {activeTab === "billing" && (
        <div className="-mx-4 sm:-mx-6 lg:-mx-8">
          <BillingHubClient />
        </div>
      )}
    </div>
  );
}
