import { FormEvent, lazy, Suspense, useLayoutEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Database,
  FileText,
  Gauge,
  LayoutDashboard,
  LockKeyhole,
  MessageSquareText,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Users,
  Workflow,
} from "lucide-react";
import { isSupabaseConfigured } from "../../lib/env";

// Loaded on demand so the Supabase client stays out of the main bundle.
const LiveRagWorkspace = lazy(() => import("./rag/LiveRagWorkspace"));
const liveRag = isSupabaseConfigured;

export type DemoKind = "rag" | "data" | "platform";

type DemoPageProps = {
  kind: DemoKind;
};

const demoMeta = {
  rag: {
    eyebrow: "Enterprise AI demo",
    title: "Knowledge that answers with evidence.",
    description:
      "Explore a privacy-aware RAG workspace that retrieves approved enterprise sources and keeps people in control.",
    story:
      "Mai runs a 14-person import/export brokerage. Her approval rules, supplier contracts, and pricing exceptions live across Google Docs, pinned Zalo messages, and her own memory — new hires ask her the same questions every week. Here's what it looks like when that knowledge answers for itself.",
  },
  data: {
    eyebrow: "Data platform demo",
    title: "One operational view, built on governed data.",
    description:
      "Explore a centralized dashboard for migration quality, source health, and decision-ready reporting.",
    story:
      "Duc owns a regional retail chain with 8 branches. Sales sit in the POS vendor's portal, inventory lives in a shared Excel file, and the bank feed is a separate login — so \"is the business healthy today\" takes an afternoon to answer. Here's one view instead of five logins.",
  },
  platform: {
    eyebrow: "Product ecosystem demo",
    title: "CRM and payments in one connected flow.",
    description:
      "Explore a mobile-first customer workspace connected to backend CRM, payment, and operational services.",
    story:
      "Linh runs a boutique marketing agency. Leads arrive through Zalo, Facebook DMs, and email; who-owes-what for invoices is tracked in a notebook. Here's what happens when leads and payments move through one connected workspace instead.",
  },
};

const relatedRoutes = [
  { path: "/demos/rag-agent", label: "RAG agent" },
  { path: "/demos/data-dashboard", label: "Data dashboard" },
  { path: "/demos/crm-payments", label: "CRM & payments" },
];

const ragCollections = ["Operations handbook", "Finance policies", "Product knowledge", "Legal templates"];

const ragQuestions = [
  {
    id: "approval",
    label: "What's our approval process for enterprise purchases?",
    collection: "Finance policies",
    answer:
      "Purchases above the local approval threshold require both the department owner and finance reviewer before a purchase order is issued.",
    citations: [
      { label: "Finance policy · p.12", snippet: "\"Spend over the local threshold requires dual sign-off: department owner, then finance.\"" },
      { label: "Operations handbook · §4.2", snippet: "\"Purchase orders are issued only after both approvals are logged in the system.\"" },
    ],
  },
  {
    id: "refund",
    label: "Can we refund a customer past the 30-day window?",
    collection: "Operations handbook",
    answer:
      "Refunds past 30 days require a manager override and a documented reason code; standard refunds under 30 days are self-serve.",
    citations: [
      { label: "Operations handbook · §6.1", snippet: "\"Standard refund window is 30 days from delivery, self-serve via the support console.\"" },
      { label: "Operations handbook · §6.3", snippet: "\"Exceptions beyond 30 days require manager override and a reason code.\"" },
    ],
  },
  {
    id: "pricing",
    label: "What pricing exception applies to repeat customers?",
    collection: "Product knowledge",
    answer:
      "Customers with 3+ completed orders qualify for a 10% loyalty rate, applied automatically at checkout without manual approval.",
    citations: [
      { label: "Product knowledge · Pricing tiers", snippet: "\"Loyalty rate of 10% applies automatically once a customer reaches 3 completed orders.\"" },
    ],
  },
  {
    id: "privacy",
    label: "How is customer data access controlled here?",
    collection: "Legal templates",
    answer:
      "Permissions are checked before the assistant reads anything. It only uses documents you are allowed to see, and every answer shows where it came from.",
    citations: [
      { label: "Legal templates · Access policy", snippet: "\"Each role can only see the documents it is approved for, and the assistant follows the same rules.\"" },
    ],
  },
];

