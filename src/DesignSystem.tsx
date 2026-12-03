import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "react-router";

const colors = [
  ["Midnight", "#071127"],
  ["Brand navy", "#0D1B3E"],
  ["Signal amber", "#F2A93B"],
  ["Warm canvas", "#FFFDF8"],
  ["Soft sand", "#F5F0E7"],
];

function DesignSystem() {
  return (
    <main className="design-system-page">
      <div className="container">
        <nav className="ds-nav" aria-label="Design system navigation">
          <img src={`${import.meta.env.BASE_URL}assets/nvietech-logo.svg`} alt="NVieTech" />
          <Link className="button" to="/">
            <ArrowLeft size={16} /> Back to site
          </Link>
        </nav>

        <section className="ds-hero">
          <div>
            <p className="eyebrow">Design system · v1.0</p>
            <h1>Confident clarity.</h1>
          </div>
          <p>
            The NVieTech system balances technical assurance with forward momentum. Navy builds
            trust, amber signals action, and generous space keeps complex ideas understandable.
          </p>
        </section>

        <section className="ds-section">
          <h2>Core palette</h2>
          <div className="swatches">
            {colors.map(([name, hex]) => (
              <article className="swatch" key={name}>
                <div className="swatch-color" style={{ background: hex }} />
                <div className="swatch-meta">
                  <strong>{name}</strong>
                  <span>{hex}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="ds-section">
          <h2>Typography</h2>
          <div className="type-specimens">
            <div className="type-display">Technology with direction.</div>
            <div className="type-body">
              DM Sans carries decisive headlines and interface labels. Manrope supports longer
              reading with a calm, technical rhythm. Tight display spacing creates confidence;
              generous body leading preserves clarity.
            </div>
          </div>
        </section>

        <section className="ds-section">
          <h2>Actions</h2>
          <div className="component-row">
            <a className="button button-primary" href="#actions">
              Primary action <ArrowRight size={16} />
            </a>
            <a className="button button-secondary" href="#actions">
              Secondary action
            </a>
            <span className="eyebrow" style={{ margin: 0 }}>
              Section marker
            </span>
          </div>
        </section>

        <section className="ds-section">
          <h2>Experience principles</h2>
          <div className="principles">
            <article className="principle">
              <strong>01 / ORIENT</strong>
              <h3>Show the path</h3>
              <p>Make the next decision obvious and reveal complexity in a useful sequence.</p>
            </article>
            <article className="principle">
              <strong>02 / EARN TRUST</strong>
              <h3>Evidence over hype</h3>
              <p>Use specific language, visible process, and only claims that can be supported.</p>
            </article>
            <article className="principle">
              <strong>03 / MOVE</strong>
              <h3>Progress with purpose</h3>
              <p>Use amber and motion sparingly to mark momentum, actions, and key transitions.</p>
            </article>
          </div>
        </section>
      </div>
    </main>
  );
}

export default DesignSystem;
