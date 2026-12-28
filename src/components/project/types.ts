export interface SerializedProvider {
  id: string;
  name: string;
  slug: string;
  category: string;
  secondaryCategories: string;
  tagline: string;
  description: string;
  contactName: string;
  contactTitle: string;
  contactEmail: string;
  hqCity: string;
  hqRegion: string;
  country: string;
  regionsServed: string;
  assetClasses: string;
  dealTypes: string;
  minDealSize: number;
  maxDealSize: number;
  typicalTurnaroundDays: number;
  typicalFeeRange: string;
  credentials: string;
  verified: boolean;
  rating: number;
  completedDeals: number;
  availability: string;
  yearsInBusiness: number;
}

export interface SerializedInvitation {
  id: string;
  requirementId: string;
  providerId: string;
  status: string;
  message: string | null;
  matchScore: number;
  createdAt: string;
  provider: SerializedProvider;
}

export interface SerializedBid {
  id: string;
  requirementId: string;
  providerId: string;
  status: string;
  summary: string;
  leadContact: string;
  turnaroundDays: number;
  feeAmount: number | null;
  feeType: string | null;
  retainerAmount: number | null;
  deliverables: string | null;
  loanAmount: number | null;
  ltvPercent: number | null;
  interestRate: number | null;
  rateType: string | null;
  rateSpread: string | null;
  termYears: number | null;
  amortizationYears: number | null;
  originationFeePct: number | null;
  recourse: string | null;
  prepayment: string | null;
  assumptions: string | null;
  createdAt: string;
  provider: SerializedProvider;
}

export interface SerializedRequirement {
  id: string;
  projectId: string;
  category: string;
  title: string;
  priority: string;
  status: string;
  scopeSummary: string;
  targetBudget: number | null;
  dueDate: string | null;
  awardedBidId: string | null;
  assignedFirmName?: string | null;
  assignedContactName?: string | null;
  assignedContactEmail?: string | null;
  assignedDeliverables?: string | null;
  neededInputsNote?: string | null;
  consultantProgress?: string;
  providerRequestedChecklist?: string | null;
  invitations: SerializedInvitation[];
  bids: SerializedBid[];
}

export interface SerializedMilestone {
  id: string;
  projectId: string;
  requirementId: string | null;
  title: string;
  phase: string;
  ownerName: string;
  status: string;
  dueDate: string;
  notes: string | null;
}

export interface SerializedDealNote {
  id: string;
  projectId: string;
  authorName: string;
  authorRole: string;
  content: string;
  createdAt: string;
}

export interface SerializedProjectDocument {
  id: string;
  projectId: string;
  docType: string;
  title: string;
  status: string;
  summaryData: string;
  fileName: string | null;
  fileUrl: string | null;
  relevantCategories: string;
  shareWithInvited: boolean;
  accessScope: string;
  allowDownload: boolean;
  allowInterPartyForward: boolean;
  uploadedBy: string | null;
  uploadedByRole: string;
  sourceCategory: string | null;
  autoRoutedTo: string;
  versionNumber?: number;
  latestChangeNote?: string | null;
  expiresAt?: string | null;
  storageProvider?: string;
  externalFileId?: string | null;
  externalWebUrl?: string | null;
  externalFolderPath?: string | null;
  versions?: SerializedDocumentVersion[];
  approvals?: SerializedDocumentApproval[];
  createdAt: string;
  updatedAt: string;
}

export interface SerializedDocumentVersion {
  id: string;
  documentId: string;
  versionNumber: number;
  fileName: string | null;
  fileUrl: string | null;
  summaryData: string;
  changeNote: string | null;
  uploadedBy: string | null;
  uploadedByRole: string;
  createdAt: string;
}