function RagWorkspace() {
  const [selectedCollection, setSelectedCollection] = useState("Finance policies");
  const [selectedQuestionId, setSelectedQuestionId] = useState(ragQuestions[0].id);
  const [query, setQuery] = useState(ragQuestions[0].label);
  const [expandedCitation, setExpandedCitation] = useState<string | null>(null);
  const [fallback, setFallback] = useState<string | null>(null);

  const activeQuestion = ragQuestions.find((item) => item.id === selectedQuestionId) ?? ragQuestions[0];

  const pickQuestion = (id: string) => {
    const question = ragQuestions.find((item) => item.id === id);
    if (!question) return;
    setSelectedQuestionId(id);
    setQuery(question.label);
    setFallback(null);
    setExpandedCitation(null);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (activeQuestion.collection !== selectedCollection) {
      setFallback(
        `No approved source in "${selectedCollection}" answers this — try "${activeQuestion.collection}" or ask a different question.`,
      );
      setExpandedCitation(null);
      return;
    }
    setFallback(null);
  };

  return (
    <div className="demo-window rag-workspace">
      <aside className="rag-sidebar">
        <div className="demo-brand-mark"><Bot size={18} /> NVie Knowledge</div>
        <small>Approved collections</small>
        {ragCollections.map((item) => (
          <button
            className={selectedCollection === item ? "selected" : ""}
            type="button"
            key={item}
            onClick={() => setSelectedCollection(item)}
          >
            <FileText size={15} /> {item}
          </button>
        ))}
        <div className="permission-chip"><LockKeyhole size={14} /> Access filtered</div>
      </aside>
      <div className="rag-chat">
        <div className="demo-toolbar">
          <span>Enterprise assistant</span>
          <span className="demo-status"><i /> Private workspace</span>
        </div>
        <div className="rag-question-chips">
          {ragQuestions.map((item) => (
            <button
              className={selectedQuestionId === item.id ? "selected" : ""}
              type="button"
              key={item.id}
              onClick={() => pickQuestion(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="rag-answer">
          <span className="rag-avatar"><Bot size={20} /></span>
          <div>
            <small>{fallback ? "No match found" : "Grounded answer"}</small>
            <p>{fallback ?? activeQuestion.answer}</p>
            {!fallback && (
              <div className="citation-row">
                {activeQuestion.citations.map((citation) => (
                  <div className="citation-item" key={citation.label}>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCitation(expandedCitation === citation.label ? null : citation.label)
                      }
                    >
                      {citation.label}
                    </button>
                    {expandedCitation === citation.label && (
                      <p className="citation-snippet">{citation.snippet}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <form className="rag-query" onSubmit={submit}>
          <Search size={18} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} />
          <button type="submit"><ArrowRight size={17} /></button>
        </form>
      </div>
    </div>
  );
}

const dashboardTabs = ["Executive overview", "Migration quality", "Source systems", "Reconciliation"] as const;
type DashboardTab = (typeof dashboardTabs)[number];

const dashboardTabData: Record<
  Exclude<DashboardTab, "Source systems">,
  {
    heading: string;
    metrics: { icon: typeof Database; label: string; value: string; breakdown: string[] }[];
    bars7: number[];
    bars30: number[];
    chartLabel: string;
  }
> = {
  "Executive overview": {
    heading: "Executive command center",
    metrics: [
      { icon: Database, label: "Mapped records", value: "1.24M", breakdown: ["Branch 1: 310k", "Branch 2: 298k", "Branch 3–8: 632k"] },
      { icon: CheckCircle2, label: "Validated", value: "98.6%", breakdown: ["Branch 1: 99.1%", "Branch 2: 97.8%", "Branch 3–8: 98.5% avg"] },
      { icon: RefreshCw, label: "Active sources", value: "08", breakdown: ["POS portal", "Inventory spreadsheet", "Bank feed", "+5 branch feeds"] },
    ],
    bars7: [42, 58, 53, 72, 66, 84, 78],
    bars30: [32, 49, 43, 61, 58, 76, 68, 88],
    chartLabel: "Revenue trend",
  },
  "Migration quality": {
    heading: "Migration quality",
    metrics: [
      { icon: CheckCircle2, label: "Rows passing checks", value: "96.2%", breakdown: ["Schema checks: 99.1%", "Range checks: 95.0%", "Duplicate checks: 94.6%"] },
      { icon: RefreshCw, label: "Re-run jobs this week", value: "03", breakdown: ["Branch 4 inventory import", "Bank feed reconciliation", "POS nightly sync"] },
      { icon: Database, label: "Fields mapped", value: "214", breakdown: ["POS schema: 142", "Inventory schema: 48", "Bank schema: 24"] },
    ],
    bars7: [61, 64, 70, 74, 69, 80, 83],
    bars30: [55, 59, 62, 68, 71, 75, 79, 85],
    chartLabel: "Pass-rate trend",
  },
  Reconciliation: {
    heading: "Reconciliation",
    metrics: [
      { icon: Database, label: "Unmatched transactions", value: "17", breakdown: ["Bank feed vs POS: 11", "Inventory vs sales: 6"] },
      { icon: CheckCircle2, label: "Auto-matched", value: "94.4%", breakdown: ["Same-day match: 88%", "Matched within 48h: 6.4%"] },
      { icon: RefreshCw, label: "Open since last close", value: "2 days", breakdown: ["Branch 4: 2 days", "All others: closed"] },
    ],
    bars7: [70, 68, 74, 77, 72, 81, 86],
    bars30: [60, 63, 66, 70, 74, 78, 82, 87],
    chartLabel: "Match-rate trend",
  },
};

const dashboardSources = [
  { name: "POS portal", status: "Connected" as const },
  { name: "Inventory spreadsheet", status: "Needs sync" as const },
  { name: "Bank feed", status: "Connected" as const },
];

function DataWorkspace() {
  const [range, setRange] = useState("30 days");
  const [activeTab, setActiveTab] = useState<DashboardTab>("Executive overview");
  const [expandedMetric, setExpandedMetric] = useState<string | null>(null);
  const [sources, setSources] = useState(dashboardSources);

  const tabData = activeTab === "Source systems" ? null : dashboardTabData[activeTab];
  const bars = useMemo(() => {
    if (!tabData) return [];
    return range === "7 days" ? tabData.bars7 : tabData.bars30;
  }, [tabData, range]);

  const selectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    setExpandedMetric(null);
  };

  const connectNewSource = () => {
    setSources((current) => [...current, { name: `Branch ${current.length + 1} feed`, status: "Needs sync" }]);
  };

  return (
    <div className="demo-window dashboard-workspace">
      <aside className="dashboard-sidebar">
        <div className="demo-brand-mark"><LayoutDashboard size={18} /> Central view</div>
        {dashboardTabs.map((item) => (
          <button className={activeTab === item ? "selected" : ""} type="button" key={item} onClick={() => selectTab(item)}>
            {item}
          </button>
        ))}
      </aside>
      <div className="dashboard-main">
        <div className="demo-toolbar">
          <div>
            <small>Operations</small>
            <strong>{tabData ? tabData.heading : "Source systems"}</strong>
          </div>
          {tabData && (
            <div className="range-switch">
              {["7 days", "30 days"].map((item) => (
                <button className={range === item ? "selected" : ""} type="button" onClick={() => setRange(item)} key={item}>{item}</button>
              ))}
            </div>
          )}
        </div>

        {tabData ? (
          <>
            <div className="metric-grid">
              {tabData.metrics.map((metric) => (
                <article
                  key={metric.label}
                  className="metric-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => setExpandedMetric(expandedMetric === metric.label ? null : metric.label)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setExpandedMetric(expandedMetric === metric.label ? null : metric.label);
                    }
                  }}
                >
                  <metric.icon size={18} />
                  <span>{metric.label}</span>
                  <strong>{metric.value}</strong>
                  <small>Mock dataset</small>
                </article>
              ))}
            </div>
            {expandedMetric && (
              <div className="metric-breakdown">
                <strong>By branch / source</strong>
                <ul>
                  {tabData.metrics.find((metric) => metric.label === expandedMetric)?.breakdown.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="dashboard-chart">
              <div><strong>{tabData.chartLabel}</strong><small>Illustrative values</small></div>
              <div className="dashboard-bars">
                {bars.map((height, index) => <span style={{ height: `${height}%` }} key={index} />)}
              </div>
            </div>
          </>
        ) : (
          <div className="dashboard-sources">
            {sources.map((source) => (
              <article key={source.name}>
                <span>{source.name}</span>
                <small className={`source-status ${source.status === "Connected" ? "ok" : "warn"}`}>{source.status}</small>
              </article>
            ))}
            <button type="button" className="mobile-primary" onClick={connectNewSource}>
              Connect new source
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const crmStages = ["Qualified", "Proposal", "Review", "Won"] as const;
type CrmStage = (typeof crmStages)[number];

type Customer = {
  name: string;
  stage: CrmStage;
  notes: string;
  lastTouch: string;
};

type Invoice = {
  id: string;
  label: string;
  amount: string;
  status: "Sent" | "Overdue" | "Paid";
};

const initialCustomers: Customer[] = [
  { name: "Bright Retail", stage: "Qualified", notes: "Came in via Facebook ad, asked about seasonal campaign package.", lastTouch: "Zalo message, 2 days ago" },
  { name: "Lotus Health", stage: "Proposal", notes: "Sent proposal for quarterly content retainer, awaiting sign-off.", lastTouch: "Email, yesterday" },
  { name: "Northstar Co.", stage: "Review", notes: "Reviewing final contract terms with their ops lead.", lastTouch: "Call, this morning" },
];

const initialInvoices: Invoice[] = [
  { id: "INV-204", label: "Lotus Health — Q1 retainer", amount: "$4,200", status: "Sent" },
  { id: "INV-198", label: "Bright Retail — campaign setup", amount: "$1,850", status: "Overdue" },
];

function PlatformWorkspace() {
  const [view, setView] = useState<"pipeline" | "payments">("pipeline");
  const [customers, setCustomers] = useState<Customer[]>(initialCustomers);
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices);
  const [nextInvoiceNumber, setNextInvoiceNumber] = useState(205);
  const [backendLog, setBackendLog] = useState<string[]>([]);

  const logActivity = (entry: string) => {
    setBackendLog((current) => [entry, ...current].slice(0, 5));
  };

  const toggleCustomer = (name: string) => {
    setSelectedCustomer((current) => (current === name ? null : name));
  };

  const advanceStage = (name: string) => {
    const customer = customers.find((item) => item.name === name);
    if (!customer) return;
    const currentIndex = crmStages.indexOf(customer.stage);
    if (currentIndex === crmStages.length - 1) return;
    const nextStage = crmStages[currentIndex + 1];
    setCustomers((current) =>
      current.map((item) => (item.name === name ? { ...item, stage: nextStage } : item)),
    );
    logActivity(`CRM workflow API: ${name} moved to ${nextStage}`);
  };

  const createPaymentRequest = () => {
    const id = `INV-${nextInvoiceNumber}`;
    const newInvoice: Invoice = { id, label: "New payment request", amount: "$—", status: "Sent" };
    setInvoices((current) => [...current, newInvoice]);
    setNextInvoiceNumber((current) => current + 1);
    logActivity(`Payment service: ${id} created`);
  };

  const markPaid = (id: string) => {
    setInvoices((current) => current.map((invoice) => (invoice.id === id ? { ...invoice, status: "Paid" } : invoice)));
    logActivity(`Payment service: ${id} marked paid`);
  };

  const selected = customers.find((customer) => customer.name === selectedCustomer) ?? null;

  return (
    <div className="demo-window platform-workspace-demo">
      <div className="mobile-demo">
        <div className="mobile-demo-notch" />
        <div className="mobile-demo-head">
          <small>Tuesday, 9:41</small>
          <span>NVie CRM</span>
        </div>
        <p className="mobile-greeting">Good morning, Linh</p>
        <div className="mobile-switch">
          <button className={view === "pipeline" ? "selected" : ""} onClick={() => setView("pipeline")} type="button">Pipeline</button>
          <button className={view === "payments" ? "selected" : ""} onClick={() => setView("payments")} type="button">Payments</button>
        </div>
        {view === "pipeline" ? (
          <div className="mobile-content">
            <article><small>Active customers</small><strong>{customers.length}</strong><Users size={20} /></article>
            {customers.map((customer) => (
              <div key={customer.name}>
                <div
                  className="customer-row"
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleCustomer(customer.name)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      toggleCustomer(customer.name);
                    }
                  }}
                >
                  <span>{customer.name}</span>
                  <small>{customer.stage}</small>
                </div>
                {selected?.name === customer.name && (
                  <div className="customer-detail">
                    <p>{customer.notes}</p>
                    <small>Last touch: {customer.lastTouch}</small>
                    <button
                      type="button"
                      className="mobile-primary"
                      disabled={customer.stage === "Won"}
                      onClick={() => advanceStage(customer.name)}
                    >
                      {customer.stage === "Won" ? "Won" : "Advance stage"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="mobile-content">
            <article><small>Pending payments</small><strong>{invoices.filter((invoice) => invoice.status !== "Paid").length}</strong><ReceiptText size={20} /></article>
            <button className="mobile-primary" type="button" onClick={createPaymentRequest}>Create payment request</button>
            {invoices.map((invoice) => (
              <div className="invoice-row" key={invoice.id}>
                <div>
                  <span>{invoice.label}</span>
                  <small>{invoice.amount}</small>
                </div>
                <div className="invoice-row-actions">
                  <small className={`invoice-status ${invoice.status.toLowerCase()}`}>{invoice.status}</small>
                  {invoice.status !== "Paid" && (
                    <button type="button" onClick={() => markPaid(invoice.id)}>
                      <Check size={13} /> Mark paid
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="backend-console">
        <div className="demo-toolbar"><strong>Backend operations</strong><span className="demo-status"><i /> Systems healthy</span></div>
        {[
          [Workflow, "CRM workflow API", "Connected"],
          [ReceiptText, "Payment service", "Ready"],
          [ShieldCheck, "Compliance log", "Recording"],
          [Gauge, "Monitoring", "Healthy"],
        ].map(([Icon, title, status]) => (
          <article key={title as string}>
            <span><Icon size={19} /></span>
            <div><strong>{title as string}</strong><small>Service boundary</small></div>
            <small>{status as string}</small>
          </article>
        ))}
        <div className="activity-log">
          <small>Recent activity</small>
          {backendLog.length === 0 ? (
            <p>No activity yet — advance a customer's stage or create a payment request.</p>
          ) : (
            <ul>
              {backendLog.map((entry, index) => (
                <li key={`${entry}-${index}`}>{entry}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DemoPage({ kind }: DemoPageProps) {
  const meta = demoMeta[kind];
  const location = useLocation();
  const isLive = kind === "rag" && liveRag;

  // Client-side navigation keeps the previous page's scroll offset, which would drop the
  // visitor somewhere below the demo. Land on the workspace for "#demo" links, else the top.
  useLayoutEffect(() => {
    const stage = location.hash === "#demo" ? document.getElementById("demo") : null;
    if (stage) stage.scrollIntoView({ behavior: "instant", block: "start" });
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname, location.hash]);

  return (
    <div className="demo-page">
      <header className="demo-header">
        <div className="container demo-nav">
          <Link className="logo" to="/" aria-label="NVieTech home">
            <img src={`${import.meta.env.BASE_URL}assets/nvietech-logo-dark.svg`} alt="NVieTech" />
          </Link>
          <nav aria-label="Demo navigation">
            <Link to="/"><ArrowLeft size={15} /> Portfolio</Link>
            {relatedRoutes.map((route) => (
              <Link className={location.pathname === route.path ? "active" : ""} to={route.path} key={route.path}>
                {route.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main>
        <section className="demo-hero">
          <div className="container">
            <p className="eyebrow">{meta.eyebrow}</p>
            <h1>{meta.title}</h1>
            <p>{meta.description}</p>
            <p className="demo-story">{meta.story}</p>
            <div className="demo-disclaimer">
              {isLive ? (
                <>
                  <span>Live demo</span>
                  <p>
                    Upload your own PDF, Word, Excel, CSV, TXT or MD files (up to 5, 10 MB each) and ask questions. Files are
                    private to this browser session; please don&apos;t upload sensitive data. Questions are limited
                    to 5 per hour.
                  </p>
                </>
              ) : (
                <>
                  <span>Interactive prototype</span>
                  <p>All names, records, metrics, and transactions on this page are mock data.</p>
                </>
              )}
            </div>
          </div>
        </section>

        <section className="demo-stage-section" id="demo">
          <div className="container">
            {kind === "rag" &&
              (isLive ? (
                <Suspense fallback={<div className="demo-window live-rag-gate" />}>
                  <LiveRagWorkspace />
                </Suspense>
              ) : (
                <RagWorkspace />
              ))}
            {kind === "data" && <DataWorkspace />}
            {kind === "platform" && <PlatformWorkspace />}
          </div>
        </section>

        {(kind === "rag" || kind === "data") && (
          <section className="demo-trust">
            <div className="container">
              <div className="section-heading">
                <p className="eyebrow">Data trust & legal readiness</p>
                <h2>Controls designed around the data, people, and jurisdiction.</h2>
              </div>
              <div className="trust-grid">
                <article><LockKeyhole size={22} /><h3>Purpose & access</h3><p>Purpose limitation, least-privilege access, and retrieval filtering reduce unnecessary exposure.</p></article>
                <article><ShieldCheck size={22} /><h3>GDPR-ready workflows</h3><p>Support for data inventories, lawful-basis decisions, data subject requests, DPIAs, and processor obligations.</p></article>
                <article><Database size={22} /><h3>Residency & retention</h3><p>Deployment region, retention periods, deletion, backups, and subprocessors are agreed per engagement.</p></article>
                <article><MessageSquareText size={22} /><h3>RAG accountability</h3><p>Citations, audit events, evaluation, guardrails, and human review help make generated answers traceable.</p></article>
              </div>
              <p className="legal-note">
                Legal requirements vary by organization, data category, and jurisdiction. NVieTech
                implements agreed technical and organizational controls; the client and qualified
                legal counsel confirm controller/processor roles and applicable obligations.
              </p>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
