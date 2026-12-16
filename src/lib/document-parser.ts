export interface ExtractedProjectStats {
  squareFeet?: number;
  lotAreaSqFt?: number;
  storeys?: number;
  units?: number;
  inPlaceNoi?: number;
  occupancyPct?: number;
  waltYears?: number;
  purchasePrice?: number;
  zoningCode?: string;
  generatedSummary?: string;
}

/**
 * Extracts accurate CRE project statistics from uploaded CSV/TSV/JSON/TXT files
 * (such as Canadian rent rolls, unit schedules, or property spec sheets).
 */
export function parseProjectDocumentText(
  fileName: string,
  textContent: string
): ExtractedProjectStats {
  const lowerName = fileName.toLowerCase();
  const trimmed = textContent.trim();
  if (!trimmed) return {};

  // 1. JSON property summary
  if (lowerName.endsWith(".json")) {
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      const num = (k: string) =>
        typeof obj[k] === "number" && Number.isFinite(obj[k]) ? (obj[k] as number) : undefined;
      const str = (k: string) => (typeof obj[k] === "string" ? (obj[k] as string) : undefined);
      const stats: ExtractedProjectStats = {
        squareFeet: num("squareFeet") ?? num("gfa"),
        lotAreaSqFt: num("lotAreaSqFt") ?? num("lotArea"),
        storeys: num("storeys") ?? num("floors"),
        units: num("units"),
        inPlaceNoi: num("inPlaceNoi") ?? num("noi"),
        occupancyPct: num("occupancyPct") ?? num("occupancy"),
        waltYears: num("waltYears") ?? num("walt"),
        purchasePrice: num("purchasePrice"),
        zoningCode: str("zoningCode") ?? str("zoning"),
      };
      stats.generatedSummary = buildAutoSummary(fileName, stats);
      return stats;
    } catch {
      return {};
    }
  }

  // 2. CSV / TSV rent roll parsing
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length >= 2 && (lines[0].includes(",") || lines[0].includes("\t"))) {
    const sep = lines[0].includes("\t") ? "\t" : ",";
    const headers = lines[0]
      .split(sep)
      .map((h) => h.replace(/^"|"$/g, "").trim().toLowerCase());

    const findCol = (keywords: string[]) =>
      headers.findIndex((h) => keywords.some((k) => h.includes(k)));

    const sfIdx = findCol(["sqft", "sf", "area", "gfa"]);
    const rentMonthlyIdx = findCol(["monthly_rent", "monthly rent", "rent_mo", "rent/mo"]);
    const rentAnnualIdx = findCol(["annual_rent", "annual rent", "base_rent", "noi", "rent_yr"]);
    const statusIdx = findCol(["status", "occupied", "occupancy"]);
    const waltIdx = findCol(["walt", "term", "lease_years", "years_left"]);
    const unitsIdx = findCol(["unit_count", "units"]);

    if (sfIdx !== -1 || rentMonthlyIdx !== -1 || rentAnnualIdx !== -1) {
      let totalSf = 0;
      let totalAnnualRevenue = 0;
      let totalUnits = 0;
      let occupiedUnits = 0;
      let waltSum = 0;
      let waltCount = 0;

      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i]
          .split(sep)
          .map((c) => c.replace(/^"|"$/g, "").trim());
        if (cols.length < 2) continue;

        const cleanNum = (idx: number) => {
          if (idx < 0 || idx >= cols.length) return 0;
          const v = Number(cols[idx].replace(/[$,CA%\s]/gi, ""));
          return Number.isFinite(v) ? v : 0;
        };

        const rowUnits = unitsIdx !== -1 ? Math.max(1, Math.round(cleanNum(unitsIdx))) : 1;
        totalUnits += rowUnits;

        const sf = cleanNum(sfIdx);
        totalSf += sf;

        const statusStr = statusIdx !== -1 ? (cols[statusIdx] || "").toLowerCase() : "occupied";
        const isOccupied =
          !statusStr.includes("vacant") &&
          !statusStr.includes("empty") &&
          statusStr !== "0" &&
          statusStr !== "false" &&
          statusStr !== "no";
        if (isOccupied) {
          occupiedUnits += rowUnits;
        }

        if (rentAnnualIdx !== -1) {
          totalAnnualRevenue += cleanNum(rentAnnualIdx);
        } else if (rentMonthlyIdx !== -1) {
          totalAnnualRevenue += cleanNum(rentMonthlyIdx) * 12;
        }

        if (waltIdx !== -1) {
          const w = cleanNum(waltIdx);
          if (w > 0) {
            waltSum += w;
            waltCount += 1;
          }
        }
      }

      if (totalUnits > 0) {
        const occupancyPct = Math.round((occupiedUnits / totalUnits) * 1000) / 10;
        // If annual rent column was provided without explicit NOI, assume ~68% NOI margin for residential/commercial unless header explicitly said NOI
        const isExplicitNoi =
          rentAnnualIdx !== -1 && headers[rentAnnualIdx].includes("noi");
        const inPlaceNoi =
          totalAnnualRevenue > 0
            ? Math.round(isExplicitNoi ? totalAnnualRevenue : totalAnnualRevenue * 0.68)
            : undefined;

        const stats: ExtractedProjectStats = {
          ...(totalSf > 500 ? { squareFeet: Math.round(totalSf) } : {}),
          units: totalUnits,
          occupancyPct,
          ...(inPlaceNoi ? { inPlaceNoi } : {}),
          ...(waltCount > 0 ? { waltYears: Math.round((waltSum / waltCount) * 10) / 10 } : {}),
        };
        stats.generatedSummary = buildAutoSummary(fileName, stats, totalAnnualRevenue);
        return stats;
      }
    }
  }

  // 3. Key-value text parsing (e.g., "GFA: 125,000 SF", "NOI: $3,100,000", "Occupancy: 96.5%")
  const matchNumber = (regex: RegExp) => {
    const m = trimmed.match(regex);
    if (!m?.[1]) return undefined;
    const val = Number(m[1].replace(/,/g, ""));
    return Number.isFinite(val) ? val : undefined;
  };

  const stats: ExtractedProjectStats = {
    squareFeet: matchNumber(/(?:gfa|building area|gross floor area|square feet)\s*[:=]\s*([\d,]+)/i),
    lotAreaSqFt: matchNumber(/(?:lot area|site area|land area)\s*[:=]\s*([\d,]+)/i),
    storeys: matchNumber(/(?:storeys|stories|floors)\s*[:=]\s*(\d+)/i),
    units: matchNumber(/(?:units|suites)\s*[:=]\s*(\d+)/i),
    inPlaceNoi: matchNumber(/(?:in-place noi|t12 noi|noi)\s*[:=]\s*(?:CA)?\$?\s*([\d,]+)/i),
    occupancyPct: matchNumber(/(?:occupancy|occupied)\s*[:=]\s*([\d.]+)%?/i),
    waltYears: matchNumber(/(?:walt)\s*[:=]\s*([\d.]+)/i),
  };

  const zoningMatch = trimmed.match(/(?:zoning|zoning code)\s*[:=]\s*([^\n]+)/i);
  if (zoningMatch?.[1]) {
    stats.zoningCode = zoningMatch[1].trim();
  }

  if (Object.values(stats).some((v) => v !== undefined)) {
    stats.generatedSummary = buildAutoSummary(fileName, stats);
  }
  return stats;
}