export interface SerializedInterPartyRequest {
  id: string;
  projectId: string;
  requestType: string;
  fromRole: string;
  fromCategory: string | null;
  fromName: string;
  fromProviderId: string | null;
  toRole: string;
  toCategory: string | null;
  toName: string;
  toProviderId: string | null;
  subject: string;
  details: string;
  requestedDocType: string | null;
  status: string;
  responseNote: string | null;
  linkedDocumentId: string | null;
  autoRoutedCategories: string;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedPortfolioRecord {
  id: string;
  projectId: string;
  recordType: string; // LEASE | OPERATING_BILL
  title: string;
  counterparty: string;
  amountMonthly: number | null;
  amountAnnual: number | null;
  areaSqFt: number | null;
  startDate: string | null;
  endDate: string | null;
  optionNoticeDays?: number | null;
  escalationPct?: number | null;
  recoveryType?: string | null;
  status: string;
  fileName: string | null;
  fileUrl: string | null;
  uploadedBy: string;
  uploadedByRole: string;
  sharedWithCategories: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedAccessRequest {
  id: string;
  projectId: string;
  providerId: string | null;
  requesterName: string;
  requesterFirm: string;
  requesterRole: string | null;
  requesterEmail: string | null;
  message: string | null;
  ndaAccepted: boolean;
  status: string; // PENDING | APPROVED | DECLINED
  grantedLevel: string; // INFO_APPROVED | FULL_DATA
  ownerNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedGuarantorProfile {
  id: string;
  fullName: string;
  title: string | null;
  organizationName: string;
  email: string | null;
  phone: string | null;
  city: string;
  province: string;
  residencyStatus: string;
  entityRole: string;
  netWorth: number;
  liquidAssets: number;
  realEstateEquity: number | null;
  contingentLiabilities: number | null;
  annualIncome: number | null;
  creditScoreBand: string;
  existingPropertiesCount: number | null;
  aumManaged: number | null;
  yearsCreExperience: number | null;
  bio: string | null;
  pfsFileName: string | null;
  pfsFileUrl: string | null;
  pfsUpdatedAt: string | null;
  noaFileName: string | null;
  noaFileUrl: string | null;
  sreoFileName: string | null;
  sreoFileUrl: string | null;
  idKycVerified: boolean;
  bankruptcyOrDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedProjectGuarantor {
  id: string;
  projectId: string;
  guarantorId: string;
  guaranteeType: string;
  guaranteePct: number | null;
  shareWithLenders: boolean;
  createdAt: string;
  guarantor: SerializedGuarantorProfile;
}

export interface SerializedProject {
  id: string;
  code: string;
  name: string;
  sponsorName: string;
  sponsorContact: string;
  propertyManagerName: string | null;
  propertyManagerContact: string | null;
  propertyManagerEmail: string | null;
  developmentManagementMode?: string;
  developmentManagerName?: string | null;
  developmentManagerContact?: string | null;
  developmentManagerEmail?: string | null;
  allowDmUploads?: boolean;
  developmentPhase?: string;
  partyVisibilityMode: string;
  allowInterPartyContact: boolean;
  allowCrossProviderRequests: boolean;
  allowPmUploads: boolean;
  autoRouteDeliverables: boolean;
  defaultFileAccess: string;
  marketDisclosureLevel?: string;
  showOwnerNameToMarket?: boolean;
  showProjectNameToMarket?: boolean;
  showAddressToMarket?: boolean;
  showDetailedStatsToMarket?: boolean;
  infoRequestUnlockLevel?: string;
  dealType: string;
  assetClass: string;
  propertyCategory: string;
  status: string;
  closingPhase?: string;
  address: string;
  city: string;
  region: string;
  country: string;
  currency: string;
  purchasePrice: number;
  loanAmount: number;
  squareFeet: number;
  lotAreaSqFt: number | null;
  storeys: number | null;
  zoningCode: string | null;
  units: number | null;
  inPlaceNoi: number | null;
  occupancyPct: number | null;
  waltYears: number | null;
  statsVerifiedFromDocs: boolean;
  capitalStackMode?: string;
  seniorDebtAmount?: number | null;
  seniorDebtRate?: number | null;
  mezzanineDebtAmount?: number | null;
  preferredEquityAmount?: number | null;
  sponsorEquityAmount?: number | null;
  projectedGrossIncome?: number | null;
  vacancyRatePct?: number | null;
  projectedOperatingExpenses?: number | null;
  projectedNoi?: number | null;
  exitCapRatePct?: number | null;
  landAcquisitionCost?: number | null;
  hardCosts?: number | null;
  softCosts?: number | null;
  financingCarryCosts?: number | null;
  contingencyAmount?: number | null;
  statisticsDetail?: string | null;
  statsAutoApply?: boolean;
  targetCloseDate: string;
  description: string;
  specialFlags: string;
  imageUrl: string | null;
  requirements: SerializedRequirement[];
  milestones: SerializedMilestone[];
  notes: SerializedDealNote[];
  documents: SerializedProjectDocument[];
  interPartyRequests: SerializedInterPartyRequest[];
  portfolioRecords: SerializedPortfolioRecord[];
  accessRequests?: SerializedAccessRequest[];
  projectGuarantors?: SerializedProjectGuarantor[];
  externalSharePackages?: SerializedExternalSharePackage[];
  developmentWorkItems?: SerializedDevelopmentWorkItem[];
  phaseGateSignOffs?: SerializedPhaseGateSignOff[];
  constructionDraws?: SerializedConstructionDraw[];
  changeOrders?: SerializedChangeOrder[];
  rfiSubmittals?: SerializedRfiSubmittal[];
  closingConditions?: SerializedClosingCondition[];
  capexProjects?: SerializedCapexProject[];
  documentApprovals?: SerializedDocumentApproval[];
  lifecycleSteps?: SerializedProjectLifecycleStep[];
  cloudConnections?: SerializedCloudStorageConnection[];
}

export interface SerializedCloudStorageConnection {
  id: string;
  projectId: string;
  provider: string;
  accountEmail: string;
  folderId: string;
  folderName: string;
  folderPath: string;
  storageMode: string;
  status: string;
  autoReadStats: boolean;
  syncedFileCount: number;
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedProjectLifecycleStep {
  id: string;
  projectId: string;
  stage: string;
  title: string;
  category: string;
  ownerRole: string;
  status: string;
  dueDate: string | null;
  completedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedPhaseGateSignOff {
  id: string;
  projectId: string;
  fromPhase: string;
  toPhase: string;
  signedByName: string;
  signedByRole: string;
  lenderCoSign: string | null;
  snapshotDocCount: number;
  approvedItemCnt: number;
  notes: string | null;
  signedAt: string;
}

export interface SerializedConstructionDraw {
  id: string;
  projectId: string;
  drawNumber: number;
  title: string;
  periodLabel: string;
  grossClaimAmount: number;
  holdbackPct: number;
  holdbackAmount: number;
  netAdvanceAmount: number;
  costToComplete: number | null;
  status: string;
  pqsCertifier: string | null;
  gcInvoiceRef: string | null;
  titleSubSearchRef: string | null;
  linkedDocumentIds: string;
  externalShareToken: string | null;
  submittedAt: string | null;
  fundedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedChangeOrder {
  id: string;
  projectId: string;
  coNumber: string;
  title: string;
  contractorName: string;
  amount: number;
  thresholdLimit: number;
  requiresOwnerSignOff: boolean;
  status: string;
  approvedBy: string | null;
  approvedByRole: string | null;
  approvedAt: string | null;
  appliedToBudget: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedRfiSubmittal {
  id: string;
  projectId: string;
  rfiNumber: string;
  kind: string;
  title: string;
  assignedCategory: string;
  assignedPartyName: string | null;
  slaBusinessDays: number;
  dueDate: string;
  status: string;
  question: string;
  responseText: string | null;
  respondedBy: string | null;
  respondedAt: string | null;
  linkedDocumentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedClosingCondition {
  id: string;
  projectId: string;
  code: string;
  title: string;
  category: string;
  responsibleRole: string;
  status: string;
  blocking: boolean;
  linkedDocumentId: string | null;
  dueDate: string | null;
  satisfiedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedCapexProject {
  id: string;
  projectId: string;
  kind: string;
  title: string;
  tenantOrArea: string | null;
  contractorName: string | null;
  quotedAmount: number | null;
  actualAmount: number | null;
  holdbackAmount: number | null;
  permitRequired: boolean;
  permitStatus: string | null;
  status: string;
  targetDate: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedDocumentApproval {
  id: string;
  projectId: string;
  documentId: string;
  versionNumber: number;
  approverName: string;
  approverRole: string;
  decision: string;
  notes: string | null;
  signedAt: string;
}

export interface SerializedDevelopmentWorkItem {
  id: string;
  projectId: string;
  phase: string;
  itemType: string;
  title: string;
  assignedCategory: string | null;
  assignedPartyName: string | null;
  status: string;
  dueDate: string | null;
  completedAt: string | null;
  budgetAmount: number | null;
  actualAmount: number | null;
  fileName: string | null;
  fileUrl: string | null;
  uploadedBy: string;
  uploadedByRole: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExternalPackageRequestedItem {
  id: string;
  title: string;
  docType?: string;
  notes?: string;
  status: "PENDING" | "UPLOADED";
  fulfilledDocId?: string | null;
  fileName?: string | null;
  uploadedAt?: string | null;
}

export interface SerializedExternalSharePackage {
  id: string;
  token: string;
  projectId: string;
  requirementId: string | null;
  recipientRole: string;
  recipientFirm: string;
  recipientName: string | null;
  recipientEmail: string;
  packageTitle: string;
  message: string | null;
  sharedDocumentIds: string;
  requestedItems: string;
  allowExternalUploads: boolean;
  includeGuarantors: boolean;
  status: string;
  sentAt: string;
  viewedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedMatchResult {
  provider: SerializedProvider;
  score: number;
  tier: "STRONG_MATCH" | "GOOD_MATCH" | "PARTIAL_MATCH";
  breakdown: {
    assetClassScore: number;
    dealSizeScore: number;
    geographyScore: number;
    trackRecordScore: number;
    turnaroundScore: number;
  };
  reasons: string[];
  caveats: string[];
  alreadyInvited: boolean;
  hasBid: boolean;
}
