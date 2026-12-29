import { HERITAGE_TIMELINE, PARISIAN_SALONS, SAVOIR_FAIRE, TEA_FAMILIES } from '../data/collections';

interface MaisonAboutViewProps {
  onBackToMeadow: () => void;
}

export function MaisonAboutView({ onBackToMeadow }: MaisonAboutViewProps) {
  return (
    <div
      className="overlay-view"
      style={{
        background: 'linear-gradient(180deg, rgba(246,239,229,0.95) 0%, rgba(242,233,219,0.99) 100%)',
      }}
    >
      <div className="about-layout">
        {/* Left heritage headline & seal */}
        <div className="about-left">
          <div>
            <h1 className="about-headline">
              <span className="initial">C</span>rafting the French Art of Tea in Paris and beyond.
            </h1>
            <p className="about-copy">
              Founded in 1854 by brothers Henri and Édouard Mariage at 30 rue du Bourg-Tibourg in Le
              Marais, Maison Mariage Frères carries forward a maritime lineage dating to 1660 —
              blending rare single-origin harvests, perfumed creations, and theatrical Parisian tea
              rooms into a living sensory garden.
            </p>
            <div className="about-seal-wrap">
              <img src="/assets/MariageFreres_VisuelOpenGraph_logo.webp" alt="Mariage Frères 1854" />
              <img
                src="/assets/PushCategorie-TeaClub-desktop.webp"
                alt="Mariage Frères Salon Service"
                style={{ borderRadius: 10 }}
              />
            </div>
          </div>

          <div>
            <h2 className="info-section-title">Contact</h2>
            <div className="ruled-list">
              <div className="ruled-row">
                <span>bonjour@mariagefreres.com</span>
                <span className="muted">Paris Concierge</span>
              </div>
              <div className="ruled-row">
                <span>30 rue du Bourg-Tibourg</span>
                <span className="muted">75004 Paris</span>
              </div>
              <div className="ruled-row">
                <button
                  type="button"
                  onClick={onBackToMeadow}
                  style={{ textAlign: 'left', textDecoration: 'underline', textUnderlineOffset: 4 }}
                >
                  Return to Le Jardin de Thé
                </button>
                <span className="muted">Interactive 3D</span>
              </div>
            </div>
          </div>
        </div>

        {/* Middle column: Heritage + Savoir-Faire */}
        <div className="about-column">
          <div>
            <h2 className="info-section-title">Heritage Timeline</h2>
            <div className="ruled-list">
              {HERITAGE_TIMELINE.map((item) => (
                <div className="ruled-row" key={item.label}>
                  <div>
                    <div style={{ fontWeight: 500 }}>{item.label}</div>
                    <div style={{ fontSize: 11.5, opacity: 0.68 }}>{item.detail}</div>
                  </div>
                  <span className="muted">{item.period}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="info-section-title">Savoir-Faire</h2>
            <div className="ruled-list">
              {SAVOIR_FAIRE.map((item) => (
                <div className="ruled-row" key={item}>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: Salons + The 8 Tea Families with real crystal teacup imagery */}
        <div className="about-column">
          <div>
            <h2 className="info-section-title">Salons de Thé Selection</h2>
            <div className="ruled-list">
              {PARISIAN_SALONS.map((salon) => (
                <div className="ruled-row" key={salon}>
                  <span>{salon}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="info-section-title">The Eight Tea Families</h2>
            <div className="tea-families-grid">
              {TEA_FAMILIES.map((fam) => (
                <div className="tea-family-card" key={fam.name}>
                  <img src={fam.image} alt={fam.name} />
                  <div>
                    <strong>{fam.name}</strong>
                    <small>{fam.english}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
