"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Cloud,
  FolderOpen,
  HardDrive,
  RefreshCw,
  ScanText,
  ShieldCheck,
  Unlink,
  X,
} from "lucide-react";
import { formatDate } from "@/lib/constants";
import type { SerializedProject } from "./types";

interface CloudDriveConnectorBarProps {
  project: SerializedProject;
  onRefresh: () => Promise<void>;
}

const SAMPLE_FOLDERS: Record<
  "GOOGLE_DRIVE" | "ONEDRIVE",
  { id: string; name: string; path: string; fileCount: number }[]
> = {
  GOOGLE_DRIVE: [
    {
      id: "gd_deal_room",
      name: "Active Deal Data Room",
      path: "My Drive / Canadian CRE Portfolio / Active Deal Data Room",
      fileCount: 4,
    },
    {
      id: "gd_ops_2026",
      name: "2026 Leases, Tax & Utility Bills",
      path: "My Drive / Property Operations / 2026 Leases, Tax & Utility Bills",
      fileCount: 4,
    },
  ],
  ONEDRIVE: [
    {
      id: "od_sharepoint_room",
      name: "SharePoint — Asset Data Room",
      path: "SharePoint / CRE Portfolio / Asset Data Room",
      fileCount: 4,
    },
    {
      id: "od_accounting_2026",
      name: "OneDrive — Rent Roll & Operating Bills",
      path: "OneDrive / Northbridge Capital / Rent Roll & Operating Bills",
      fileCount: 4,
    },
  ],
};

