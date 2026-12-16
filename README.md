# Archeon — Canadian Commercial Real Estate Deal-Team Platform

**Archeon** connects Canadian commercial real estate project owners and sponsors with the full suite of vetted ancillary service providers required to execute a deal — commercial lenders, real estate legal counsel, AACI appraisers, CSA environmental engineers, building science / PCA consultants, land-use planners, title insurers, land surveyors, architects, PQS quantity surveyors, insurance brokers, and tax advisors.

## Core Workflows (v1 MVP — Canadian Market)

1. **Project Intake & Auto-Generated Ancillary Service Blueprint** (`/projects/new`)
   - Supports **Acquisition**, **Ground-Up Development**, **Value-Add / Repositioning**, **Refinance**, and **Disposition** across all Canadian provinces (`ON`, `BC`, `QC`, `AB`, `NS`, `MB`, `SK`, `NB`, `NL`, `PE`) in `CAD`.
   - Automatically generates a tailored checklist of required & recommended Canadian ancillary services based on deal type, asset class, province (e.g., Ontario OLS / BC BCLS / Quebec Certificat de localisation / Alberta RPR), and deal triggers (`CMHC MLI Select`, `Rezoning / OPA`, `Environmental History / RSC`, `Heritage / Conversion`, `Syndicated LP Tax`).

2. **Explainable Provider Matching & RFP Dispatch** (`/projects/[id]?tab=matching`)
   - Scores vetted Canadian service provider firms **0–100** on Asset & Deal Fit (25), Deal-Size Appetite (25), Provincial Coverage (20), Track Record & Designations (15), and Turnaround / Bandwidth (15).
   - Supports single-click and batch **Invite to Bid (RFP)** dispatch with custom sponsor notes.

3. **Normalized Side-by-Side Bid Comparison & Mandate Awarding** (`/projects/[id]?tab=bids`)
   - **Lender Term Sheet Matrix**: Compares Loan Proceeds, LTV/LTC, Indicative Rate & Spread (5Y CMB / GoC / CORRA / Prime), Term & Amortization, **Estimated Annual Debt Service (Canadian semi-annual compounding)**, Origination Fee, Recourse, Prepayment, and Est. Closing Days.
   - **Advisory & Diligence Matrix**: Compares Quoted Fee (CAD), Fee Structure, Retainer, Turnaround Days, Included Deliverables, and Key Assumptions.
   - **Award Mandate**: Automatically promotes the winning firm onto the Engaged Deal Team, updates competing bids, and seeds discipline-specific closing milestones in the Deal Room.

4. **Deal Team & Closing Tracker** (`/projects/[id]?tab=closing`)
   - Live **Closing Readiness Index**, Engaged Deal Team Roster, phase-grouped interactive milestones (`Debt & Financing`, `Legal, Title & Survey`, `Valuation & Technical Diligence`, `Entitlements & Design`, `Closing & Insurance`), and a chronological Deal Room Activity Log.

5. **Canadian Provider Directory & Provider Portal** (`/marketplace`, `/provider`)
   - Multi-facet directory across 12 CRE disciplines with live firm onboarding (`POST /api/providers`).
   - Interactive **Provider Portal** to act as any Canadian firm, review invited & matched RFPs, submit structured Lender Term Sheets or Advisory Proposals, and edit deal appetite/provincial coverage to recalculate live match scores.

## Tech Stack

- **Framework**: Next.js (App Router) + React + TypeScript
- **Styling**: Tailwind CSS v4 with custom architectural design tokens (`Instrument Serif`, `Plus Jakarta Sans`, `JetBrains Mono`)
- **Database**: Prisma ORM + SQLite locally (PostgreSQL-ready schema)
- **Validation**: Zod

## Local Setup

```bash
npm install
cp .env.example .env
npx prisma generate
npm run db:push
npm run db:seed
npm run dev
```

Open `http://localhost:3000`.
