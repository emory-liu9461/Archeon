"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Ban,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Lock,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  COMPANY_PERMISSION_META,
  COMPANY_ROLE_LIST,
  COMPANY_ROLE_PRESETS,
  getPresetPermissions,
  type CompanyPermissionKey,
  type CompanyPermissions,
  type CompanyRole,
} from "@/lib/company-permissions";

interface CompanyMember {
  id: string;
  userId: string;
  email: string;
  name: string;
  title: string | null;
  accountRole: string;
  companyRole: CompanyRole;
  department: string | null;
  status: "ACTIVE" | "SUSPENDED";
  permissions: CompanyPermissions;
  createdAt: string;
}

interface CompanyPayload {
  company: {
    id: string;
    name: string;
    companyType: string;
    province: string;
    billingEmail: string | null;
    createdAt: string;
  };
  currentMembership: CompanyMember | null;
  members: CompanyMember[];
}

const PROVINCES = ["ON", "BC", "AB", "QC", "MB", "SK", "NS", "NB", "NL", "PE"];

export function CompanyHubClient({ embedded = false }: { embedded?: boolean } = {}) {
  const [data, setData] = useState<CompanyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Company profile edit
  const [editingCompany, setEditingCompany] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [companyProvince, setCompanyProvince] = useState("ON");
  const [companyBillingEmail, setCompanyBillingEmail] = useState("");

  // Add employee form
  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [empName, setEmpName] = useState("");
  const [empEmail, setEmpEmail] = useState("");
  const [empPassword, setEmpPassword] = useState("archeon2026");
  const [empTitle, setEmpTitle] = useState("");
  const [empDepartment, setEmpDepartment] = useState("");
  const [empRole, setEmpRole] = useState<CompanyRole>("PROJECT_COORDINATOR");
  const [empPermissions, setEmpPermissions] = useState<CompanyPermissions>(
    getPresetPermissions("PROJECT_COORDINATOR")
  );

  const loadCompany = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/company", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load company settings.");
      } else {
        setData(json);
        setCompanyName(json.company?.name ?? "");
        setCompanyProvince(json.company?.province ?? "ON");
        setCompanyBillingEmail(json.company?.billingEmail ?? "");
      }
    } catch {
      setError("Network error while loading company settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCompany();
  }, [loadCompany]);

  async function postCompany(payload: Record<string, unknown>, successMsg: string, key = "global") {
    setBusyId(key);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Update failed.");
        return false;
      }
      setData({
        company: json.company,
        currentMembership: json.currentMembership,
        members: json.members,
      });
      setFeedback(successMsg);
      return true;
    } catch {
      setError("Network error while updating company settings.");
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveCompany(e: React.FormEvent) {
    e.preventDefault();
    const ok = await postCompany(
      {
        action: "update_company",
        name: companyName,
        province: companyProvince,
        billingEmail: companyBillingEmail,
      },
      "Company profile updated.",
      "company_profile"
    );
    if (ok) setEditingCompany(false);
  }

  async function handleAddEmployee(e: React.FormEvent) {
    e.preventDefault();
    const ok = await postCompany(
      {
        action: "add_employee",
        name: empName,
        email: empEmail,
        password: empPassword,
        title: empTitle,
        department: empDepartment,
        companyRole: empRole,
        permissions: empPermissions,
      },
      `Employee login created for ${empName} (${empEmail}). They can now sign in on the Login page.`,
      "add_employee"
    );
    if (ok) {
      setShowAddEmployee(false);
      setEmpName("");
      setEmpEmail("");
      setEmpPassword("archeon2026");
      setEmpTitle("");
      setEmpDepartment("");
      setEmpRole("PROJECT_COORDINATOR");
      setEmpPermissions(getPresetPermissions("PROJECT_COORDINATOR"));
    }
  }

  async function handleTogglePermission(
    member: CompanyMember,
    key: CompanyPermissionKey
  ) {
    const nextValue = !member.permissions[key];
    await postCompany(
      {
        action: "update_member",
        membershipId: member.id,
        permissions: { [key]: nextValue },
      },
      `Updated "${COMPANY_PERMISSION_META.find((p) => p.key === key)?.label}" for ${member.name}.`,
      `${member.id}:${key}`
    );
  }

  async function handleRoleChange(member: CompanyMember, nextRole: CompanyRole) {
    await postCompany(
      {
        action: "update_member",
        membershipId: member.id,
        companyRole: nextRole,
        applyRolePreset: true,
      },
      `Updated ${member.name}'s role to ${COMPANY_ROLE_PRESETS[nextRole].label} and applied preset permissions.`,
      `${member.id}:role`
    );
  }

  async function handleToggleStatus(member: CompanyMember) {
    const nextStatus = member.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    await postCompany(
      {
        action: "update_member",
        membershipId: member.id,
        status: nextStatus,
      },
      nextStatus === "SUSPENDED"
        ? `Suspended ${member.name}'s login access.`
        : `Reactivated ${member.name}'s login access.`,
      `${member.id}:status`
    );
  }

  async function handleRemoveMember(member: CompanyMember) {
    await postCompany(
      {
        action: "remove_member",
        membershipId: member.id,
      },
      `Removed ${member.name} from ${data?.company.name}.`,
      `${member.id}:remove`
    );
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center text-sm text-ink-muted">
        Loading Company &amp; Employee Permissions...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="arch-card rounded-xl p-6 text-center space-y-3">
          <AlertCircle className="w-6 h-6 text-[#a63026] mx-auto" />
          <p className="text-sm font-medium text-ink">{error || "Unable to load company."}</p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const canManage = Boolean(data.currentMembership?.permissions.canManageCompany);
  const activeCount = data.members.filter((m) => m.status === "ACTIVE").length;
  const adminCount = data.members.filter(
    (m) => m.status === "ACTIVE" && m.permissions.canManageCompany
  ).length;

  return (
    <div
      className={
        embedded
          ? "space-y-6"
          : "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6"
      }
    >
      {/* Top Company Header */}
      <section className="arch-card rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-pine font-semibold">
                <Building2 className="w-3.5 h-3.5" />
                Company Management &amp; Employee Access Control
              </span>
              <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-pine-soft text-pine font-semibold">
                {data.company.companyType === "SERVICE_PROVIDER_FIRM"
                  ? "Service Provider Firm"
                  : "Owner / Sponsor Company"}
              </span>
            </div>
            <h1 className="text-2xl font-semibold text-ink tracking-tight">{data.company.name}</h1>
            <p className="text-xs text-ink-secondary max-w-2xl leading-relaxed">
              Manage your company&apos;s employee logins, assign role presets, and toggle granular
              permissions for Data Room access, financials, consultant RFPs, billing, and phase-gate
              sign-offs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => setEditingCompany((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-pine"
                >
                  {editingCompany ? "Close Profile" : "Edit Company"}
                </button>
                <button
                  type="button"
                  id="add-employee-btn"
                  onClick={() => setShowAddEmployee((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover shadow-xs"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {showAddEmployee ? "Close Form" : "Add Employee Login"}
                </button>
              </>
            )}
            <Link
              href="/billing"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-surface border border-hairline text-ink-secondary hover:text-pine hover:border-pine"
            >
              <CreditCard className="w-3.5 h-3.5 text-pine" />
              Billing &amp; Plan
            </Link>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-hairline">
          <div className="rounded-lg bg-canvas border border-hairline p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Active Employees
            </p>
            <p className="text-lg font-semibold text-ink mt-0.5">
              {activeCount}{" "}
              <span className="text-xs font-normal text-ink-muted">
                / {data.members.length} total
              </span>
            </p>
          </div>
          <div className="rounded-lg bg-canvas border border-hairline p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Company Admins
            </p>
            <p className="text-lg font-semibold text-pine mt-0.5">{adminCount}</p>
          </div>
          <div className="rounded-lg bg-canvas border border-hairline p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Your Role
            </p>
            <p className="text-sm font-semibold text-ink mt-1 truncate">
              {data.currentMembership
                ? COMPANY_ROLE_PRESETS[data.currentMembership.companyRole]?.label ??
                  data.currentMembership.companyRole
                : "Member"}
            </p>
          </div>
          <div className="rounded-lg bg-canvas border border-hairline p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted">
              Jurisdiction · Billing
            </p>
            <p className="text-xs font-medium text-ink mt-1 truncate">
              {data.company.province}, Canada · {data.company.billingEmail || "Not set"}
            </p>
          </div>
        </div>

        {/* Edit Company Profile Form */}
        {editingCompany && canManage && (
          <form
            onSubmit={handleSaveCompany}
            className="rounded-lg bg-canvas border border-hairline p-4 space-y-3"
          >
            <p className="text-xs font-semibold text-ink">Company Profile</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Headquarters Province
                </label>
                <select
                  value={companyProvince}
                  onChange={(e) => setCompanyProvince(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                >
                  {PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Billing Contact Email
                </label>
                <input
                  type="email"
                  value={companyBillingEmail}
                  onChange={(e) => setCompanyBillingEmail(e.target.value)}
                  placeholder="billing@company.ca"
                  className="w-full px-3 py-2 rounded-md bg-surface border border-hairline text-xs text-ink"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCompany(false)}
                className="px-3 py-1.5 rounded-md text-xs bg-surface border border-hairline text-ink-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === "company_profile"}
                className="px-4 py-1.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
              >
                {busyId === "company_profile" ? "Saving..." : "Save Company"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Non-admin read-only notice */}
      {!canManage && (
        <div className="rounded-lg bg-brass-soft/60 border border-brass/30 px-4 py-3 text-xs text-ink flex items-center gap-2">
          <Lock className="w-4 h-4 text-brass shrink-0" />
          <span>
            You are viewing this company as{" "}
            <strong>
              {data.currentMembership
                ? COMPANY_ROLE_PRESETS[data.currentMembership.companyRole]?.label
                : "an employee"}
            </strong>
            . Only a <strong>Company Admin</strong> (with &ldquo;Manage Company &amp;
            Employees&rdquo; permission) can add employees or modify permission toggles.
          </span>
        </div>
      )}

      {/* Feedback / Error */}
      {feedback && (
        <div className="rounded-lg bg-pine-soft border border-pine/20 px-4 py-2.5 text-xs text-pine flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-[#fdecea] border border-[#a63026]/20 px-4 py-2.5 text-xs text-[#a63026] flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => setError(null)} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Add Employee Form */}
      {showAddEmployee && canManage && (
        <form
          onSubmit={handleAddEmployee}
          className="arch-card rounded-xl p-5 sm:p-6 space-y-4 border-pine/30"
        >
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-pine" />
                Create Employee Account &amp; Set Permissions
              </h2>
              <p className="text-xs text-ink-secondary">
                New employees receive their own login credentials and can sign in immediately on{" "}
                <span className="font-mono text-ink">/login</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddEmployee(false)}
              className="p-1 text-ink-muted hover:text-ink"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                placeholder="e.g. Jordan Patel"
                className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Work Email (Login) *
              </label>
              <input
                type="email"
                required
                value={empEmail}
                onChange={(e) => setEmpEmail(e.target.value)}
                placeholder="jordan@company.ca"
                className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Initial Login Password *
              </label>
              <input
                type="text"
                required
                minLength={6}
                value={empPassword}
                onChange={(e) => setEmpPassword(e.target.value)}
                placeholder="Min. 6 characters"
                className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-xs font-mono text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Job Title
              </label>
              <input
                type="text"
                value={empTitle}
                onChange={(e) => setEmpTitle(e.target.value)}
                placeholder="e.g. Asset Manager / Analyst"
                className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Department
              </label>
              <input
                type="text"
                value={empDepartment}
                onChange={(e) => setEmpDepartment(e.target.value)}
                placeholder="e.g. Acquisitions, Development, Finance"
                className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                Role Preset
              </label>
              <select
                value={empRole}
                onChange={(e) => {
                  const next = e.target.value as CompanyRole;
                  setEmpRole(next);
                  setEmpPermissions(getPresetPermissions(next));
                }}
                className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-xs text-ink"
              >
                {COMPANY_ROLE_LIST.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-hairline">
            <p className="text-xs font-semibold text-ink">
              Customize Permissions for This Employee
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {COMPANY_PERMISSION_META.map((perm) => {
                const enabled = empPermissions[perm.key];
                return (
                  <button
                    key={perm.key}
                    type="button"
                    onClick={() =>
                      setEmpPermissions((prev) => ({
                        ...prev,
                        [perm.key]: !prev[perm.key],
                      }))
                    }
                    className={`p-2.5 rounded-lg border text-left transition-colors flex items-start gap-2 ${
                      enabled
                        ? "bg-pine-soft/70 border-pine/40 text-ink"
                        : "bg-canvas border-hairline text-ink-muted hover:text-ink"
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                        enabled
                          ? "bg-pine text-white"
                          : "bg-surface border border-hairline"
                      }`}
                    >
                      {enabled && <Check className="w-3 h-3" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold leading-tight">{perm.shortLabel}</p>
                      <p className="text-[10px] text-ink-muted leading-snug mt-0.5">
                        {perm.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddEmployee(false)}
              className="px-3 py-2 rounded-md text-xs bg-surface border border-hairline text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyId === "add_employee"}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {busyId === "add_employee" ? "Creating Account..." : "Create Employee Login"}
            </button>
          </div>
        </form>
      )}

      {/* Employee Directory & Granular Permissions Matrix */}
      <section className="arch-card rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-hairline bg-subtle/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-pine" />
            <h2 className="text-sm font-semibold text-ink">
              Company Employees &amp; Permission Controls ({data.members.length})
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-ink-muted">
            <KeyRound className="w-3.5 h-3.5 text-brass" />
            Click any permission pill to grant or revoke access immediately
          </span>
        </div>

        <div className="divide-y divide-hairline">
          {data.members.map((member) => {
            const isSelf = member.userId === data.currentMembership?.userId;
            const roleMeta = COMPANY_ROLE_PRESETS[member.companyRole];
            const enabledCount = COMPANY_PERMISSION_META.filter(
              (p) => member.permissions[p.key]
            ).length;

            return (
              <div
                key={member.id}
                className={`p-5 space-y-3.5 ${
                  member.status === "SUSPENDED" ? "bg-[#fdecea]/25" : "bg-surface"
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ink">{member.name}</p>
                      {isSelf && (
                        <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-pine text-white font-semibold">
                          You
                        </span>
                      )}
                      <span
                        className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded font-semibold ${
                          member.status === "ACTIVE"
                            ? "bg-pine-soft text-pine"
                            : "bg-[#fdecea] text-[#a63026]"
                        }`}
                      >
                        {member.status === "ACTIVE" ? "Active Login" : "Suspended"}
                      </span>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-subtle text-ink-secondary border border-hairline">
                        {enabledCount}/{COMPANY_PERMISSION_META.length} permissions
                      </span>
                    </div>
                    <p className="text-xs text-ink-secondary">
                      <span className="font-mono text-ink">{member.email}</span>
                      {member.title && ` · ${member.title}`}
                      {member.department && ` · ${member.department}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canManage ? (
                      <>
                        <select
                          aria-label={`Role for ${member.name}`}
                          value={member.companyRole}
                          disabled={busyId === `${member.id}:role`}
                          onChange={(e) =>
                            handleRoleChange(member, e.target.value as CompanyRole)
                          }
                          className="text-xs font-medium px-2.5 py-1.5 rounded-md bg-canvas border border-hairline text-ink cursor-pointer"
                        >
                          {COMPANY_ROLE_LIST.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>

                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === `${member.id}:status`}
                              onClick={() => handleToggleStatus(member)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                                member.status === "ACTIVE"
                                  ? "bg-surface border-hairline text-ink-secondary hover:border-[#a63026] hover:text-[#a63026]"
                                  : "bg-pine-soft border-pine/30 text-pine hover:bg-pine hover:text-white"
                              }`}
                            >
                              {member.status === "ACTIVE" ? (
                                <>
                                  <Ban className="w-3.5 h-3.5" />
                                  Suspend
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-3.5 h-3.5" />
                                  Reactivate
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === `${member.id}:remove`}
                              onClick={() => handleRemoveMember(member)}
                              title={`Remove ${member.name} from company`}
                              className="p-1.5 rounded-md text-ink-muted hover:text-[#a63026] hover:bg-[#fdecea] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-canvas border border-hairline text-ink">
                        <Shield className="w-3.5 h-3.5 text-pine" />
                        {roleMeta?.label ?? member.companyRole}
                      </span>
                    )}
                  </div>
                </div>

                {/* Granular Permission Pills */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                  {COMPANY_PERMISSION_META.map((perm) => {
                    const enabled = member.permissions[perm.key];
                    const isSavingThis = busyId === `${member.id}:${perm.key}`;
                    return (
                      <button
                        key={perm.key}
                        type="button"
                        disabled={!canManage || isSavingThis}
                        title={`${perm.label}: ${perm.description}`}
                        onClick={() => canManage && handleTogglePermission(member, perm.key)}
                        className={`px-2.5 py-2 rounded-lg border text-left transition-all flex items-center gap-1.5 ${
                          enabled
                            ? "bg-pine-soft/70 border-pine/30 text-pine"
                            : "bg-canvas border-hairline text-ink-muted"
                        } ${
                          canManage
                            ? "cursor-pointer hover:border-pine"
                            : "cursor-default opacity-85"
                        }`}
                      >
                        {enabled ? (
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-pine" />
                        ) : (
                          <Lock className="w-3 h-3 shrink-0 text-ink-muted/70" />
                        )}
                        <span className="text-[11px] font-medium truncate">
                          {isSavingThis ? "..." : perm.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
