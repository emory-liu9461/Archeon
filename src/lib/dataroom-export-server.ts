import { readFile } from "fs/promises";
import path from "path";
import {
  DATAROOM_FOLDER_MAP,
  DATAROOM_FOLDERS,
  sanitizeFileName,
  type DataRoomFileItem,
} from "./dataroom-folders";
import { createZipBuffer, type ZipEntryInput } from "./zip-builder";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");

async function readSafePublicFile(fileUrl: string | null | undefined): Promise<Buffer | null> {
  if (!fileUrl || !fileUrl.startsWith("/")) return null;
  const rel = fileUrl.replace(/^\/+/, "");
  const resolved = path.resolve(PUBLIC_DIR, rel);
  // Strictly enforce containment within public/ to prevent path traversal
  if (!resolved.startsWith(PUBLIC_DIR + path.sep)) return null;
  try {
    return await readFile(resolved);
  } catch {
    return null;
  }
}

function csvEscape(value: string): string {
  const s = value.replace(/\r?\n/g, " ");
  if (/[",]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function buildTextSheet(
  project: { code: string; name: string; address: string; city: string; region: string },
  item: DataRoomFileItem,
  noteOverride?: string
): string {
  const folder = DATAROOM_FOLDER_MAP[item.folderId];
  const lines = [
    "ARCHEON COMMERCIAL REAL ESTATE DATA ROOM",
    "============================================================",
    `Project:        ${project.name} (${project.code})`,
    `Address:        ${project.address}, ${project.city}, ${project.region}`,
    `Folder:         ${folder?.label ?? item.folderId}`,
    `Category:       ${item.categoryLabel}`,
    `Document Title: ${item.title}`,
    `Version:        v${item.versionNumber}`,
    `Status:         ${item.status}`,
    `Uploaded By:    ${item.uploadedBy} (${item.sourceLabel})`,
    `Last Updated:   ${item.updatedAt}`,
  ];
  if (item.fileName) {
    lines.push(`Reference File: ${item.fileName}`);
  }
  if (item.latestChangeNote) {
    lines.push(`Change Note:    ${item.latestChangeNote}`);
  }
  lines.push("------------------------------------------------------------");
  lines.push("SUMMARY / KEY DATA:");
  lines.push(item.summary || "No additional summary notes.");
  if (noteOverride) {
    lines.push("");
    lines.push(noteOverride);
  }
  lines.push("");
  return lines.join("\n");
}

export async function buildDataRoomZip(opts: {
  project: {
    code: string;
    name: string;
    sponsorName: string;
    address: string;
    city: string;
    region: string;
  };
  items: DataRoomFileItem[];
  packageLabel?: string;
  includePriorVersions?: boolean;
  enforceDownloadPermissions?: boolean;
}): Promise<{ buffer: Buffer; zipFileName: string }> {
  const {
    project,
    items,
    packageLabel,
    includePriorVersions = false,
    enforceDownloadPermissions = false,
  } = opts;

  const rootFolder = sanitizeFileName(
    packageLabel
      ? `${project.code}_${packageLabel}`
      : `${project.code}_${project.name}_DataRoom`
  );

  const entries: ZipEntryInput[] = [];
  const csvRows: string[] = [
    [
      "Folder",
      "Document Title",
      "Archive Path",
      "Category",
      "Version",
      "Status",
      "Source",
      "Uploaded By",
      "Updated At",
      "Summary",
    ].join(","),
  ];

  const folderCounts = new Map<string, number>();

  for (const item of items) {
    const folderDir = `${rootFolder}/${item.folderId}`;
    folderCounts.set(item.folderId, (folderCounts.get(item.folderId) ?? 0) + 1);

    const canIncludeBinary = !enforceDownloadPermissions || item.allowDownload;
    const binary = canIncludeBinary ? await readSafePublicFile(item.fileUrl) : null;
    const modifiedAt = new Date(item.updatedAt);
    const validDate = Number.isNaN(modifiedAt.getTime()) ? new Date() : modifiedAt;

    let archivePath: string;
    if (binary) {
      archivePath = `${folderDir}/${item.exportFileName}`;
      entries.push({ path: archivePath, data: binary, modifiedAt: validDate });
    } else {
      const baseStem = sanitizeFileName(
        item.fileName ? item.fileName.replace(/\.[^.]+$/, "") : item.title
      );
      archivePath = `${folderDir}/${baseStem}_v${item.versionNumber}_Summary.txt`;
      const note =
        !canIncludeBinary && item.fileName
          ? "[Note: Binary download restricted to View-Only by Project Owner.]"
          : undefined;
      entries.push({
        path: archivePath,
        data: buildTextSheet(project, item, note),
        modifiedAt: validDate,
      });
    }

    csvRows.push(
      [
        csvEscape(item.folderId),
        csvEscape(item.title),
        csvEscape(archivePath),
        csvEscape(item.categoryLabel),
        csvEscape(`v${item.versionNumber}`),
        csvEscape(item.status),
        csvEscape(item.sourceLabel),
        csvEscape(item.uploadedBy),
        csvEscape(item.updatedAt),
        csvEscape(item.summary),
      ].join(",")
    );

    // Optional: include historical versions under _Version_Archive/
    if (includePriorVersions && item.versions.length > 1) {
      const priorVersions = item.versions.filter((v) => v.versionNumber !== item.versionNumber);
      const docSlug = sanitizeFileName(item.title, "document");
      for (const ver of priorVersions) {
        const verBinary = canIncludeBinary ? await readSafePublicFile(ver.fileUrl) : null;
        const verDate = new Date(ver.createdAt);
        const safeVerDate = Number.isNaN(verDate.getTime()) ? new Date() : verDate;
        const verDir = `${folderDir}/_Version_Archive/${docSlug}`;
        if (verBinary && ver.fileName) {
          entries.push({
            path: `${verDir}/v${ver.versionNumber}_${sanitizeFileName(ver.fileName)}`,
            data: verBinary,
            modifiedAt: safeVerDate,
          });
        } else {
          entries.push({
            path: `${verDir}/v${ver.versionNumber}_Summary.txt`,
            data: [
              `Document:    ${item.title}`,
              `Version:     v${ver.versionNumber} (Archived)`,
              `Change Note: ${ver.changeNote || "Earlier version"}`,
              `Uploaded By: ${ver.uploadedBy || item.uploadedBy}`,
              `Date:        ${ver.createdAt}`,
              "------------------------------------------------------------",
              ver.summaryData || item.summary,
              "",
            ].join("\n"),
            modifiedAt: safeVerDate,
          });
        }
      }
    }
  }

  // Build top-level README & Index CSV
  const readmeLines = [
    "ARCHEON COMMERCIAL REAL ESTATE — EXPORTED DATA ROOM",
    "============================================================",
    `Project:      ${project.name} (${project.code})`,
    `Sponsor:      ${project.sponsorName}`,
    `Location:     ${project.address}, ${project.city}, ${project.region}`,
    `Exported At:  ${new Date().toISOString()}`,
    `Total Files:  ${items.length}`,
    packageLabel ? `Package:      ${packageLabel}` : "Package:      Full Project Data Room",
    "",
    "FOLDER STRUCTURE:",
    ...DATAROOM_FOLDERS.map((f) => {
      const count = folderCounts.get(f.id) ?? 0;
      return `  - ${f.folderName}/  (${count} ${count === 1 ? "file" : "files"}) — ${f.description}`;
    }),
    "",
    "See 00_DATA_ROOM_INDEX.csv for a spreadsheet inventory of every included file.",
    "",
  ];

  entries.unshift(
    { path: `${rootFolder}/00_README.txt`, data: readmeLines.join("\n") },
    { path: `${rootFolder}/00_DATA_ROOM_INDEX.csv`, data: csvRows.join("\n") + "\n" }
  );

  const buffer = createZipBuffer(entries);
  return {
    buffer,
    zipFileName: `${rootFolder}.zip`,
  };
}
