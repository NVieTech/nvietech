import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { useLanguage } from "../../../i18n";
import {
  askStream,
  type Citation,
  deleteDocument,
  fetchChatQuota,
  listDocuments,
  type Quota,
  removeOrphanFiles,
  STUCK_MS,
  RagApiError,
  type RagDocument,
  subscribeDocuments,
  uploadDocument,
  validateFile,
} from "../../../lib/rag/api";
import { turnstileSiteKey } from "../../../lib/env";
import { getSession, signInAnonymously } from "../../../lib/supabase";
import ChatPanel, { type ChatMessage } from "./ChatPanel";
import DocumentPanel, { type Notice, type PendingUpload } from "./DocumentPanel";
import DocumentViewer, { type ViewerTarget } from "./DocumentViewer";
import { minutesUntil, ragStrings, type RagStrings } from "./strings";
import Turnstile from "./Turnstile";

type SessionState = { status: "loading" } | { status: "captcha" } | { status: "error" } | { status: "ready"; userId: string };

const HISTORY_TURNS = 6;
const POLL_MS = 3000;

function errorText(t: RagStrings, error: unknown, action: "chat" | "upload"): string {
  if (error instanceof RagApiError) {
    const minutes = minutesUntil(error.resetAt);
    switch (error.code) {
      case "RATE_LIMITED":
        return action === "chat" ? t.errors.RATE_LIMITED(minutes) : t.errors.UPLOAD_RATE_LIMITED(minutes);
      case "IP_RATE_LIMITED":
        return t.errors.IP_RATE_LIMITED(minutes);
      case "SYSTEM_BUSY":
        return t.errors.SYSTEM_BUSY(minutes);
      case "UNAUTHORIZED":
        return t.errors.EXPIRED;
      case "STREAM_FAILED":
      case "NO_STREAM":
        return t.errors.INTERRUPTED;
      default: {
        // Server text is never shown: it is English-only and may be technical.
        const plain = t.errors as Record<string, unknown>;
        const text = plain[error.code];
        return typeof text === "string" ? text : t.errors.generic;
      }
    }
  }
  return t.errors.generic;
}

const newId = () => crypto.randomUUID();

// The server-side thread survives a reload of the tab (sessionStorage), so one conversation is not split
// into several threads. Keyed by user: a new anonymous session starts its own thread.
const threadKey = (userId: string) => `rag-thread:${userId}`;

function loadThreadId(userId: string): string | null {
  try {
    return sessionStorage.getItem(threadKey(userId));
  } catch {
    return null; // Storage blocked (privacy mode): keep the thread in memory only.
  }
}

function saveThreadId(userId: string, threadId: string | null): void {
  try {
    if (threadId) sessionStorage.setItem(threadKey(userId), threadId);
    else sessionStorage.removeItem(threadKey(userId));
  } catch {
    // Storage blocked: the thread lasts until the tab is reloaded.
  }
}

