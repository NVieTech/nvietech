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
import { dictionaries, useLanguage } from "./i18n";

const aiIcons = [BrainCircuit, Bot, Database];

const domainIcons = [ShoppingBag, CircleDollarSign, HeartPulse, PackageCheck, Building2];

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { lang, toggleLang } = useLanguage();
  const t = dictionaries[lang];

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
                <p className="eyebrow">{t.portfolio.eyebrow}</p>
                <h2>{t.portfolio.heading}</h2>
              </div>
              <p className="placeholder-note">{t.portfolio.placeholderNote}</p>
            </div>
            <div className="work-grid">
              {t.portfolio.items.map((example) => (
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
          {/* <a href="/?view=design-system">
            Design system <Sparkles size={12} style={{ verticalAlign: "middle", marginLeft: 4 }} />
          </a> */}
        </div>
      </footer>
    </>
  );
}

export default App;