export function CloudDriveConnectorBar({
  project,
  onRefresh,
}: CloudDriveConnectorBarProps) {
  const [pickerProvider, setPickerProvider] = useState<"GOOGLE_DRIVE" | "ONEDRIVE" | null>(null);
  const [accountEmail, setAccountEmail] = useState("elena@northbridge.ca");
  const [selectedFolderIdx, setSelectedFolderIdx] = useState(0);
  const [customFolderName, setCustomFolderName] = useState("");
  const [autoReadStats, setAutoReadStats] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const connections = (project.cloudConnections ?? []).filter((c) => c.status === "CONNECTED");
  const googleConn = connections.find((c) => c.provider === "GOOGLE_DRIVE");
  const oneDriveConn = connections.find((c) => c.provider === "ONEDRIVE");

  async function callCloudApi(
    method: "POST" | "DELETE",
    body?: Record<string, unknown>,
    query = "",
    msg?: string
  ) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/cloud-storage${query}`, {
        method,
        ...(body
          ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
          : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cloud drive action failed");
      if (msg) setFeedback(msg);
      await onRefresh();
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed");
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="arch-card rounded-xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Cloud className="w-4 h-4 text-pine" />
            <span className="font-mono text-[11px] uppercase tracking-wider text-pine font-semibold">
              Zero-Copy Cloud Drive Sources
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-pine-soft text-pine font-medium">
              Files stay in your Drive / OneDrive · Never copied to Archeon
            </span>
          </div>
          <p className="text-xs text-ink-secondary">
            Connect a private Google Drive or OneDrive / SharePoint folder in 2 clicks — no folder
            permission changes required. Files appear directly inside Archeon&apos;s Vault folders
            below and can be read in-memory for statistics, leases, and operating bills.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!googleConn && (
            <button
              type="button"
              id="connect-google-drive-btn"
              onClick={() => {
                setPickerProvider("GOOGLE_DRIVE");
                setSelectedFolderIdx(0);
                setCustomFolderName("");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-surface border border-hairline text-ink hover:border-pine hover:text-pine transition-colors"
            >
              <HardDrive className="w-3.5 h-3.5 text-pine" />
              Connect Google Drive
            </button>
          )}
          {!oneDriveConn && (
            <button
              type="button"
              id="connect-onedrive-btn"
              onClick={() => {
                setPickerProvider("ONEDRIVE");
                setSelectedFolderIdx(0);
                setCustomFolderName("");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-surface border border-hairline text-ink hover:border-pine hover:text-pine transition-colors"
            >
              <Cloud className="w-3.5 h-3.5 text-brass" />
              Connect OneDrive / SharePoint
            </button>
          )}
        </div>
      </div>

      {/* Connected Drives Strip */}
      {connections.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
          {connections.map((conn) => {
            const isGoogle = conn.provider === "GOOGLE_DRIVE";
            const label = isGoogle ? "Google Drive" : "OneDrive / SharePoint";
            return (
              <div
                key={conn.id}
                className="rounded-lg bg-canvas border border-pine/25 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-pine text-white font-semibold">
                      {label} · Zero-Copy
                    </span>
                    <span className="font-semibold text-ink truncate">{conn.folderName}</span>
                  </div>
                  <p className="text-[11px] text-ink-secondary truncate">
                    {conn.folderPath} · {conn.syncedFileCount} linked files
                  </p>
                  <p className="text-[10px] font-mono text-ink-muted">
                    Account: {conn.accountEmail}
                    {conn.lastSyncedAt ? ` · Synced ${formatDate(conn.lastSyncedAt)}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callCloudApi(
                        "POST",
                        {
                          action: "read_stats",
                          provider: conn.provider,
                        },
                        "",
                        `Read ${label} files in-memory (no copy saved) — queued Statistics Update Proposal for review in Project Statistics.`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-pine text-white text-[11px] font-semibold hover:bg-pine-hover"
                    title="Reads Rent Roll & Bills in RAM without storing file copies on Archeon"
                  >
                    <ScanText className="w-3 h-3" />
                    Read Figures
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callCloudApi(
                        "POST",
                        {
                          action: "sync",
                          provider: conn.provider,
                          folderId: conn.folderId,
                          folderName: conn.folderName,
                          folderPath: conn.folderPath,
                          accountEmail: conn.accountEmail,
                        },
                        "",
                        `Re-indexed ${label} folder metadata (Zero-Copy).`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-surface border border-hairline text-ink hover:border-pine text-[11px] font-medium"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Sync
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callCloudApi(
                        "DELETE",
                        undefined,
                        `?provider=${conn.provider}`,
                        `Disconnected ${label}. Your files remain untouched in your drive.`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded bg-surface border border-hairline text-ink-muted hover:text-[#a63026] text-[11px]"
                    title="Disconnect folder (your files remain untouched in Drive/OneDrive)"
                  >
                    <Unlink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {feedback && (
        <div className="rounded-lg bg-pine-soft px-3.5 py-2 text-xs text-pine flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-[#fdecea] px-3.5 py-2 text-xs text-[#a63026]">{error}</div>
      )}

      {/* 2-Click Scoped Folder Picker Modal (Zero Manual Permission Changes) */}
      {pickerProvider && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface border border-hairline rounded-xl max-w-lg w-full shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-pine font-semibold">
                  Zero-Copy OAuth Folder Picker · Test Mode
                </p>
                <h3 className="text-base font-semibold text-ink">
                  Connect {pickerProvider === "GOOGLE_DRIVE" ? "Google Drive" : "OneDrive / SharePoint"} Folder
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPickerProvider(null)}
                className="p-1.5 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const preset = SAMPLE_FOLDERS[pickerProvider][selectedFolderIdx];
                const folderName = customFolderName.trim() || preset.name;
                const res = await callCloudApi(
                  "POST",
                  {
                    action: "connect",
                    provider: pickerProvider,
                    accountEmail,
                    folderId: customFolderName.trim()
                      ? `custom_${Date.now()}`
                      : preset.id,
                    folderName,
                    folderPath: customFolderName.trim()
                      ? `${pickerProvider === "GOOGLE_DRIVE" ? "My Drive" : "SharePoint"} / ${folderName}`
                      : preset.path,
                    autoReadStats,
                  },
                  `Connected ${pickerProvider === "GOOGLE_DRIVE" ? "Google Drive" : "OneDrive / SharePoint"} folder "${folderName}" in Zero-Copy mode. Files now appear inside Archeon's Vault folders below.`
                );
                if (res) setPickerProvider(null);
              }}
              className="p-5 space-y-4 text-xs"
            >
              <div className="rounded-lg bg-pine-soft/50 border border-pine/20 p-3 flex items-start gap-2 text-pine">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>No folder permission changes needed:</strong> Your folder stays 100%
                  private in your drive. Archeon indexes metadata links only and never downloads or
                  stores copies of your files.
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  {pickerProvider === "GOOGLE_DRIVE" ? "Google Account Email" : "Microsoft 365 Account Email"}
                </label>
                <input
                  type="email"
                  required
                  value={accountEmail}
                  onChange={(e) => setAccountEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-ink"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-medium text-ink-secondary">
                  Select Project Folder to Link into Archeon Vault
                </label>
                {SAMPLE_FOLDERS[pickerProvider].map((f, idx) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setSelectedFolderIdx(idx);
                      setCustomFolderName("");
                    }}
                    className={`w-full p-3 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                      selectedFolderIdx === idx && !customFolderName
                        ? "bg-pine-soft border-pine text-ink"
                        : "bg-canvas border-hairline text-ink-secondary hover:border-pine/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FolderOpen className="w-4 h-4 text-pine shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-ink truncate">{f.name}</p>
                        <p className="text-[10px] font-mono text-ink-muted truncate">{f.path}</p>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface border border-hairline shrink-0">
                      {f.fileCount} files
                    </span>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Or Enter Custom Folder Name (Optional)
                </label>
                <input
                  value={customFolderName}
                  onChange={(e) => setCustomFolderName(e.target.value)}
                  placeholder={`e.g. ${project.code} — 2026 Data Room`}
                  className="w-full px-3 py-2 rounded-md bg-canvas border border-hairline text-ink"
                />
              </div>

              <label className="flex items-center gap-2 text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoReadStats}
                  onChange={(e) => setAutoReadStats(e.target.checked)}
                />
                Allow in-memory reading of Rent Rolls &amp; Bills to propose Project Statistics updates
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-hairline">
                <button
                  type="button"
                  onClick={() => setPickerProvider(null)}
                  className="px-3.5 py-2 rounded-md bg-surface border border-hairline text-ink-secondary font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-md bg-pine text-white font-semibold hover:bg-pine-hover disabled:opacity-50"
                >
                  {busy ? "Connecting..." : "Link Folder (Zero-Copy)"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
