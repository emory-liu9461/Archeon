import { deflateRawSync } from "zlib";

export interface ZipEntryInput {
  /** Forward-slash path inside the archive, e.g. "01_Acquisition_APS_and_Legal/APS.pdf" */
  path: string;
  data: Buffer | string;
  modifiedAt?: Date;
}

// Precomputed IEEE 802.3 CRC-32 lookup table
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

/**
 * Builds a standards-compliant ZIP archive (UTF-8 filenames, DEFLATE compression,
 * Windows Explorer / macOS Finder / unzip compatible) with zero external dependencies.
 */
export function createZipBuffer(entries: ZipEntryInput[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  // Deduplicate identical archive paths cleanly
  const usedPaths = new Set<string>();

  for (const entry of entries) {
    let normalizedPath = entry.path
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")
      .replace(/\/+/g, "/");

    if (!normalizedPath) continue;

    if (usedPaths.has(normalizedPath)) {
      const lastSlash = normalizedPath.lastIndexOf("/");
      const dir = lastSlash >= 0 ? normalizedPath.slice(0, lastSlash + 1) : "";
      const file = lastSlash >= 0 ? normalizedPath.slice(lastSlash + 1) : normalizedPath;
      const dotIdx = file.lastIndexOf(".");
      const stem = dotIdx > 0 ? file.slice(0, dotIdx) : file;
      const ext = dotIdx > 0 ? file.slice(dotIdx) : "";
      let suffix = 2;
      while (usedPaths.has(`${dir}${stem}_${suffix}${ext}`)) {
        suffix++;
      }
      normalizedPath = `${dir}${stem}_${suffix}${ext}`;
    }
    usedPaths.add(normalizedPath);

    const rawData = Buffer.isBuffer(entry.data)
      ? entry.data
      : Buffer.from(entry.data, "utf-8");

    const checksum = crc32(rawData);
    const deflated = rawData.length > 64 ? deflateRawSync(rawData, { level: 6 }) : null;
    const useDeflate = deflated !== null && deflated.length < rawData.length;
    const payload = useDeflate ? deflated : rawData;
    const compressionMethod = useDeflate ? 8 : 0;

    const nameBuf = Buffer.from(normalizedPath, "utf-8");
    const { dosTime, dosDate } = toDosTimeDate(entry.modifiedAt ?? new Date());
    const generalPurposeFlags = 0x0800; // UTF-8 filename encoding

    // Local File Header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Signature
    localHeader.writeUInt16LE(20, 4); // Version needed (2.0)
    localHeader.writeUInt16LE(generalPurposeFlags, 6);
    localHeader.writeUInt16LE(compressionMethod, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // Extra field length

    localParts.push(localHeader, nameBuf, payload);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Signature
    centralHeader.writeUInt16LE(20, 4); // Version made by
    centralHeader.writeUInt16LE(20, 6); // Version needed
    centralHeader.writeUInt16LE(generalPurposeFlags, 8);
    centralHeader.writeUInt16LE(compressionMethod, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // Extra length
    centralHeader.writeUInt16LE(0, 32); // Comment length
    centralHeader.writeUInt16LE(0, 34); // Disk number
    centralHeader.writeUInt16LE(0, 36); // Internal file attributes
    centralHeader.writeUInt32LE(0, 38); // External file attributes
    centralHeader.writeUInt32LE(offset, 42); // Relative offset of local header

    centralParts.push(centralHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const centralOffset = offset;
  const entryCount = centralParts.length / 2;

  // End of Central Directory Record (22 bytes)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // Signature
  eocd.writeUInt16LE(0, 4); // Disk number
  eocd.writeUInt16LE(0, 6); // Disk with central directory
  eocd.writeUInt16LE(entryCount, 8); // Entries on this disk
  eocd.writeUInt16LE(entryCount, 10); // Total entries
  eocd.writeUInt32LE(centralDirectory.length, 12);
  eocd.writeUInt32LE(centralOffset, 16);
  eocd.writeUInt16LE(0, 20); // Comment length

  return Buffer.concat([...localParts, centralDirectory, eocd]);
}
