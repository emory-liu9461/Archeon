import { prisma } from "./prisma";
import {
  itemizedExpenses,
  itemizedIncome,
  normalizeStatisticsDetail,
  parseStatisticsDetail,
  sumLines,
  type ProjectStatisticsDetail,
} from "./project-statistics-detail";
import {
  STAT_FIELD_MAP,
  diffAgainstProject,
  formatStatValue,
  type ExtractedValues,
  type StatChange,
  type StatValue,
} from "./stats-extraction";

const INT_FIELDS = new Set(["squareFeet", "lotAreaSqFt", "storeys", "units"]);

export function parseChanges(json: string | null | undefined): StatChange[] {
  try {
    const v = JSON.parse(json || "[]");
    return Array.isArray(v) ? (v as StatChange[]) : [];
  } catch {
    return [];
  }
}

function parseStringArray(json: string | null | undefined): string[] {
  try {
    const v = JSON.parse(json || "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

function setDetailPath(detail: ProjectStatisticsDetail, path: string, value: StatValue | null) {
  const parts = path.split(".");
  let cur = detail as unknown as Record<string, unknown>;
  for (let i = 0; i < parts.length - 1; i++) {
    const next = cur[parts[i]];
    if (!next || typeof next !== "object") cur[parts[i]] = {};
    cur = cur[parts[i]] as Record<string, unknown>;
  }
  const last = parts[parts.length - 1];
  if (value === null || value === "") delete cur[last];
  else cur[last] = typeof value === "string" && STAT_FIELD_MAP[`detail.${path}`]?.kind !== "text" ? Number(value) : value;
}

/**
 * Writes field values onto the project (columns and statisticsDetail JSON) and keeps
 * dependent totals in sync. `values` maps field key → value (null clears it).
 */
export async function writeStatValues(projectId: string, values: Record<string, StatValue | null>) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw new Error("Project not found");

  const data: Record<string, unknown> = {};
  let detail: ProjectStatisticsDetail | null = null;

  for (const [key, raw] of Object.entries(values)) {
    if (!STAT_FIELD_MAP[key]) continue;
    if (key.startsWith("detail.")) {
      detail = detail ?? parseStatisticsDetail(project.statisticsDetail);
      setDetailPath(detail, key.slice(7), raw);
      continue;
    }
    if (key === "zoningCode") {
      data.zoningCode = raw === null ? null : String(raw).trim() || null;
      continue;
    }
    const n = raw === null ? null : Number(raw);
    if (n !== null && !Number.isFinite(n)) continue;
    if (key === "squareFeet" || key === "purchasePrice") {
      if (n !== null && n > 0) data[key] = key === "squareFeet" ? Math.round(n) : n;
      continue;
    }
    data[key] = n !== null && INT_FIELDS.has(key) ? Math.round(n) : n;
    if (key === "seniorDebtAmount") data.loanAmount = n ?? 0;
  }

  if (detail) {
    const normalized = normalizeStatisticsDetail(detail);
    data.statisticsDetail = JSON.stringify(normalized);
    const inc = itemizedIncome(normalized);
    const exp = itemizedExpenses(normalized);
    if (inc.length > 0) data.projectedGrossIncome = sumLines(inc);
    if (exp.length > 0) data.projectedOperatingExpenses = sumLines(exp);
  }

  if (Object.keys(data).length > 0) {
    await prisma.project.update({ where: { id: projectId }, data });
  }
}

export interface ProposalSource {
  sourceType: "TERM_SHEET" | "DOCUMENT" | "DOCUMENT_VERSION" | "EXTERNAL_UPLOAD" | "VAULT_SCAN";
  sourceLabel: string;
  sourceParty: string;
  sourceRole: string;
  sourceCategory?: string | null;
  sourceDocumentId?: string | null;
  sourceBidId?: string | null;
}

/**
 * Compares extracted figures with the project and records a proposal for anything new.
 * Applies it right away when the owner turned on auto-apply, or `forceApply` is set
 * (e.g. the owner uploaded the document themselves). Returns null when nothing changed.
 */
export async function proposeStatisticsUpdate(
  projectId: string,
  extracted: ExtractedValues,
  source: ProposalSource,
  opts: { forceApply?: boolean } = {}
) {
  if (Object.keys(extracted).length === 0) return null;
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) return null;

  // A revision of the same document / bid supersedes its earlier pending proposal; figures the
  // earlier one had that the revision doesn't restate carry over.
  let merged: ExtractedValues = extracted;
  if (source.sourceDocumentId || source.sourceBidId) {
    const where = {
      projectId,
      status: "PENDING",
      ...(source.sourceDocumentId
        ? { sourceDocumentId: source.sourceDocumentId }
        : { sourceBidId: source.sourceBidId }),
    };
    const earlier = await prisma.statisticsUpdateProposal.findMany({
      where,
      orderBy: { createdAt: "asc" },
    });
    const carried: ExtractedValues = {};
    for (const e of earlier) {
      for (const c of parseChanges(e.changes)) carried[c.field] = c.proposedValue;
    }
    merged = { ...carried, ...extracted };
    const changesPreview = diffAgainstProject(project, merged);
    if (changesPreview.length === 0) return null;
    await prisma.statisticsUpdateProposal.updateMany({
      where,
      data: { status: "DISMISSED", resolvedBy: "Superseded by newer version", resolvedAt: new Date() },
    });
  }

  const changes = diffAgainstProject(project, merged);
  if (changes.length === 0) return null;

  const proposal = await prisma.statisticsUpdateProposal.create({
    data: {
      projectId,
      sourceType: source.sourceType,
      sourceLabel: source.sourceLabel.slice(0, 200),
      sourceParty: source.sourceParty.slice(0, 200),
      sourceRole: source.sourceRole,
      sourceCategory: source.sourceCategory ?? null,
      sourceDocumentId: source.sourceDocumentId ?? null,
      sourceBidId: source.sourceBidId ?? null,
      changes: JSON.stringify(changes),
    },
  });

  if (opts.forceApply || project.statsAutoApply) {
    return applyProposal(proposal.id, {
      resolvedBy: opts.forceApply ? source.sourceParty : "Auto-apply",
      autoApplied: true,
    });
  }

  await prisma.dealNote.create({
    data: {
      projectId,
      authorName: source.sourceParty,
      authorRole: "SYSTEM",
      content: `${source.sourceLabel}: ${changes.length} statistics update${
        changes.length > 1 ? "s" : ""
      } ready for review (${changes.map((c) => c.label).join(", ")}).`,
    },
  });
  return proposal;
}

export async function applyProposal(
  proposalId: string,
  opts: { fields?: string[]; resolvedBy?: string; autoApplied?: boolean } = {}
) {
  const proposal = await prisma.statisticsUpdateProposal.findUnique({ where: { id: proposalId } });
  if (!proposal) throw new Error("Proposal not found");
  const changes = parseChanges(proposal.changes);
  const selected = opts.fields?.length
    ? changes.filter((c) => opts.fields!.includes(c.field))
    : changes;
  if (selected.length === 0) throw new Error("No fields selected");

  // Refresh "current" to the value right before applying, so revert restores it exactly
  const project = await prisma.project.findUnique({ where: { id: proposal.projectId } });
  if (!project) throw new Error("Project not found");
  const now = diffAgainstProject(project, Object.fromEntries(selected.map((c) => [c.field, c.proposedValue])));
  const currentByField = new Map(now.map((c) => [c.field, c.currentValue]));
  const updatedChanges = changes.map((c) =>
    currentByField.has(c.field) ? { ...c, currentValue: currentByField.get(c.field) ?? null } : c
  );

  await writeStatValues(
    proposal.projectId,
    Object.fromEntries(selected.map((c) => [c.field, c.proposedValue]))
  );

  const applied = await prisma.statisticsUpdateProposal.update({
    where: { id: proposalId },
    data: {
      changes: JSON.stringify(updatedChanges),
      appliedFields: JSON.stringify(selected.map((c) => c.field)),
      status: selected.length === changes.length ? "APPLIED" : "PARTIALLY_APPLIED",
      autoApplied: Boolean(opts.autoApplied),
      resolvedBy: opts.resolvedBy ?? "Project Owner",
      resolvedAt: new Date(),
    },
  });

  await prisma.dealNote.create({
    data: {
      projectId: proposal.projectId,
      authorName: opts.resolvedBy ?? "Project Owner",
      authorRole: "SYSTEM",
      content: `Project statistics updated from ${proposal.sourceLabel}${
        opts.autoApplied ? " (auto-applied)" : ""
      }: ${selected
        .map((c) => `${c.label} → ${formatStatValue(c.proposedValue, c.kind)}`)
        .join("; ")}.`,
    },
  });
  return applied;
}

export async function revertProposal(proposalId: string, resolvedBy = "Project Owner") {
  const proposal = await prisma.statisticsUpdateProposal.findUnique({ where: { id: proposalId } });
  if (!proposal) throw new Error("Proposal not found");
  const appliedFields = parseStringArray(proposal.appliedFields);
  const changes = parseChanges(proposal.changes).filter((c) => appliedFields.includes(c.field));
  await writeStatValues(
    proposal.projectId,
    Object.fromEntries(changes.map((c) => [c.field, c.currentValue]))
  );
  await prisma.dealNote.create({
    data: {
      projectId: proposal.projectId,
      authorName: resolvedBy,
      authorRole: "SYSTEM",
      content: `Reverted statistics update from ${proposal.sourceLabel} (${changes
        .map((c) => c.label)
        .join(", ")}).`,
    },
  });
  return prisma.statisticsUpdateProposal.update({
    where: { id: proposalId },
    data: { status: "REVERTED", resolvedBy, resolvedAt: new Date() },
  });
}