export default function LiveRagWorkspace() {
  const { lang } = useLanguage();
  const t = ragStrings[lang];

  const [session, setSession] = useState<SessionState>({ status: "loading" });
  const [documents, setDocuments] = useState<RagDocument[]>([]);
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [viewing, setViewing] = useState<ViewerTarget | null>(null);
  const closeViewer = useCallback(() => setViewing(null), []);
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  // Server-side conversation the chat is recorded in; "New chat" drops it so the next question starts a new one.
  const threadIdRef = useRef<string | null>(null);

  const userId = session.status === "ready" ? session.userId : null;

  useEffect(() => {
    threadIdRef.current = userId ? loadThreadId(userId) : null;
  }, [userId]);

  const setThreadId = useCallback(
    (threadId: string | null) => {
      threadIdRef.current = threadId;
      if (userId) saveThreadId(userId, threadId);
    },
    [userId],
  );

  const pushNotice = useCallback((text: string) => {
    setNotices((current) => [...current.slice(-2), { id: newId(), text }]);
  }, []);

  const startSession = useCallback(async (captchaToken?: string) => {
    try {
      const created = await signInAnonymously(captchaToken);
      setSession({ status: "ready", userId: created.user.id });
    } catch {
      setSession({ status: "error" });
    }
  }, []);

  // Reuse the stored anonymous session, or create one (behind Turnstile when configured).
  useEffect(() => {
    let cancelled = false;
    void getSession().then((existing) => {
      if (cancelled) return;
      if (existing) setSession({ status: "ready", userId: existing.user.id });
      else if (turnstileSiteKey) setSession({ status: "captcha" });
      else void startSession();
    });
    return () => {
      cancelled = true;
      abortRef.current?.abort();
    };
  }, [startSession]);

  const refreshDocuments = useCallback(async () => {
    try {
      setDocuments(await listDocuments());
    } catch {
      // Keep the last known list; the next poll or realtime event retries.
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    void listDocuments()
      .then((list) => {
        setDocuments(list);
        return removeOrphanFiles(userId, list);
      })
      .catch(() => undefined);
    fetchChatQuota().then(setQuota).catch(() => undefined);
    return subscribeDocuments(userId, () => void refreshDocuments());
  }, [userId, refreshDocuments]);

  // When the hourly quota runs out, refresh it once the window resets so the input unlocks on its own.
  useEffect(() => {
    if (!quota || quota.remaining > 0 || !quota.resetAt) return;
    const delay = Math.max(1000, new Date(quota.resetAt).getTime() - Date.now() + 1000);
    const timer = window.setTimeout(() => {
      fetchChatQuota().then(setQuota).catch(() => undefined);
    }, Math.min(delay, 2 ** 31 - 1));
    return () => window.clearTimeout(timer);
  }, [quota]);

  // Polling fallback while anything is still processing (in case Realtime is unavailable).
  const hasProcessing = documents.some(
    (document) => document.status === "processing" && Date.now() - new Date(document.created_at).getTime() < STUCK_MS,
  );
  useEffect(() => {
    if (!hasProcessing) return;
    const timer = window.setInterval(() => void refreshDocuments(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [hasProcessing, refreshDocuments]);

  const handleFiles = async (files: File[]) => {
    if (!userId) return;
    let count = documents.length + pending.length;
    for (const file of files) {
      const problem = validateFile(file, count);
      if (problem) {
        pushNotice(`${file.name}: ${errorText(t, new RagApiError(400, problem, ""), "upload")}`);
        if (problem === "DOC_LIMIT") break;
        continue;
      }
      count += 1;
      const upload = { id: newId(), name: file.name };
      setPending((current) => [...current, upload]);
      try {
        const { document } = await uploadDocument(file, userId);
        setDocuments((current) => [document, ...current.filter((item) => item.id !== document.id)]);
      } catch (error) {
        count -= 1;
        pushNotice(`${file.name}: ${errorText(t, error, "upload")}`);
      } finally {
        setPending((current) => current.filter((item) => item.id !== upload.id));
      }
    }
  };

  const handleDelete = async (document: RagDocument) => {
    setDocuments((current) => current.filter((item) => item.id !== document.id));
    setViewing((current) => (current?.document.id === document.id ? null : current));
    try {
      await deleteDocument(document);
    } catch (error) {
      pushNotice(errorText(t, error, "upload"));
      void refreshDocuments();
    }
  };

  const openCitation = (citation: Citation) => {
    const document = documents.find((item) => item.id === citation.documentId);
    if (!document) {
      pushNotice(t.errors.SOURCE_GONE);
      return;
    }
    setViewing({ document, page: citation.page, chunkIndex: citation.chunkIndex, snippet: citation.snippet });
  };

  const updateMessage = (id: string, patch: (message: ChatMessage) => ChatMessage) => {
    setMessages((current) => current.map((message) => (message.id === id ? patch(message) : message)));
  };

  const newChat = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    setThreadId(null);
    setBusy(false);
  };

  const ask = async (question: string) => {
    if (busy) return;
    const history = messages
      .filter((message) => !message.error && message.text)
      .slice(-HISTORY_TURNS)
      .map((message) => ({ role: message.role, content: message.text }));
    const answerId = newId();
    setMessages((current) => [
      ...current,
      { id: newId(), role: "user", text: question },
      { id: answerId, role: "assistant", text: "", streaming: true },
    ]);
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { grounded } = await askStream({
        question,
        history,
        threadId: threadIdRef.current,
        signal: controller.signal,
        onMeta: ({ citations, quota: nextQuota, threadId }) => {
          // A chat cleared mid-answer has already moved on to a new thread.
          if (!controller.signal.aborted && threadId && threadId !== threadIdRef.current) setThreadId(threadId);
          setQuota(nextQuota);
          updateMessage(answerId, (message) => ({ ...message, citations }));
        },
        onDelta: (text) => updateMessage(answerId, (message) => ({ ...message, text: message.text + text })),
        onRetract: () => updateMessage(answerId, (message) => ({ ...message, text: "" })),
        onTool: (step) => updateMessage(answerId, (message) => ({ ...message, steps: [...(message.steps ?? []), step] })),
      });
      updateMessage(answerId, (message) => ({ ...message, streaming: false, grounded }));
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof RagApiError && error.code === "RATE_LIMITED") {
        setQuota((current) => (current ? { ...current, remaining: 0, resetAt: error.resetAt ?? current.resetAt } : current));
      }
      updateMessage(answerId, (message) => ({
        ...message,
        streaming: false,
        error: true,
        text: message.text ? `${message.text}\n\n${errorText(t, error, "chat")}` : errorText(t, error, "chat"),
      }));
    } finally {
      if (abortRef.current === controller) setBusy(false);
    }
  };

  if (session.status !== "ready") {
    return (
      <div className="demo-window live-rag-gate">
        {session.status === "loading" && (
          <p><Loader2 size={18} className="spin" /> {t.connecting}</p>
        )}
        {session.status === "captcha" && (
          <div>
            <p><ShieldCheck size={18} /> {t.verifyHuman}</p>
            <Turnstile siteKey={turnstileSiteKey} onToken={(token) => void startSession(token)} />
          </div>
        )}
        {session.status === "error" && <p role="alert">{t.sessionError}</p>}
      </div>
    );
  }

  const hasReadyDocument = documents.some((document) => document.status === "ready");

  return (
    <div className="demo-window rag-workspace live-rag-workspace">
      <DocumentPanel
        t={t}
        documents={documents}
        pending={pending}
        notices={notices}
        onFiles={(files) => void handleFiles(files)}
        onDelete={(document) => void handleDelete(document)}
        onView={(document) => setViewing({ document })}
        onDismissNotice={(id) => setNotices((current) => current.filter((notice) => notice.id !== id))}
      />
      <ChatPanel t={t} messages={messages} quota={quota} canAsk={hasReadyDocument} busy={busy} onAsk={(q) => void ask(q)} onNewChat={newChat} onOpenSource={openCitation} />
      {viewing && <DocumentViewer t={t} target={viewing} onClose={closeViewer} />}
    </div>
  );
}
