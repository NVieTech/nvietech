import { useEffect, useRef, useState } from "react";
import { Download, FileText, Loader2, X } from "lucide-react";
import {
  type ExtractedChunk,
  fetchOriginal,
  listExtractedChunks,
  previewKind,
  type RagDocument,
  saveOriginal,
} from "../../../lib/rag/api";
import { reflow } from "./ChatPanel";
import type { RagStrings } from "./strings";

export type ViewerTarget = {
  document: RagDocument;
  page?: number | null;
  chunkIndex?: number | null;
  /** Opened from a citation: the cited passage, shown above files where it can't be highlighted in place. */
  snippet?: string;
};

type Props = {
  t: RagStrings;
  target: ViewerTarget;
  onClose: () => void;
};

type Content =
  | { status: "loading" }
  | { status: "error" }
  | { status: "pdf"; url: string }
  | { status: "text"; text: string }
  | { status: "extracted"; chunks: ExtractedChunk[] };

function chunkLabel(chunk: ExtractedChunk, t: RagStrings): string {
  if (chunk.rowStart) {
    const rows = t.rows(chunk.rowStart, chunk.rowEnd ?? chunk.rowStart);
    return chunk.sheet ? `${chunk.sheet} · ${rows}` : rows;
  }
  if (chunk.sheet) return chunk.sheet;
  return chunk.page ? t.page(chunk.page) : "";
}

/**
 * Open parameters for the browser's PDF viewer (Chrome, Edge, Firefox honour most of them): no toolbar
 * or thumbnail rail, page fitted to the panel width, at the cited page.
 */
function pdfViewParams(page?: number | null): string {
  return [page ? `page=${page}` : "", "toolbar=0", "navpanes=0", "view=FitH"].filter(Boolean).join("&");
}

export default function DocumentViewer({ t, target, onClose }: Props) {
  const { document, page, chunkIndex, snippet } = target;
  const [content, setContent] = useState<Content>({ status: "loading" });
  const [saving, setSaving] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const kind = previewKind(document.name);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    setContent({ status: "loading" });
    setQuoteOpen(false);

    const load = async () => {
      if (kind === "extracted") {
        const chunks = await listExtractedChunks(document.id);
        if (!cancelled) setContent({ status: "extracted", chunks });
        return;
      }
      const blob = await fetchOriginal(document);
      if (cancelled) return;
      if (kind === "pdf") {
        objectUrl = URL.createObjectURL(blob);
        setContent({ status: "pdf", url: objectUrl });
      } else {
        setContent({ status: "text", text: await blob.text() });
      }
    };
    load().catch(() => {
      if (!cancelled) setContent({ status: "error" });
    });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [document, kind]);

  // The panel lives inside the demo window, so the page keeps scrolling; Escape closes it.
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Bring the cited passage into view once the extracted text is on screen.
  useEffect(() => {
    if (content.status === "extracted") activeRef.current?.scrollIntoView({ block: "center" });
  }, [content.status, chunkIndex]);

  const save = async () => {
    setSaving(true);
    try {
      await saveOriginal(document);
    } catch {
      setContent({ status: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="doc-viewer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="doc-viewer" role="dialog" aria-modal="true" aria-labelledby="doc-viewer-title">
        <header className="doc-viewer-head">
          <FileText size={16} />
          <h3 id="doc-viewer-title" title={document.name}>{document.name}</h3>
          {page ? <span className="doc-viewer-page">{t.page(page)}</span> : null}
          <button type="button" className="doc-viewer-action" onClick={() => void save()} disabled={saving}>
            {saving ? <Loader2 size={14} className="spin" /> : <Download size={14} />} {t.download}
          </button>
          <button type="button" className="doc-viewer-close" ref={closeRef} aria-label={t.close} onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        {snippet && kind !== "extracted" && (
          <figure className={`doc-viewer-quote${quoteOpen ? " open" : ""}`}>
            <figcaption>
              {t.citedPassage}
              <button type="button" onClick={() => setQuoteOpen((open) => !open)} aria-expanded={quoteOpen}>
                {quoteOpen ? t.showLess : t.showMore}
              </button>
            </figcaption>
            <blockquote>{kind === "pdf" ? reflow(snippet) : snippet}</blockquote>
          </figure>
        )}

        <div className="doc-viewer-body">
          {content.status === "loading" && (
            <p className="doc-viewer-state"><Loader2 size={18} className="spin" /> {t.loadingPreview}</p>
          )}
          {content.status === "error" && <p className="doc-viewer-state" role="alert">{t.errors.OPEN_FAILED}</p>}
          {content.status === "pdf" && (
            <iframe
              key={page ?? 0}
              className="doc-viewer-pdf"
              title={document.name}
              src={`${content.url}#${pdfViewParams(page)}`}
            />
          )}
          {content.status === "text" && <pre className="doc-viewer-text">{content.text}</pre>}
          {content.status === "extracted" &&
            (content.chunks.length ? (
              <div className="doc-viewer-extracted">
                <p className="doc-viewer-note">{t.extractedNote}</p>
                {content.chunks.map((chunk, i) => {
                  const label = chunkLabel(chunk, t);
                  const showLabel = label && label !== chunkLabel(content.chunks[i - 1] ?? chunk, t);
                  const active = chunk.chunkIndex === chunkIndex;
                  return (
                    <div
                      key={chunk.chunkIndex}
                      ref={active ? activeRef : undefined}
                      className={`doc-viewer-chunk${active ? " active" : ""}`}
                    >
                      {(showLabel || i === 0) && label ? <small>{label}</small> : null}
                      {chunk.content}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="doc-viewer-state">{t.noPreview}</p>
            ))}
        </div>
      </div>
    </div>
  );
}
