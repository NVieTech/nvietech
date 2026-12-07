import type { PageText } from "./chunk.ts";

export type DocumentKind = "pdf" | "doc" | "docx" | "txt" | "md" | "xlsx" | "xls" | "csv";

export const MIME_BY_KIND: Record<DocumentKind, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  md: "text/markdown",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  csv: "text/csv",
};

const SPREADSHEET_KINDS: DocumentKind[] = ["xlsx", "xls", "csv"];
const MAX_SHEETS = 20;
const MAX_ROWS = 2000;
const ROW_GROUP_CHARS = 1000;
const MAX_CELL_CHARS = 500;
const MAX_ROW_CHARS = 2000;

export const MAX_PDF_PAGES = 50;
// Total uncompressed size of a DOCX/XLSX (zip) archive. A legit 10 MB file inflates to far less once the
// row and chunk caps apply; a zip bomb would exhaust the function's memory.
const MAX_UNZIPPED_BYTES = 50 * 1024 * 1024;

/**
 * A file the parser cannot use. `code` is what the client shows (translated there); `message` is for logs.
 * Codes: FILE_UNREADABLE, DOC_LEGACY_UNREADABLE, NO_TEXT, SCANNED_PDF, TOO_LONG.
 */
export class ParseError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

export function kindFromName(name: string): DocumentKind | null {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (["pdf", "doc", "docx", "txt", "md", "xlsx", "xls", "csv"].includes(ext)) return ext as DocumentKind;
  if (ext === "markdown") return "md";
  return null;
}

/**
 * PDF text keeps visual line wraps. Join a line onto the previous one when it continues the sentence
 * (starts lowercase, with punctuation, or with a number that is not a list marker like "2." / "3)").
 */
export function unwrapLines(text: string): string {
  return text.replace(/\n(?=[\p{Ll}(,;]|\d+(?!\d*[.)]\s))/gu, " ");
}

async function parsePdf(bytes: Uint8Array): Promise<PageText[]> {
  const { getDocumentProxy, extractText } = await import("npm:unpdf@1.0.6");
  let pdf;
  try {
    pdf = await getDocumentProxy(bytes);
  } catch {
    throw new ParseError("FILE_UNREADABLE", "Could not open this PDF (it may be corrupted or password-protected).");
  }
  if (pdf.numPages > MAX_PDF_PAGES) {
    throw new ParseError("TOO_LONG", `PDF has ${pdf.numPages} pages; the demo accepts at most ${MAX_PDF_PAGES}.`);
  }
  const { text } = await extractText(pdf, { mergePages: false });
  // PDF text keeps visual line wraps; rejoin lines that continue a sentence (next line starts lowercase/digit).
  return (text as string[]).map((pageText, index) => ({
    page: index + 1,
    text: unwrapLines(pageText),
  }));
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&amp;/g, "&");
}

/**
 * Rejects zip bombs before any parser decompresses the archive. Counts the bytes actually inflated (declared
 * sizes in the zip headers can lie) and stops as soon as the limit is passed.
 */
async function assertZipSize(bytes: Uint8Array): Promise<void> {
  const { Unzip, UnzipInflate } = await import("npm:fflate@0.8.2");
  let total = 0;
  let tooBig = false;
  let broken = false;
  const unzip = new Unzip((file) => {
    file.ondata = (error, chunk) => {
      if (error) {
        broken = true;
        return;
      }
      total += chunk.length;
      if (total > MAX_UNZIPPED_BYTES && !tooBig) {
        tooBig = true;
        file.terminate();
      }
    };
    if (!tooBig && !broken) file.start();
  });
  unzip.register(UnzipInflate);
  try {
    unzip.push(bytes, true);
  } catch {
    broken = true;
  }
  if (tooBig) throw new ParseError("TOO_LONG", `Archive inflates past ${MAX_UNZIPPED_BYTES / 1024 / 1024} MB.`);
  if (broken) throw new ParseError("FILE_UNREADABLE", "Could not open this file (it may be corrupted).");
}

/** DOCX = zip; the body text lives in word/document.xml as <w:t> runs inside <w:p> paragraphs. */
async function parseDocx(bytes: Uint8Array): Promise<PageText[]> {
  await assertZipSize(bytes);
  const { unzipSync, strFromU8 } = await import("npm:fflate@0.8.2");
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (file) => file.name === "word/document.xml" });
  } catch {
    throw new ParseError("FILE_UNREADABLE", "Could not open this DOCX file.");
  }
  const xml = files["word/document.xml"];
  if (!xml) throw new ParseError("FILE_UNREADABLE", "This DOCX file has no document body.");

  const text = strFromU8(xml)
    // Field codes and tracked deletions are not visible text.
    .replace(/<w:(instrText|delText)\b[^>]*>[\s\S]*?<\/w:\1>/g, "")
    // Keep table rows together: "cell | cell | cell" on one line, so a row stays in one chunk.
    .replace(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g, (_, row: string) => {
      const cells = Array.from(row.matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g), (cell) =>
        cell[1].replace(/<\/w:p>/g, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(),
      );
      return `${cells.join(" | ")}\n`;
    })
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<w:(br|cr)\b[^>]*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n\n")
    .replace(/<[^>]+>/g, "");
  return [{ page: null, text: decodeXmlEntities(text) }];
}

