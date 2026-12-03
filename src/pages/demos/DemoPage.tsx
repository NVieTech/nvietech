import { FormEvent, useMemo, useState } from "react";
import { Link } from "react-router";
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
  },
  data: {
    eyebrow: "Data platform demo",
    title: "One operational view, built on governed data.",
    description:
      "Explore a centralized dashboard for migration quality, source health, and decision-ready reporting.",
  },
  platform: {
    eyebrow: "Product ecosystem demo",
    title: "CRM and payments in one connected flow.",
    description:
      "Explore a mobile-first customer workspace connected to backend CRM, payment, and operational services.",
  },
};

const relatedRoutes = [
  { path: "/demos/rag-agent", label: "RAG agent" },
  { path: "/demos/data-dashboard", label: "Data dashboard" },
  { path: "/demos/crm-payments", label: "CRM & payments" },
];

function RagWorkspace() {
  const [query, setQuery] = useState("What is our approval process for enterprise purchases?");
  const [answer, setAnswer] = useState(
    "Purchases above the local approval threshold require both the department owner and finance reviewer before a purchase order is issued.",
  );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAnswer(
      query.toLowerCase().includes("privacy")
        ? "Access is evaluated before retrieval. Only authorized document chunks are used, and the answer includes traceable citations."
        : "The agent found a grounded answer across the approved knowledge base. Review the cited sources before taking action.",
    );
  };

  return (
    <div className="demo-window rag-workspace">
      <aside className="rag-sidebar">
        <div className="demo-brand-mark"><Bot size={18} /> NVie Knowledge</div>
        <small>Approved collections</small>
        {["Operations handbook", "Finance policies", "Product knowledge", "Legal templates"].map((item, index) => (
          <button className={index === 1 ? "selected" : ""} type="button" key={item}>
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
        <div className="rag-answer">
          <span className="rag-avatar"><Bot size={20} /></span>
          <div>
            <small>Grounded answer</small>
            <p>{answer}</p>
            <div className="citation-row">
              <span>Finance policy · p.12</span>
              <span>Operations handbook · §4.2</span>
            </div>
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

function DataWorkspace() {
  const [range, setRange] = useState("30 days");
  const bars = useMemo(() => range === "7 days" ? [42, 58, 53, 72, 66, 84, 78] : [32, 49, 43, 61, 58, 76, 68, 88], [range]);

  return (
    <div className="demo-window dashboard-workspace">
      <aside className="dashboard-sidebar">
        <div className="demo-brand-mark"><LayoutDashboard size={18} /> Central view</div>
        {["Executive overview", "Migration quality", "Source systems", "Reconciliation"].map((item, index) => (
          <button className={index === 0 ? "selected" : ""} type="button" key={item}>{item}</button>
        ))}
      </aside>
      <div className="dashboard-main">
        <div className="demo-toolbar">
          <div>
            <small>Operations</small>
            <strong>Migration command center</strong>
          </div>
          <div className="range-switch">
            {["7 days", "30 days"].map((item) => (
              <button className={range === item ? "selected" : ""} type="button" onClick={() => setRange(item)} key={item}>{item}</button>
            ))}
          </div>
        </div>
        <div className="metric-grid">
          <article><Database size={18} /><span>Mapped records</span><strong>1.24M</strong><small>Mock dataset</small></article>
          <article><CheckCircle2 size={18} /><span>Validated</span><strong>98.6%</strong><small>Mock dataset</small></article>
          <article><RefreshCw size={18} /><span>Active sources</span><strong>08</strong><small>Mock dataset</small></article>
        </div>
        <div className="dashboard-chart">
          <div><strong>Data quality trend</strong><small>Illustrative values</small></div>
          <div className="dashboard-bars">
            {bars.map((height, index) => <span style={{ height: `${height}%` }} key={index} />)}
          </div>
        </div>
      </div>
    </div>
  );
}

function PlatformWorkspace() {
  const [view, setView] = useState<"pipeline" | "payments">("pipeline");
  const [notice, setNotice] = useState("");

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
            <article><small>Active customers</small><strong>128</strong><Users size={20} /></article>
            {["Bright Retail", "Lotus Health", "Northstar Co."].map((name, index) => (
              <div className="customer-row" key={name}><span>{name}</span><small>{["Qualified", "Proposal", "Review"][index]}</small></div>
            ))}
          </div>
        ) : (
          <div className="mobile-content">
            <article><small>Pending payments</small><strong>$24.8k</strong><ReceiptText size={20} /></article>
            <button className="mobile-primary" type="button" onClick={() => setNotice("Mock payment request prepared")}>Create payment request</button>
            {notice && <p className="mobile-notice"><Check size={14} /> {notice}</p>}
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
      </div>
    </div>
  );
}

export default function DemoPage({ kind }: DemoPageProps) {
  const meta = demoMeta[kind];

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
            <div className="demo-disclaimer">
              <span>Interactive prototype</span>
              <p>All names, records, metrics, and transactions on this page are mock data.</p>
            </div>
          </div>
        </section>

        <section className="demo-stage-section">
          <div className="container">
            {kind === "rag" && <RagWorkspace />}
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
