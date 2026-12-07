export type PageText = {
  page: number | null;
  text: string;
  /** Spreadsheet location. */
  sheet?: string;
  rowStart?: number;
  rowEnd?: number;
  /** Already sized by the parser (spreadsheet row groups): stored as one chunk, never split or overlapped. */
  atomic?: boolean;
};

export type Chunk = {
  index: number;
  page: number | null;
  content: string;
  sheet?: string;
  rowStart?: number;
  rowEnd?: number;
};

const TARGET = 1000;
const OVERLAP = 150;

export function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t\f\v ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Splits an over-long paragraph into sentence-sized pieces, then hard-cuts what is still too long. */
function splitLong(paragraph: string): string[] {
  if (paragraph.length <= TARGET) return [paragraph];
  const sentences = paragraph.split(/(?<=[.!?…;:])\s+/);
  const pieces: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (sentence.length > TARGET) {
      if (current) pieces.push(current);
      current = "";
      for (let i = 0; i < sentence.length; i += TARGET) pieces.push(sentence.slice(i, i + TARGET));
      continue;
    }
    if (current && current.length + sentence.length + 1 > TARGET) {
      pieces.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

function overlapTail(text: string): string {
  if (text.length <= OVERLAP) return text;
  const tail = text.slice(-OVERLAP);
  const space = tail.indexOf(" ");
  return space > 0 && space < OVERLAP / 2 ? tail.slice(space + 1) : tail;
}

/** Paragraph-aware chunking (~1000 chars, 150 overlap). Chunks never cross pages so citations keep page numbers. */
export function chunkPages(pages: PageText[]): Chunk[] {
  const chunks: Chunk[] = [];
  for (const { page, text, sheet, rowStart, rowEnd, atomic } of pages) {
    if (atomic) {
      const content = text.replace(/\u0000/g, "").trim();
      if (content) chunks.push({ index: chunks.length, page, content, sheet, rowStart, rowEnd });
      continue;
    }
    const paragraphs = normalizeText(text).split(/\n{2,}|\n/).flatMap((p) => splitLong(p.trim())).filter(Boolean);
    let current = "";
    for (const paragraph of paragraphs) {
      if (current && current.length + paragraph.length + 1 > TARGET) {
        chunks.push({ index: chunks.length, page, content: current, sheet });
        current = `${overlapTail(current)}\n${paragraph}`;
      } else {
        current = current ? `${current}\n${paragraph}` : paragraph;
      }
    }
    if (current.trim()) chunks.push({ index: chunks.length, page, content: current, sheet });
  }
  return chunks;
}
