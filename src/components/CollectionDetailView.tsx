import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Clock, Droplets, Thermometer } from 'lucide-react';
import type { TeaCollection } from '../data/collections';

interface CollectionDetailViewProps {
  collection: TeaCollection;
  nextCollection: TeaCollection;
  onNextCollection: () => void;
  onAddToSelection: (collection: TeaCollection) => void;
}

export function CollectionDetailView({
  collection,
  nextCollection,
  onNextCollection,
  onAddToSelection,
}: CollectionDetailViewProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [addedFlash, setAddedFlash] = useState(false);

  useEffect(() => {
    setSlideIdx(0);
    setAddedFlash(false);
  }, [collection.id]);

  const slides = collection.gallery;
  const total = slides.length;
  const prevSlide = () => setSlideIdx((i) => (i - 1 + total) % total);
  const nextSlide = () => setSlideIdx((i) => (i + 1) % total);

  const handleAdd = () => {
    onAddToSelection(collection);
    setAddedFlash(true);
    window.setTimeout(() => setAddedFlash(false), 1400);
  };

  const firstChar = collection.title.charAt(0);
  const restTitle = collection.title.slice(1);
  const stepIcons = [Thermometer, Clock, Droplets];

  return (
    <div
      className="overlay-view"
      key={collection.id}
      style={{
        background: `linear-gradient(180deg, ${collection.theme.pageBg}f2 0%, ${collection.theme.pageBg}fa 55%, ${collection.theme.pageBg} 100%)`,
      }}
    >
      <div className="detail-layout">
        {/* Sticky left editorial column */}
        <aside className="detail-left">
          <div className="detail-eyebrow">{collection.family} • {collection.edition}</div>

          <h1 className="detail-title">
            <span className="cap-swash">{firstChar}</span>
            {restTitle}
          </h1>

          <p className="detail-desc">{collection.story}</p>

          <div className="detail-cup-row">
            <img src={collection.cupImage} alt={`${collection.title} infusion liquor`} />
            <div className="detail-cup-info">
              <strong>{collection.price}</strong>
              <span>{collection.weight}</span>
            </div>
          </div>

          <div className="detail-meta">
            <div className="meta-block">
              <span className="meta-label">Origin</span>
              <span className="meta-value">{collection.origin}</span>
            </div>
            <div className="meta-dot" />
            <div className="meta-block">
              <span className="meta-label">Tea Family</span>
              <span className="meta-value">{collection.family}</span>
            </div>
            <div className="meta-dot" />
            <div className="meta-block">
              <span className="meta-label">Tasting Profile</span>
              <span className="meta-value">{collection.notes}</span>
            </div>
            <div className="meta-dot" />
            <div className="meta-block">
              <span className="meta-label">Infusion Guide</span>
              <span className="meta-value">{collection.infusion}</span>
            </div>
            <div className="meta-dot" />
            <div className="meta-block">
              <span className="meta-label">Edition</span>
              <span className="meta-value">{collection.edition}</span>
            </div>
          </div>

          <div className="detail-actions">
            <button type="button" className="action-link-mono" onClick={handleAdd}>
              {addedFlash ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Check size={12} /> Added to Selection
                </span>
              ) : (
                '( Add to Selection )'
              )}
            </button>
            <button type="button" className="action-link-plain" onClick={onNextCollection}>
              ( Next Tea )
            </button>
          </div>
        </aside>

        {/* Scrollable right showcase column */}
        <section className="detail-right">
          {/* Interactive notched-frame horizontal gallery slider */}
          <div className="slider-card">
            <div className="slider-header">
              <span>Maison Collection • {collection.edition}</span>
              <span>
                {String(slideIdx + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
              </span>
            </div>

            <div className="slider-stage">
              <button
                type="button"
                className="slider-nav-btn prev"
                onClick={prevSlide}
                aria-label="Previous image"
              >
                <ArrowLeft size={16} />
              </button>

              <div className="slider-viewport">
                <div
                  className="slider-track"
                  style={{ transform: `translate3d(-${slideIdx * 100}%, 0, 0)` }}
                >
                  {slides.map((slide) => (
                    <div className="slider-slide" key={slide.src}>
                      <div className="ornate-frame">
                        <img src={slide.src} alt={slide.caption} loading="eager" />
                      </div>
                      <div className="slide-caption-bar">
                        <div className="caption-text">
                          <small>{slide.eyebrow}</small>
                          <span>{slide.caption}</span>
                        </div>
                        {slide.price && <div className="slide-price">{slide.price}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="slider-nav-btn next"
                onClick={nextSlide}
                aria-label="Next image"
              >
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

          {/* Ingredient & Flavour Storytelling panel */}
          <article className="ingredient-card">
            <div className="ingredient-media">
              <img src={collection.ingredientStory.image} alt={collection.ingredientStory.caption} />
              <figcaption>{collection.ingredientStory.caption}</figcaption>
            </div>
            <div className="ingredient-body">
              <span className="editorial-tag">Composition &amp; Flavour Profile</span>
              <h3>{collection.ingredientStory.heading}</h3>
              <p className="ingredient-comp">{collection.ingredientStory.composition}</p>
              <div className="ingredient-rule" />
              <p>{collection.ingredientStory.character}</p>
            </div>
          </article>

          {/* Tea Preparation / Infusion Ritual section */}
          <div className="infusion-card">
            <div className="infusion-header">
              <div>
                <span className="editorial-tag">The Art of Preparation</span>
                <h3>Infusion Ritual</h3>
              </div>
              <span className="infusion-summary">{collection.preparation.vesselNote}</span>
            </div>

            <div className="infusion-grid">
              {collection.preparation.steps.map((step, i) => {
                const Icon = stepIcons[i % stepIcons.length];
                return (
                  <div className="infusion-step" key={step.label}>
                    <div className="infusion-icon-row">
                      <Icon size={16} strokeWidth={1.5} />
                      <span>{step.label}</span>
                    </div>
                    <strong>{step.value}</strong>
                    <p>{step.note}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Stacked editorial storytelling blocks */}
          {collection.editorialBlocks.map((block, idx) => (
            <article
              key={block.title}
              className={`editorial-card ${idx % 2 === 1 ? 'is-reverse' : ''}`}
            >
              <div className="editorial-media">
                <img src={block.image} alt={block.title} />
              </div>
              <div className="editorial-body">
                <span className="editorial-tag">{block.tag}</span>
                <h3>{block.title}</h3>
                <p>{block.copy}</p>
              </div>
            </article>
          ))}

          {/* Pairings & Official 1854 Medallion Seal */}
          <div className="pairings-card">
            <div className="pairings-left">
              <img
                src="/assets/MariageFreres_VisuelOpenGraph_logo.webp"
                alt="Mariage Frères 1854 Seal"
                className="pairings-seal"
              />
              <div>
                <div className="editorial-tag">Suggested Pairings</div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: 22, marginTop: 2 }}>
                  Served best alongside
                </div>
              </div>
            </div>
            <div className="pairings-tags">
              {collection.pairings.map((p) => (
                <span key={p} className="pairing-pill">
                  {p}
                </span>
              ))}
            </div>
          </div>

          {/* Next Collection footer bar */}
          <button type="button" className="next-case-bar" onClick={onNextCollection}>
            <span>( Next Collection</span>
            <span>•</span>
            <span>{nextCollection.title} )</span>
          </button>
        </section>
      </div>
    </div>
  );
}
