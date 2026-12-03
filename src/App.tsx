import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bot,
  Boxes,
  BrainCircuit,
  Building2,
  ChevronRight,
  CircleDollarSign,
  Database,
  HeartPulse,
  Menu,
  PackageCheck,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";

const services = [
  {
    title: "Product & solution consulting",
    description:
      "Turn business goals into a practical roadmap, sound architecture, and a delivery plan built around measurable value.",
  },
  {
    title: "Experience design",
    description:
      "Research-led UX and polished interfaces for mobile and web, designed to make complex workflows feel simple.",
  },
  {
    title: "Software engineering",
    description:
      "Mobile, web, API, backend, and database systems engineered as one dependable product ecosystem.",
  },
  {
    title: "Data, AI & automation",
    description:
      "Operational AI, intelligent workflows, analytics, and integrations that help teams move faster with better information.",
  },
  {
    title: "Operate & evolve",
    description:
      "Deployment, observability, maintenance, and SLA-based support that continue well beyond launch.",
  },
];

const aiCapabilities = [
  {
    icon: BrainCircuit,
    title: "AI-ready product strategy",
    description:
      "Find valuable use cases, assess data readiness, and shape a responsible path from experiment to production.",
  },
  {
    icon: Bot,
    title: "Workflow intelligence",
    description:
      "Automate repetitive work with human-in-the-loop systems, agents, and integrations designed around your operations.",
  },
  {
    icon: Database,
    title: "Data foundations",
    description:
      "Build the secure data pipelines, retrieval layers, and observability your intelligent products depend on.",
  },
];

const process = [
  ["Discover", "Align business goals, users, constraints, and success measures."],
  ["Design", "Shape the experience, system architecture, and delivery plan."],
  ["Decide", "Validate scope and investment with a clear go / no-go checkpoint."],
  ["Build", "Deliver in visible increments with focused product and engineering ownership."],
  ["Validate", "Test functionality, usability, security, and release readiness."],
  ["Launch & care", "Deploy safely, stabilize in hypercare, then operate and improve."],
];

const domains = [
  [ShoppingBag, "Commerce & consumer"],
  [CircleDollarSign, "Fintech & payments"],
  [HeartPulse, "Digital health"],
  [PackageCheck, "Logistics & IoT"],
  [Building2, "Enterprise operations"],
];

const examples = [
  {
    label: "Illustrative engagement",
    title: "Connected care, without fragmented workflows.",
    description: "Patient-facing experiences, clinical operations, and compliance-aware quality engineering.",
  },
  {
    label: "Illustrative engagement",
    title: "One commerce platform from browse to fulfillment.",
    description: "A connected mobile, web, API, and data architecture built to scale with demand.",
  },
  {
    label: "Illustrative engagement",
    title: "Operations that see, decide, and act sooner.",
    description: "IoT signals, reporting, and workflow automation for logistics and warehouse teams.",
  },
];

