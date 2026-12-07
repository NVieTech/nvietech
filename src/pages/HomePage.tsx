import { useEffect, useState } from "react";
import { Link } from "react-router";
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
  MessageSquareText,
  PackageCheck,
  Smartphone,
  ShoppingBag,
  Sparkles,
  Workflow,
  ShieldCheck,
  LockKeyhole,
  X,
} from "lucide-react";
import { dictionaries, useLanguage } from "../i18n";

const aiIcons = [BrainCircuit, Bot, Database];

const dataTrustIcons = [LockKeyhole, ShieldCheck, Database, MessageSquareText];

const domainIcons = [ShoppingBag, CircleDollarSign, HeartPulse, PackageCheck, Building2];

const playgroundMeta = [
  { number: "01", icon: MessageSquareText, visual: "rag", slug: "rag-agent" },
  { number: "02", icon: Workflow, visual: "data", slug: "data-dashboard" },
  { number: "03", icon: Smartphone, visual: "platform", slug: "crm-payments" },
] as const;

function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeProject, setActiveProject] = useState(0);
  const { lang, toggleLang } = useLanguage();
  const t = dictionaries[lang];
  const projects = t.playground.projects.map((project, index) => ({
    ...project,
    ...playgroundMeta[index],
  }));
  const project = projects[activeProject];

  useEffect(() => {
    document.body.classList.toggle("menu-open", menuOpen);
    return () => document.body.classList.remove("menu-open");
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <a className="skip-link" href="#main">
        {t.skipLink}
      </a>
      <header className="site-header">
        <div className="container nav">
          <a className="logo" href="#" aria-label={t.a11y.homeLink}>
            <img src={`${import.meta.env.BASE_URL}assets/nvietech-logo-dark.svg`} alt="NVieTech" />
          </a>
          <nav className={`nav-links${menuOpen ? " open" : ""}`} aria-label={t.a11y.mainNav}>
            <a className="nav-link" href="#services" onClick={closeMenu}>
              {t.nav.services}
            </a>
            <a className="nav-link" href="#approach" onClick={closeMenu}>
              {t.nav.approach}
            </a>
            <a className="nav-link" href="#work" onClick={closeMenu}>
              {t.nav.work}
            </a>
            <a className="nav-link nav-cta" href="#contact" onClick={closeMenu}>
              {t.nav.startConversation}
            </a>
          </nav>
          <div className="nav-actions">
            <button
              type="button"
              className="lang-toggle"
              onClick={toggleLang}
              aria-label={lang === "en" ? "Switch to Vietnamese" : "Switch to English"}
            >
              {lang === "en" ? "VI" : "EN"}
            </button>
            <button
              className="menu-button"
              type="button"
              aria-label={menuOpen ? t.menuButton.close : t.menuButton.open}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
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
              <p className="eyebrow">{t.hero.eyebrow}</p>
              <h1>
                {t.hero.titleLead} <span>{t.hero.titleHighlight}</span>
              </h1>
              <div className="hero-support">
                <p>{t.hero.support}</p>
                <div className="hero-actions">
                  <a className="button button-primary" href="#contact">
                    {t.hero.cta} <ArrowRight size={16} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="proof-bar" aria-label={t.a11y.highlights}>
          <div className="container proof-grid">
            <div className="proof-intro">{t.proofBar.intro}</div>
            {t.proofBar.items.map((item) => (
              <div className="proof-item" key={item.title}>
                <strong>{item.title}</strong>
                <span>{item.description}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="services" id="services">
          <div className="container services-layout">
            <div className="section-heading">
              <p className="eyebrow">{t.services.eyebrow}</p>
              <h2>{t.services.heading}</h2>
              <p>{t.services.description}</p>
            </div>
            <div className="service-list">
              {t.services.items.map((service, index) => (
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
                <p className="eyebrow">{t.aiBand.eyebrow}</p>
                <h2>{t.aiBand.heading}</h2>
              </div>
              <p>{t.aiBand.description}</p>
            </div>
            <div className="ai-grid">
              {t.aiBand.items.map(({ title, description }, index) => {
                const Icon = aiIcons[index];
                return (
                  <article className="ai-card" key={title}>
                    <span className="ai-icon">
                      <Icon size={22} aria-hidden="true" />
                    </span>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="data-trust" id="data-trust">
          <div className="container">
            <div className="data-trust-head">
              <div className="section-heading">
                <p className="eyebrow">{t.dataTrust.eyebrow}</p>
                <h2>{t.dataTrust.heading}</h2>
              </div>
              <p>{t.dataTrust.description}</p>
            </div>
            <div className="trust-grid">
              {t.dataTrust.cards.map(({ title, description }, index) => {
                const Icon = dataTrustIcons[index];
                return (
                  <article key={title}>
                    <Icon size={23} />
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </article>
                );
              })}
            </div>
            <p className="legal-note">{t.dataTrust.legalNote}</p>
          </div>
        </section>

        <section className="process" id="approach">
          <div className="container">
            <div className="section-heading">
              <p className="eyebrow">{t.process.eyebrow}</p>
              <h2>{t.process.heading}</h2>
              <p>{t.process.description}</p>
            </div>
            <div className="process-grid">
              {t.process.items.map(({ title, description }) => (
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
              <p className="eyebrow">{t.domains.eyebrow}</p>
              <h2>{t.domains.heading}</h2>
            </div>
            <div className="domain-grid">
              {t.domains.items.map((name, index) => {
                const Icon = domainIcons[index];
                return (
                  <article className="domain-card" key={name}>
                    <Icon size={28} aria-hidden="true" />
                    <span>{name}</span>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="portfolio" id="work">
          <div className="container">
            <div className="portfolio-header">
              <div className="section-heading">
                <p className="eyebrow">{t.playground.eyebrow}</p>
                <h2>{t.playground.heading}</h2>
              </div>
              <p className="placeholder-note">{t.playground.placeholderNote}</p>
            </div>

            <div className="playground-shell">
              <div className="project-tabs" role="tablist" aria-label={t.playground.eyebrow}>
                {projects.map(({ number, title, icon: Icon }, index) => (
                  <button
                    className={`project-tab${activeProject === index ? " active" : ""}`}
                    type="button"
                    role="tab"
                    aria-selected={activeProject === index}
                    aria-controls="active-project"
                    key={title}
                    onClick={() => setActiveProject(index)}
                  >
                    <span className="project-tab-number">{number}</span>
                    <span className="project-tab-icon">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <span>{title}</span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                ))}
              </div>

              <article
                className="project-stage"
                id="active-project"
                role="tabpanel"
                aria-live="polite"
              >
                <div className="project-copy">
                  <span className="work-label">{project.label}</span>
                  <p className="project-index">{project.number} / 03</p>
                  <h3>{project.title}</h3>
                  <p className="project-description">{project.description}</p>
                  <ul className="project-capabilities">
                    {project.capabilities.map((capability) => (
                      <li key={capability}>
                        <span aria-hidden="true" />
                        {capability}
                      </li>
                    ))}
                  </ul>
                  <Link className="button project-demo-link" to={`/demos/${project.slug}#demo`}>
                    {project.demoLinkLabel} <ArrowRight size={16} />
                  </Link>
                </div>

                <div
                  className={`project-visual project-visual--${project.visual}`}
                  aria-hidden="true"
                >
                  <div className="canvas-bar">
                    <div>
                      <span />
                      <span />
                      <span />
                    </div>
                    <small>{t.playground.prototypeLabel}</small>
                  </div>

                  {project.visual === "rag" && (
                    <div className="rag-prototype">
                      <div className="source-stack">
                        {t.playground.rag.sources.map((source) => (
                          <span key={source}>{source}</span>
                        ))}
                      </div>
                      <div className="agent-panel">
                        <BrainCircuit size={26} />
                        <strong>{t.playground.rag.agentTitle}</strong>
                        <p>{t.playground.rag.agentAnswer}</p>
                        <div className="answer-line" />
                        <div className="answer-line short" />
                      </div>
                    </div>
                  )}

                  {project.visual === "data" && (
                    <div className="data-prototype">
                      <div className="data-stat">
                        <span>{t.playground.data.unifiedSources}</span>
                        <strong>{t.playground.data.unifiedSourcesValue}</strong>
                      </div>
                      <div className="chart-panel">
                        {[42, 68, 50, 84, 73, 94].map((height, index) => (
                          <span key={index} style={{ height: `${height}%` }} />
                        ))}
                      </div>
                      <div className="migration-flow">
                        <Database size={18} />
                        <span />
                        <Workflow size={18} />
                        <span />
                        <Boxes size={18} />
                      </div>
                    </div>
                  )}

                  {project.visual === "platform" && (
                    <div className="platform-prototype">
                      <div className="phone-frame">
                        <div className="phone-notch" />
                        <span className="phone-label">{t.playground.platform.overviewLabel}</span>
                        <strong>{t.playground.platform.greeting}</strong>
                        <div className="phone-card">
                          <small>{t.playground.platform.pipelineLabel}</small>
                          <span>{t.playground.platform.pipelineValue}</span>
                        </div>
                        <div className="phone-action">{t.playground.platform.newPaymentLabel}</div>
                      </div>
                      <div className="backend-stack">
                        <div>
                          <span>{t.playground.platform.crmApi}</span>
                          <small>{t.playground.platform.connected}</small>
                        </div>
                        <div>
                          <span>{t.playground.platform.payments}</span>
                          <small>{t.playground.platform.processing}</small>
                        </div>
                        <div>
                          <span>{t.playground.platform.operations}</span>
                          <small>{t.playground.platform.live}</small>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="engagement">
          <div className="container engagement-inner">
            <div className="engagement-intro">
              <p className="eyebrow">{t.engagement.eyebrow}</p>
              <h2>{t.engagement.heading}</h2>
              <p>{t.engagement.description}</p>
            </div>
            <div className="model-list">
              {t.engagement.models.map((model) => (
                <div className="model" key={model.title}>
                  <strong>{model.title}</strong>
                  <span>{model.description}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="contact" id="contact">
          <div className="container">
            <div className="contact-row">
              <h2>{t.contact.heading}</h2>
              <a className="button" href={`mailto:${t.contact.email}`}>
                {t.contact.email} <ArrowRight size={17} />
              </a>
            </div>
            <div className="contact-meta">
              <p>
                <strong>{t.contact.companyName}</strong>
                {t.contact.companyTagline}
              </p>
              <p>
                <strong>{t.contact.representativeLabel}</strong>
                {t.contact.representativeName}
              </p>
              <p>
                <strong>{t.contact.whatsappLabel}</strong>
                <a href="https://wa.me/84967924077">+84 967 924 0773</a>
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>
            © {new Date().getFullYear()} {t.footer.copyrightSuffix}
          </span>
          <Link to="/design-system">
            {t.footer.designSystemLink} <Sparkles size={12} style={{ verticalAlign: "middle", marginLeft: 4 }} />
          </Link>
        </div>
      </footer>
    </>
  );
}

export default HomePage;
