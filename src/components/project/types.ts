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
  uploadedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedProject {
  id: string;
  code: string;
  name: string;
  sponsorName: string;
  sponsorContact: string;
  dealType: string;
  assetClass: string;
  propertyCategory: string;
  status: string;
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
  targetCloseDate: string;
  description: string;
  specialFlags: string;
  imageUrl: string | null;
  requirements: SerializedRequirement[];
  milestones: SerializedMilestone[];
  notes: SerializedDealNote[];
  documents: SerializedProjectDocument[];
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
