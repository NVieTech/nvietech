import { FormEvent, Fragment, ReactNode, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowRight, Bot, ChevronRight, FileText, MessageSquarePlus, Search, User } from "lucide-react";
import type { AgentStep, Citation, Quota } from "../../../lib/rag/api";
import type { RagStrings } from "./strings";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  citations?: Citation[];
  /** Searches the assistant ran for this answer, in order. */
  steps?: AgentStep[];
  streaming?: boolean;
  error?: boolean;
  grounded?: boolean;
};

type Props = {
  t: RagStrings;
  messages: ChatMessage[];
  quota: Quota | null;
  canAsk: boolean;
  busy: boolean;
  onAsk: (question: string) => void;
  /** Starts a new conversation. The previous one stays recorded on the server. */
  onNewChat: () => void;
  onOpenSource: (citation: Citation) => void;
};

/**
 * Citations use double brackets, [[n]], which the model is told to emit. A single [n] is left as text:
 * documents often contain their own footnotes or references like [1], and those must not become source links.
 */
const CITATION = /\[\[(\d+(?:\s*,\s*\d+)*)\]\]/g;

export function citedNumbers(text: string): Set<number> {
  const numbers = new Set<number>();
  for (const match of text.matchAll(CITATION)) for (const n of match[1].split(",")) numbers.add(Number(n));
  return numbers;
}