function App() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.body.classList.toggle("menu-open", menuOpen);
    return () => document.body.classList.remove("menu-open");
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="container nav">
          <a className="logo" href="#" aria-label="NVieTech home">
            <img src={`${import.meta.env.BASE_URL}assets/nvietech-logo-dark.svg`} alt="NVieTech" />
          </a>
          <nav className={`nav-links${menuOpen ? " open" : ""}`} aria-label="Main navigation">
            <a className="nav-link" href="#services" onClick={closeMenu}>
              Services
            </a>
            <a className="nav-link" href="#approach" onClick={closeMenu}>
              Approach
            </a>
            <a className="nav-link" href="#work" onClick={closeMenu}>
              Work
            </a>
            <a className="nav-link nav-cta" href="#contact" onClick={closeMenu}>
              Start a conversation
            </a>
          </nav>
          <button
            className="menu-button"
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((value) => !value)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      <main id="main">
        <section className="hero">
          <img
            className="hero-image"
            src={`${import.meta.env.BASE_URL}assets/digital-transformation.png`}
            alt=""
            aria-hidden="true"
          />
          <div className="hero-grid" />
          <div className="container hero-inner">
            <div className="hero-copy">
              <p className="eyebrow">Software · AI · Digitalization</p>
              <h1>
                Build what’s next. <span>Run it with confidence.</span>
              </h1>
              <div className="hero-support">
                <p>
                  NVieTech is the end-to-end technology partner for organizations turning
                  ambitious ideas into dependable digital products and intelligent operations.
                </p>
                <div className="hero-actions">
                  <a className="button button-primary" href="#contact">
                    Discuss your project <ArrowRight size={16} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="proof-bar" aria-label="Company highlights">
          <div className="container proof-grid">
            <div className="proof-intro">
              Senior product and engineering experience shaped in leading technology environments
              across Vietnam and Australia.
            </div>
            <div className="proof-item">
              <strong>End-to-end</strong>
              <span>From discovery through delivery, launch, and support.</span>
            </div>
            <div className="proof-item">
              <strong>One accountable team</strong>
              <span>Product, design, engineering, QA, and DevOps aligned.</span>
            </div>
            <div className="proof-item">
              <strong>Built for trust</strong>
              <span>Compliance-aware thinking for sensitive, critical systems.</span>
            </div>
          </div>
        </section>

        <section className="services" id="services">
          <div className="container services-layout">
            <div className="section-heading">
              <p className="eyebrow">What we do</p>
              <h2>One partner from first question to stable operation.</h2>
              <p>
                We combine advisory depth with hands-on delivery, so strategy stays connected to
                what gets shipped.
              </p>
            </div>
            <div className="service-list">
              {services.map((service, index) => (
                <article className="service-card" key={service.title}>
                  <span className="service-number">0{index + 1}</span>
                  <div>
                    <h3>{service.title}</h3>
                    <p>{service.description}</p>
                  </div>
                  <ChevronRight size={20} aria-hidden="true" />
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="ai-band">
          <div className="container">
            <div className="ai-head">
              <div>
                <p className="eyebrow">Applied AI</p>
                <h2>Move AI from the slide deck into the way work gets done.</h2>
              </div>
              <p>
                We focus on useful intelligence: grounded in your data, connected to real
                workflows, and designed with the controls people need to trust it.
              </p>
            </div>
            <div className="ai-grid">
              {aiCapabilities.map(({ icon: Icon, title, description }) => (
                <article className="ai-card" key={title}>
                  <span className="ai-icon">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="process" id="approach">
          <div className="container">
            <div className="section-heading">
              <p className="eyebrow">How we deliver</p>
              <h2>Clear decisions. Visible progress. No black box.</h2>
              <p>
                A six-phase path keeps teams aligned while allowing engineering effort to move
                where it creates the most value.
              </p>
            </div>
            <div className="process-grid">
              {process.map(([title, description]) => (
                <article className="process-step" key={title}>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="domains">
          <div className="container">
            <div className="section-heading">
              <p className="eyebrow">Domain fluency</p>
              <h2>Complex industries need context, not just code.</h2>
            </div>
            <div className="domain-grid">
              {domains.map(([Icon, name]) => (
                <article className="domain-card" key={name as string}>
                  <Icon size={28} aria-hidden="true" />
                  <span>{name as string}</span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="portfolio" id="work">
          <div className="container">
            <div className="portfolio-header">
              <div className="section-heading">
                <p className="eyebrow">Capability stories</p>
                <h2>We connect the whole system.</h2>
              </div>
              <p className="placeholder-note">
                These are illustrative capability narratives. Replace with approved client case
                studies, outcomes, and visuals when available.
              </p>
            </div>
            <div className="work-grid">
              {examples.map((example) => (
                <article className="work-card" key={example.title}>
                  <span className="work-label">{example.label}</span>
                  <h3>{example.title}</h3>
                  <p>{example.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="engagement">
          <div className="container engagement-inner">
            <div className="engagement-intro">
              <p className="eyebrow">Ways to work together</p>
              <h2>A model that fits the certainty you have today.</h2>
              <p>
                Start with a clear scope, an evolving backlog, or a long-term extension of your
                team. We’ll make ownership, governance, and commercial expectations explicit.
              </p>
            </div>
            <div className="model-list">
              <div className="model">
                <strong>Fixed price</strong>
                <span>Best for MVPs and clearly defined modules with milestone-based delivery.</span>
              </div>
              <div className="model">
                <strong>Time & material</strong>
                <span>Best for evolving products that need flexibility and transparent reporting.</span>
              </div>
              <div className="model">
                <strong>Dedicated team</strong>
                <span>Best for long-term collaboration with a consistent, embedded delivery team.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="contact" id="contact">
          <div className="container">
            <div className="contact-row">
              <h2>Let’s turn direction into delivery.</h2>
              <a className="button" href="mailto:contact@nvietech.com">
                contact@nvietech.com <ArrowRight size={17} />
              </a>
            </div>
            <div className="contact-meta">
              <p>
                <strong>NVieTech</strong>
                Envisioning Advisory Tech
              </p>
              <p>
                <strong>Representative</strong>
                Ngan Vo
              </p>
              <p>
                <strong>WhatsApp</strong>
                <a href="https://wa.me/84967924077">+84 967 924 0773</a>
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>© {new Date().getFullYear()} NVieTech. All rights reserved.</span>
          <a href="/?view=design-system">
            Design system <Sparkles size={12} style={{ verticalAlign: "middle", marginLeft: 4 }} />
          </a>
        </div>
      </footer>
    </>
  );
}

export default App;
