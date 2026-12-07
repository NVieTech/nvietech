import { ChangeEvent, DragEvent, useRef, useState } from "react";
import { AlertCircle, Bot, CheckCircle2, Eye, FileText, Loader2, LockKeyhole, Trash2, UploadCloud } from "lucide-react";
import { ACCEPTED_EXTENSIONS, MAX_DOCS, type RagDocument, STUCK_MS } from "../../../lib/rag/api";
import { documentErrorText, type RagStrings } from "./strings";

export type PendingUpload = { id: string; name: string };
export type Notice = { id: string; text: string };

type Props = {
  t: RagStrings;
  documents: RagDocument[];
  pending: PendingUpload[];
  notices: Notice[];
  onFiles: (files: File[]) => void;
  onDelete: (document: RagDocument) => void;
  onView: (document: RagDocument) => void;
  onDismissNotice: (id: string) => void;
};

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function DocumentPanel({ t, documents, pending, notices, onFiles, onDelete, onView, onDismissNotice }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const total = documents.length + pending.length;
  const full = total >= MAX_DOCS;

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!full) onFiles(Array.from(event.dataTransfer.files));
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onFiles(Array.from(event.target.files ?? []));
    event.target.value = "";
  };

  return (
    <aside className="rag-sidebar live-rag-sidebar">
      <div className="demo-brand-mark"><Bot size={18} /> {t.brand}</div>

      <div
        className={`rag-dropzone${dragging ? " dragging" : ""}${full ? " disabled" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          if (!full) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <UploadCloud size={22} />
        <strong>{t.dropTitle}</strong>
        <span>{t.dropHint}</span>
        <button type="button" disabled={full} onClick={() => inputRef.current?.click()}>
          {t.choose}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS.join(",")}
          multiple
          hidden
          onChange={handleChange}
        />
      </div>

      {notices.map((notice) => (
        <div className="rag-notice" key={notice.id} role="alert">
          <AlertCircle size={14} />
          <span>{notice.text}</span>
          <button type="button" aria-label="Dismiss" onClick={() => onDismissNotice(notice.id)}>×</button>
        </div>
      ))}

      <small>{t.documents} · {t.docCount(total, MAX_DOCS)}</small>

      <ul className="rag-doc-list">
        {pending.map((upload) => (
          <li key={upload.id} className="processing">
            <Loader2 size={15} className="spin" />
            <div>
              <span title={upload.name}>{upload.name}</span>
              <em>{t.uploading}</em>
            </div>
          </li>
        ))}
        {documents.map((rawDocument) => {
          const stuck =
            rawDocument.status === "processing" && Date.now() - new Date(rawDocument.created_at).getTime() > STUCK_MS;
          const document: RagDocument = stuck
            ? { ...rawDocument, status: "failed", error: "TIMED_OUT" }
            : rawDocument;
          const docError = document.status === "failed" ? documentErrorText(t, document.error) : null;
          return (
          <li key={document.id} className={document.status}>
            {document.status === "processing" && <Loader2 size={15} className="spin" />}
            {document.status === "ready" && <CheckCircle2 size={15} />}
            {document.status === "failed" && <AlertCircle size={15} />}
            <div>
              <span title={document.name}><FileText size={12} /> {document.name}</span>
              <em title={docError ?? undefined}>
                {document.status === "processing" && t.processing}
                {document.status === "ready" && `${formatSize(document.size_bytes)} · ${t.ready(document.page_count)}`}
                {document.status === "failed" && `${t.failed}: ${docError}`}
              </em>
            </div>
            <button
              type="button"
              aria-label={`${t.viewOriginal}: ${document.name}`}
              title={t.viewOriginal}
              onClick={() => onView(rawDocument)}
            >
              <Eye size={14} />
            </button>
            <button type="button" aria-label={`${t.delete} ${document.name}`} onClick={() => onDelete(rawDocument)}>
              <Trash2 size={14} />
            </button>
          </li>
          );
        })}
      </ul>

      <div className="permission-chip"><LockKeyhole size={14} /> {t.privateNote}</div>
    </aside>
  );
}