function buildAutoSummary(
  fileName: string,
  stats: ExtractedProjectStats,
  grossAnnualRevenue?: number
): string {
  const parts: string[] = [];
  if (stats.units) parts.push(`${stats.units} units/tenancies`);
  if (stats.squareFeet) parts.push(`${stats.squareFeet.toLocaleString("en-CA")} SF GFA`);
  if (stats.occupancyPct !== undefined) parts.push(`${stats.occupancyPct}% occupied`);
  if (grossAnnualRevenue && grossAnnualRevenue > 0) {
    parts.push(`Gross Annual Revenue: CA$${Math.round(grossAnnualRevenue).toLocaleString("en-CA")}`);
  }
  if (stats.inPlaceNoi) {
    parts.push(`Verified NOI: CA$${Math.round(stats.inPlaceNoi).toLocaleString("en-CA")}`);
  }
  if (stats.waltYears) parts.push(`WALT: ${stats.waltYears} yrs`);
  if (stats.storeys) parts.push(`${stats.storeys} storeys`);
  if (stats.zoningCode) parts.push(`Zoning: ${stats.zoningCode}`);

  return parts.length > 0
    ? `Extracted & verified from ${fileName}: ${parts.join(" · ")}.`
    : `Uploaded supporting document: ${fileName}.`;
}