/** Renders **bold** and [[n]] citation markers inside a line of text. Unknown ids are dropped. */
function renderInline(text: string, onCite: (n: number) => void, citations: Citation[], active: number | null): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[\[\d+(?:\s*,\s*\d+)*\]\])/g).map((part, index) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const cite = part.match(/^\[\[([\d,\s]+)\]\]$/);
    if (cite) {
      const numbers = cite[1].split(",").map(Number).filter((n) => citations.some((c) => c.n === n));
      return (
        <Fragment key={index}>
          {numbers.map((n) => (
            <button
              type="button"
              className={`cite-marker${active === n ? " active" : ""}`}
              key={n}
              aria-label={`Source ${n}`}
              onClick={() => onCite(n)}
            >
              {n}
            </button>
          ))}
        </Fragment>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

/** Minimal markdown: paragraphs, "- " / "1. " lists, bold, citation markers. */
function AnswerText({
  text,
  citations,
  active,
  onCite,
}: {
  text: string;
  citations: Citation[];
  active: number | null;
  onCite: (n: number) => void;
}) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const items = list.items.map((item, index) => <li key={index}>{renderInline(item, onCite, citations, active)}</li>);
    blocks.push(list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
    list = null;
  };
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      const ordered = Boolean(numbered);
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? numbered)![1]);
      continue;
    }
    flush();
    if (line) blocks.push(<p key={blocks.length}>{renderInline(line.replace(/^#+\s*/, ""), onCite, citations, active)}</p>);
  }
  flush();
  return <div className="live-answer-text">{blocks}</div>;
}

/**
 * PDF text keeps the page's line wraps; join a line onto the previous one when it continues a sentence.
 * Same rule as the server (new uploads arrive already unwrapped); kept for documents ingested earlier.
 */
export function reflow(text: string): string {
  return text.replace(/\n(?=[\p{Ll}(,;]|\d+(?!\d*[.)]\s))/gu, " ").replace(/[ \t]{2,}/g, " ");
}

function citationLocation(citation: Citation, t: RagStrings): string {
  if (citation.rowStart) {
    const rows = t.rows(citation.rowStart, citation.rowEnd ?? citation.rowStart);
    return citation.sheet ? `${citation.sheet} · ${rows}` : rows;
  }
  if (citation.sheet) return citation.sheet;
  return citation.page ? t.page(citation.page) : "";
}

function AssistantMessage({
  message,
  t,
  onOpenSource,
}: {
  message: ChatMessage;
  t: RagStrings;
  onOpenSource: (citation: Citation) => void;
}) {
  // The source last opened in the document panel, highlighted in the answer and the source list.
  const [openCitation, setOpenCitation] = useState<number | null>(null);
  const citations = message.citations ?? [];
  const usedNumbers = citedNumbers(message.text);
  const cited = citations.filter((c) => usedNumbers.has(c.n));
  // If the model answered without [[n]] markers, still show what it was given, rather than no sources.
  const shown = message.streaming || message.error || message.grounded === false ? [] : cited.length ? cited : citations;

  const openSource = (n: number) => {
    const citation = citations.find((item) => item.n === n);
    if (!citation) return;
    setOpenCitation(n);
    onOpenSource(citation);
  };

  return (
    <div className={`live-message assistant${message.error ? " error" : ""}`}>
      <span className="rag-avatar">{message.error ? <AlertCircle size={18} /> : <Bot size={18} />}</span>
      <div>
        {message.steps && message.steps.length > 0 && (
          <ul className="agent-steps" aria-label={t.stepsLabel}>
            {message.steps.map((step, index) => {
              const running = Boolean(message.streaming) && !message.text && index === message.steps!.length - 1;
              return (
                <li key={index} className={running ? "running" : undefined}>
                  <Search size={12} />
                  {step.name === "list_documents"
                    ? t.stepList(running)
                    : t.stepSearch(running, step.query ?? "")}
                </li>
              );
            })}
          </ul>
        )}
        {message.grounded === false && !message.streaming && <small className="live-tag">{t.notFound}</small>}
        {message.text ? (
          <AnswerText
            text={message.streaming ? message.text.replace(/\[\[?[\d,\s]*\]?$/, "") : message.text}
            citations={citations}
            active={openCitation}
            onCite={openSource}
          />
        ) : (
          <div className="typing-dots" aria-label="Loading"><i /><i /><i /></div>
        )}
        {message.streaming && message.text && <span className="stream-caret" />}
        {shown.length > 0 && (
          <div className="source-list">
            <div className="source-list-head">
              {t.sources} <span>{shown.length}</span>
            </div>
            {shown.map((citation) => {
              const open = openCitation === citation.n;
              return (
                <div className={`source-card${open ? " open" : ""}`} key={citation.n}>
                  <button
                    type="button"
                    className="source-card-head"
                    aria-label={`${citation.documentName}: ${t.openSource(citation.page)}`}
                    onClick={() => openSource(citation.n)}
                  >
                    <span className="source-num">{citation.n}</span>
                    <FileText size={14} />
                    <span className="source-name" title={citation.documentName}>{citation.documentName}</span>
                    {citationLocation(citation, t) ? (
                      <span className="source-page">{citationLocation(citation, t)}</span>
                    ) : (
                      <span />
                    )}
                    <ChevronRight size={15} className="source-chevron" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ChatPanel({ t, messages, quota, canAsk, busy, onAsk, onNewChat, onOpenSource }: Props) {
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const outOfQuota = quota?.remaining === 0;
  const disabled = !canAsk || busy || outOfQuota;

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = input.trim();
    if (!question || disabled) return;
    onAsk(question);
    setInput("");
  };

  return (
    <div className="rag-chat live-rag-chat">
      <div className="demo-toolbar">
        <div>
          <strong>{t.toolbar}</strong>
          <small>{t.live}</small>
        </div>
        <div className="demo-toolbar-actions">
          {quota && (
            <span className={`quota-badge${outOfQuota ? " empty" : ""}`}>{t.quota(quota.remaining, quota.limit)}</span>
          )}
          {messages.length > 0 && (
            <button type="button" className="chat-clear" onClick={onNewChat} title={t.newChat} aria-label={t.newChat}>
              <MessageSquarePlus size={15} />
            </button>
          )}
        </div>
      </div>

      <div className="live-messages" ref={listRef} aria-live="polite">
        {messages.length === 0 ? (
          <div className="live-empty">
            <span className="rag-avatar"><Bot size={20} /></span>
            <h3>{t.emptyTitle}</h3>
            <p>{t.emptyBody}</p>
            <small className="live-empty-note">{t.storedNote}</small>
            <div className="rag-question-chips">
              {t.suggestions.map((suggestion) => (
                <button type="button" key={suggestion} disabled={disabled} onClick={() => onAsk(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) =>
            message.role === "user" ? (
              <div className="live-message user" key={message.id}>
                <span className="rag-avatar user-avatar"><User size={16} /></span>
                <p>{message.text}</p>
              </div>
            ) : (
              <AssistantMessage message={message} t={t} key={message.id} onOpenSource={onOpenSource} />
            ),
          )
        )}
      </div>

      <form className="rag-query" onSubmit={submit}>
        <Search size={18} />
        <input
          value={input}
          maxLength={1000}
          disabled={!canAsk || outOfQuota}
          placeholder={canAsk ? t.placeholder : t.placeholderNoDocs}
          onChange={(event) => setInput(event.target.value)}
          aria-label={t.placeholder}
        />
        <button type="submit" disabled={disabled || !input.trim()} aria-label="Send">
          <ArrowRight size={17} />
        </button>
      </form>
    </div>
  );
}
