import { FormEvent, useState } from "react";
import { ArrowUp, Bot, CheckCircle2, Headphones, Send, X } from "lucide-react";

type Message = {
  role: "assistant" | "user";
  text: string;
};

const suggestedQuestions = [
  "How do you protect RAG data?",
  "What can the data dashboard do?",
  "Can I speak with a person?",
];

function getMockAnswer(question: string) {
  const normalized = question.toLowerCase();

  if (normalized.includes("privacy") || normalized.includes("gdpr") || normalized.includes("protect")) {
    return "We design for data minimization, purpose limitation, role-based access, retention controls, audit trails, and deletion workflows. For RAG, retrieval can be permission-aware and responses can include citations. Final GDPR roles and legal obligations are confirmed with the client’s legal counsel.";
  }

  if (normalized.includes("rag") || normalized.includes("agent") || normalized.includes("knowledge")) {
    return "The RAG demo shows a private enterprise knowledge assistant that retrieves approved internal sources, respects access boundaries, and gives cited answers instead of unsupported responses.";
  }

  if (normalized.includes("dashboard") || normalized.includes("migration") || normalized.includes("data")) {
    return "The data demo consolidates source systems into a governed model, shows migration quality checks, and presents centralized operational reporting.";
  }

  if (normalized.includes("crm") || normalized.includes("payment") || normalized.includes("mobile")) {
    return "The CRM and payment demo combines a mobile customer workflow with backend services for pipeline activity, payment requests, and transaction operations.";
  }

  if (normalized.includes("person") || normalized.includes("human") || normalized.includes("support")) {
    return "I can open the human-support form for you. This portfolio currently uses a UI-only demo, so requests are confirmed on screen but are not sent or stored.";
  }

  return "I’m a frontend demo assistant. I can explain NVieTech’s RAG, data migration, CRM/payment work, delivery approach, and privacy-by-design practices. For a real conversation, choose “Human support.”";
}

export default function Assistant() {
  const [open, setOpen] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: "Hi, I’m NVie Assist. Ask me about our projects, delivery approach, or data privacy.",
    },
  ]);

  const ask = (question: string) => {
    const cleanQuestion = question.trim();
    if (!cleanQuestion) return;
    setMessages((current) => [
      ...current,
      { role: "user", text: cleanQuestion },
      { role: "assistant", text: getMockAnswer(cleanQuestion) },
    ]);
    setInput("");
  };

  const submitQuestion = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    ask(input);
  };

  const submitSupport = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="assistant-root">
      {open && (
        <section className="assistant-panel" aria-label="NVie Assist chat">
          <header className="assistant-header">
            <div className="assistant-identity">
              <span>
                <Bot size={19} />
              </span>
              <div>
                <strong>NVie Assist</strong>
                <small>Interactive UI demo</small>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close assistant">
              <X size={18} />
            </button>
          </header>

          {!showSupport ? (
            <>
              <div className="assistant-messages" aria-live="polite">
                {messages.map((message, index) => (
                  <p className={`assistant-message ${message.role}`} key={`${message.role}-${index}`}>
                    {message.text}
                  </p>
                ))}
              </div>
              {messages.length < 4 && (
                <div className="assistant-suggestions">
                  {suggestedQuestions.map((question) => (
                    <button type="button" key={question} onClick={() => ask(question)}>
                      {question}
                    </button>
                  ))}
                </div>
              )}
              <form className="assistant-input" onSubmit={submitQuestion}>
                <label className="sr-only" htmlFor="assistant-question">
                  Ask NVie Assist a question
                </label>
                <input
                  id="assistant-question"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder="Ask a simple question…"
                />
                <button type="submit" aria-label="Send question">
                  <Send size={17} />
                </button>
              </form>
              <button className="human-support-link" type="button" onClick={() => setShowSupport(true)}>
                <Headphones size={16} />
                Request human support
              </button>
            </>
          ) : submitted ? (
            <div className="support-success">
              <CheckCircle2 size={30} />
              <h3>Request captured in this demo</h3>
              <p>
                No data was sent or stored. In production, this step can connect to your helpdesk,
                email, or CRM after consent and retention rules are configured.
              </p>
              <button type="button" onClick={() => { setSubmitted(false); setShowSupport(false); }}>
                Back to assistant
              </button>
            </div>
          ) : (
            <form className="support-form" onSubmit={submitSupport}>
              <button className="support-back" type="button" onClick={() => setShowSupport(false)}>
                <ArrowUp size={15} /> Back to chat
              </button>
              <h3>Talk with a specialist</h3>
              <p>This is a UI-only form. Submitted details are not transmitted or stored.</p>
              <label>
                Work email
                <input type="email" placeholder="name@company.com" required />
              </label>
              <label>
                What would you like to discuss?
                <textarea rows={4} placeholder="Tell us about your project…" required />
              </label>
              <label className="support-consent">
                <input type="checkbox" required />
                <span>I consent to being contacted about this request.</span>
              </label>
              <button className="button button-primary" type="submit">
                Preview request
              </button>
            </form>
          )}
        </section>
      )}

      <button
        className="assistant-trigger"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X size={19} /> : <Bot size={20} />}
        <span>{open ? "Close" : "Ask NVie"}</span>
      </button>
    </div>
  );
}