/** Legacy Word 97–2003 (.doc, OLE compound file). */
async function parseDoc(bytes: Uint8Array): Promise<PageText[]> {
  const { default: WordExtractor } = await import("npm:word-extractor@1.0.4");
  const { Buffer } = await import("node:buffer");
  try {
    const document = await new WordExtractor().extract(Buffer.from(bytes));
    return [{ page: null, text: document.getBody() }];
  } catch {
    throw new ParseError("DOC_LEGACY_UNREADABLE", "Could not read this .doc file. Try saving it as DOCX or PDF.");
  }
}

/** UTF-8 first (BOM stripped); Vietnamese Windows exports fall back to windows-1258. */
function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  } catch {
    return new TextDecoder("windows-1258").decode(bytes);
  }
}

/**
 * Spreadsheets become self-describing row groups: "Row 4: Product: Áo thun; Price: 150000".
 * The header is the fullest row among the first 10 (titles above it become context), and
 * each group records its sheet and row range for citations.
 */
async function parseSpreadsheet(bytes: Uint8Array, kind: DocumentKind): Promise<PageText[]> {
  if (kind === "xlsx") await assertZipSize(bytes);
  const XLSX = await import("https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs");
  let workbook;
  try {
    workbook =
      kind === "csv"
        ? XLSX.read(decodeText(bytes), { type: "string", raw: true }) // raw: keep "150.000" as written
        : XLSX.read(bytes, { type: "array", cellDates: true, dateNF: "dd/mm/yyyy" });
  } catch {
    throw new ParseError("FILE_UNREADABLE", "Could not read this spreadsheet (it may be corrupted or password-protected).");
  }

  const segments: PageText[] = [];
  let totalRows = 0;

  for (const sheetName of workbook.SheetNames.slice(0, MAX_SHEETS)) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet?.["!ref"]) continue;
    const firstRow = XLSX.utils.decode_range(sheet["!ref"]).s.r;
    const rows = (
      XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: "", blankrows: true, dateNF: "dd/mm/yyyy" }) as unknown[][]
    ).map((row) => row.map((cell) => String(cell ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_CELL_CHARS)));

    const filled = (row: string[]) => row.filter(Boolean).length;
    const scan = rows.slice(0, 10);
    const widest = Math.max(0, ...scan.map(filled));
    if (widest === 0) continue;

    // Header: first row that is nearly as full as the widest one (a title row above it is skipped,
    // a header with one empty cell is still picked over the first data row).
    const threshold = Math.max(2, Math.ceil(widest * 0.6));
    const candidate = scan.findIndex((row) => filled(row) >= threshold);
    const headerIndex = candidate >= 0 ? candidate : scan.findIndex((row) => filled(row) === widest);
    const columnName = (index: number) => rows[headerIndex][index] || `Column ${XLSX.utils.encode_col(index)}`;
    const preamble = rows
      .slice(0, headerIndex)
      .map((row) => row.filter(Boolean).join(" "))
      .filter(Boolean)
      .join(" · ");
    const label = kind === "csv" ? "Table" : `Sheet: ${sheetName}`;
    const prefix = `${label}${preamble ? ` — ${preamble}` : ""}`;

    let group: string[] = [];
    let groupStart = 0;
    let groupEnd = 0;
    let size = prefix.length;
    let sheetSegments = 0;
    const flush = () => {
      if (!group.length) return;
      segments.push({
        page: null,
        sheet: kind === "csv" ? undefined : sheetName,
        rowStart: groupStart,
        rowEnd: groupEnd,
        atomic: true,
        text: `${prefix}\n${group.join("\n")}`,
      });
      sheetSegments += 1;
      group = [];
      size = prefix.length;
    };

    for (let index = headerIndex + 1; index < rows.length; index++) {
      const row = rows[index];
      if (!filled(row)) continue;
      if (++totalRows > MAX_ROWS) {
        throw new ParseError("TOO_LONG", `Spreadsheet has more than ${MAX_ROWS.toLocaleString()} data rows; the demo accepts at most that.`);
      }
      const rowNumber = firstRow + index + 1;
      const line = `Row ${rowNumber}: ${row
        .map((value, column) => (value ? `${columnName(column)}: ${value}` : ""))
        .filter(Boolean)
        .join("; ")}`.slice(0, MAX_ROW_CHARS);
      if (group.length && size + line.length + 1 > ROW_GROUP_CHARS) flush();
      if (!group.length) groupStart = rowNumber;
      group.push(line);
      groupEnd = rowNumber;
      size += line.length + 1;
    }
    flush();

    // A sheet with no data rows (notes, a single table header) is still searchable as text.
    if (sheetSegments === 0) {
      const text = rows.map((row) => row.filter(Boolean).join(" | ")).filter(Boolean).join("\n");
      if (text) segments.push({ page: null, sheet: kind === "csv" ? undefined : sheetName, text: `${prefix}\n${text}` });
    }
  }
  return segments;
}

export async function parseDocument(bytes: Uint8Array, kind: DocumentKind): Promise<PageText[]> {
  let pages: PageText[];
  if (kind === "pdf") pages = await parsePdf(bytes);
  else if (kind === "docx") pages = await parseDocx(bytes);
  else if (kind === "doc") pages = await parseDoc(bytes);
  else if (SPREADSHEET_KINDS.includes(kind)) pages = await parseSpreadsheet(bytes, kind);
  else pages = [{ page: null, text: decodeText(bytes) }];

  const total = pages.reduce((sum, page) => sum + page.text.trim().length, 0);
  if (total < 20) {
    throw kind === "pdf"
      ? new ParseError("SCANNED_PDF", "No text found. Scanned/image-only PDFs are not supported yet.")
      : new ParseError("NO_TEXT", "The document has no readable text.");
  }
  return pages;
}
