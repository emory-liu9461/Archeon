import {
  extractStatsFromStructured,
  extractStatsFromText,
  type ExtractedValues,
  type ExtractionContext,
} from "./stats-extraction";

/** Reads the text of an uploaded file. PDFs are read with unpdf (text PDFs only, not scans). */
export async function readUploadText(fileName: string, buffer: Buffer): Promise<string> {
  if (/\.(csv|tsv|txt|json|md)$/i.test(fileName)) return buffer.toString("utf-8");
  if (/\.pdf$/i.test(fileName)) {
    try {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const { text } = await extractText(pdf, { mergePages: true });
      return Array.isArray(text) ? text.join("\n") : text;
    } catch (err) {
      console.warn("PDF text extraction failed:", fileName, err);
      return "";
    }
  }
  return "";
}

/** Everything we can read from one upload: structured parse + free-text patterns + uploader notes. */
export async function extractStatsFromUpload(input: {
  fileName?: string | null;
  buffer?: Buffer | null;
  notes?: string | null;
  context?: ExtractionContext;
}): Promise<ExtractedValues> {
  const ctx = input.context ?? {};
  let fromFile: ExtractedValues = {};
  if (input.fileName && input.buffer) {
    const text = await readUploadText(input.fileName, input.buffer);
    if (text) {
      const structured = /\.(csv|tsv|json)$/i.test(input.fileName)
        ? extractStatsFromStructured(input.fileName, text)
        : {};
      fromFile = { ...extractStatsFromText(text, ctx), ...structured };
    }
  }
  const fromNotes = input.notes ? extractStatsFromText(input.notes, ctx) : {};
  // Figures the uploader typed in their notes win over what was read from the file
  return { ...fromFile, ...fromNotes };
}

