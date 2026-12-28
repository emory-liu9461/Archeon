export type CompanyRole =
  | "COMPANY_ADMIN"
  | "MANAGER"
  | "PROJECT_COORDINATOR"
  | "ANALYST"
  | "VIEWER";

export interface CompanyPermissions {
  canManageCompany: boolean;
  canManageBilling: boolean;
  canCreateProjects: boolean;
  canEditProjects: boolean;
  canManageDataRoom: boolean;
  canViewFinancials: boolean;
  canManageConsultants: boolean;
  canApproveSignOffs: boolean;
}

export type CompanyPermissionKey = keyof CompanyPermissions;

export const COMPANY_PERMISSION_META: {
  key: CompanyPermissionKey;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    key: "canManageCompany",
    label: "Manage Company & Employees",
    shortLabel: "Team Admin",
    description: "Add/remove employees, suspend accounts, and edit team permissions.",
  },
  {
    key: "canManageBilling",
    label: "Billing & Subscriptions",
    shortLabel: "Billing",
    description: "Manage owner subscription tiers, invoices, and intro fee ledger.",
  },
  {
    key: "canCreateProjects",
    label: "Create Properties / Projects",
    shortLabel: "Add Projects",
    description: "Add new land developments, value-add assets, or properties to the portfolio.",
  },
  {
    key: "canEditProjects",
    label: "Edit Projects & Workflows",
    shortLabel: "Edit Workflows",
    description: "Update project statistics, development phases, milestones, and closing checklists.",
  },
  {
    key: "canManageDataRoom",
    label: "Data Room & Cloud Drive",
    shortLabel: "Data Room",
    description: "Upload/version files, link Google Drive / OneDrive, and export external packages.",
  },
  {
    key: "canViewFinancials",
    label: "View Financials & Guarantors",
    shortLabel: "Financials",
    description: "View capital stack, NOI, construction budgets, rent rolls, and guarantor net worth.",
  },
  {
    key: "canManageConsultants",
    label: "Consultants, RFPs & Bids",
    shortLabel: "Consultants",
    description: "Invite service providers, issue RFPs, review quotes, and award consultant bids.",
  },
  {
    key: "canApproveSignOffs",
    label: "Approve Sign-Offs & Draws",
    shortLabel: "Sign-Offs",
    description: "Approve phase-gate sign-offs, lender progress draws, and high-value change orders.",
  },
];

export const COMPANY_ROLE_PRESETS: Record<
  CompanyRole,
  {
    value: CompanyRole;
    label: string;
    description: string;
    permissions: CompanyPermissions;
  }
> = {
  COMPANY_ADMIN: {
    value: "COMPANY_ADMIN",
    label: "Company Admin",
    description: "Full control over company settings, employees, billing, projects, and sign-offs.",
    permissions: {
      canManageCompany: true,
      canManageBilling: true,
      canCreateProjects: true,
      canEditProjects: true,
      canManageDataRoom: true,
      canViewFinancials: true,
      canManageConsultants: true,
      canApproveSignOffs: true,
    },
  },
  MANAGER: {
    value: "MANAGER",
    label: "Director / Asset Manager",
    description: "Manages projects, data rooms, consultants, and approvals without billing or admin.",
    permissions: {
      canManageCompany: false,
      canManageBilling: false,
      canCreateProjects: true,
      canEditProjects: true,
      canManageDataRoom: true,
      canViewFinancials: true,
      canManageConsultants: true,
      canApproveSignOffs: true,
    },
  },
  PROJECT_COORDINATOR: {
    value: "PROJECT_COORDINATOR",
    label: "Development / Project Coordinator",
    description: "Coordinates phases, uploads Data Room files, and works with consultants.",
    permissions: {
      canManageCompany: false,
      canManageBilling: false,
      canCreateProjects: false,
      canEditProjects: true,
      canManageDataRoom: true,
      canViewFinancials: false,
      canManageConsultants: true,
      canApproveSignOffs: false,
    },
  },
  ANALYST: {
    value: "ANALYST",
    label: "Financial / Acquisitions Analyst",
    description: "Views financials and edits pro forma / project stats without consultant or sign-off authority.",
    permissions: {
      canManageCompany: false,
      canManageBilling: false,
      canCreateProjects: false,
      canEditProjects: true,
      canManageDataRoom: true,
      canViewFinancials: true,
      canManageConsultants: false,
      canApproveSignOffs: false,
    },
  },
  VIEWER: {
    value: "VIEWER",
    label: "Read-Only Viewer",
    description: "Read-only access to assigned portfolio information without editing or financial privileges.",
    permissions: {
      canManageCompany: false,
      canManageBilling: false,
      canCreateProjects: false,
      canEditProjects: false,
      canManageDataRoom: false,
      canViewFinancials: false,
      canManageConsultants: false,
      canApproveSignOffs: false,
    },
  },
};

export const COMPANY_ROLE_LIST = Object.values(COMPANY_ROLE_PRESETS);

export function getPresetPermissions(role: string): CompanyPermissions {
  const preset = COMPANY_ROLE_PRESETS[role as CompanyRole];
  return preset ? { ...preset.permissions } : { ...COMPANY_ROLE_PRESETS.ANALYST.permissions };
}

export function extractPermissions(record: {
  canManageCompany: boolean;
  canManageBilling: boolean;
  canCreateProjects: boolean;
  canEditProjects: boolean;
  canManageDataRoom: boolean;
  canViewFinancials: boolean;
  canManageConsultants: boolean;
  canApproveSignOffs: boolean;
}): CompanyPermissions {
  return {
    canManageCompany: record.canManageCompany,
    canManageBilling: record.canManageBilling,
    canCreateProjects: record.canCreateProjects,
    canEditProjects: record.canEditProjects,
    canManageDataRoom: record.canManageDataRoom,
    canViewFinancials: record.canViewFinancials,
    canManageConsultants: record.canManageConsultants,
    canApproveSignOffs: record.canApproveSignOffs,
  };
}
