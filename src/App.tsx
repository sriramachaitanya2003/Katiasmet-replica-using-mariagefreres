import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ShoppingBag, Trash2, X } from 'lucide-react';
import { TEA_COLLECTIONS, type TeaCollection } from './data/collections';
import { TeaSalonScene, type SceneMode } from './scene/TeaSalonScene';
import { ambientAudio } from './audio/ambientAudio';
import { CustomCursor } from './components/CustomCursor';
import { CollectionDetailView } from './components/CollectionDetailView';
import { MaisonAboutView } from './components/MaisonAboutView';

interface SelectionEntry {
  collection: TeaCollection;
  qty: number;
}

function renderSwashedTitle(title: string) {
  const words = title.split(' ');
  let charOrder = 0;

  return words.map((word, wIdx) => (
    <span key={`${word}-${wIdx}`} style={{ display: 'inline-flex', alignItems: 'baseline' }}>
      {Array.from(word).map((ch, cIdx) => {
        const delay = charOrder * 0.04;
        charOrder++;
        const isFirst = cIdx === 0;
        return (
          <span
            key={`${ch}-${cIdx}`}
            className={`char ${isFirst ? 'is-swash' : ''}`}
            style={{ animationDelay: `${delay}s` }}
          >
            {ch}
          </span>
        );
      })}
      {wIdx < words.length - 1 && (
        <span className="char is-space" style={{ animationDelay: `${charOrder * 0.04}s` }}>
          &nbsp;
        </span>
      )}
    </span>
  ));
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<TeaSalonScene | null>(null);
  const activeIndexRef = useRef<number>(0);
  const textSwapTimerRef = useRef<number | null>(null);
  const scrollAccumRef = useRef<number>(0);
  const switchLockRef = useRef<number>(0);

  // Phase 1: Written calligraphy preloader → Phase 2: Clean Conservatory Landing → Phase 3: 3D Tea Salon
  const [showPreloader, setShowPreloader] = useState(true);
  const [preloaderFading, setPreloaderFading] = useState(false);

  const [mode, setMode] = useState<SceneMode>('intro');
  const [introLeaving, setIntroLeaving] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [displayIndex, setDisplayIndex] = useState(0);
  const [isCollectionTransitioning, setIsCollectionTransitioning] = useState(false);
  const [titleKey, setTitleKey] = useState(0);
  const [soundOn, setSoundOn] = useState(false);
  const [showContactEmail, setShowContactEmail] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);
  const [selection, setSelection] = useState<SelectionEntry[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [checkoutNote, setCheckoutNote] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const currentCollection = TEA_COLLECTIONS[activeIndex];
  const displayCollection = TEA_COLLECTIONS[displayIndex];
  const nextCollection = TEA_COLLECTIONS[(activeIndex + 1) % TEA_COLLECTIONS.length];
  const isLightPage = mode === 'detail' || mode === 'about';

  // Mount persistent 3D WebGL salon once + run calligraphic written-ink preloader sequence
  useEffect(() => {
    if (!mountRef.current) return;
    const scene = new TeaSalonScene(mountRef.current, TEA_COLLECTIONS, () => {
      ambientAudio.playChime(activeIndexRef.current);
      setHasInteracted(true);
    });
    sceneRef.current = scene;

    TEA_COLLECTIONS.forEach((c) => {
      const img = new Image();
      img.src = c.thumbnail;
    });

    const fadeTimer = window.setTimeout(() => setPreloaderFading(true), 2350);
    const hideTimer = window.setTimeout(() => setShowPreloader(false), 3200);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
      if (textSwapTimerRef.current !== null) {
        window.clearTimeout(textSwapTimerRef.current);
      }
      scene.dispose();
      sceneRef.current = null;
      ambientAudio.dispose();
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('is-light-page', isLightPage);
  }, [isLightPage]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
    document.documentElement.style.setProperty('--accent', currentCollection.theme.accentColor);
    document.documentElement.style.setProperty('--accent-ink', currentCollection.theme.titleColor);
  }, [activeIndex, currentCollection]);

  useEffect(() => {
    sceneRef.current?.setMode(mode);
  }, [mode]);

  const changeCollection = useCallback(
    (nextIdx: number, dir = 1) => {
      const safe = ((nextIdx % TEA_COLLECTIONS.length) + TEA_COLLECTIONS.length) % TEA_COLLECTIONS.length;
      setActiveIndex(safe);
      sceneRef.current?.setCollection(safe, dir);
      ambientAudio.playChime(safe);

      if (textSwapTimerRef.current !== null) {
        window.clearTimeout(textSwapTimerRef.current);
        textSwapTimerRef.current = null;
      }

      if (mode === 'salon') {
        // Coordinate exit fade with TeaSalonScene's 0.42s canister sweep before revealing incoming typography
        setIsCollectionTransitioning(true);
        textSwapTimerRef.current = window.setTimeout(() => {
          setDisplayIndex(safe);
          setTitleKey((k) => k + 1);
          setIsCollectionTransitioning(false);
          textSwapTimerRef.current = null;
        }, 360);
      } else {
        setDisplayIndex(safe);
        setTitleKey((k) => k + 1);
        setIsCollectionTransitioning(false);
      }
    },
    [mode]
  );

  const handleEnterSalon = useCallback(() => {
    if (showPreloader || introLeaving || mode !== 'intro') return;
    setIntroLeaving(true);
    sceneRef.current?.setMode('salon');
    ambientAudio.playChime(0);
    window.setTimeout(() => {
      setMode('salon');
      setTitleKey((k) => k + 1);
    }, 620);
  }, [showPreloader, introLeaving, mode]);

  const handleGlobalClick = useCallback(() => {
    if (showPreloader) return;
    // Clicking ANYWHERE on the landing page enters the salon.
    // Inside salon mode, taps vs 360° drags are distinguished via Pointer Events in TeaSalonScene.
    if (mode === 'intro') {
      handleEnterSalon();
    }
  }, [showPreloader, mode, handleEnterSalon]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showPreloader) return;
      if (mode === 'intro') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleEnterSalon();
        }
        return;
      }
      if (mode === 'salon') {
        if (e.key === 'ArrowRight') changeCollection(activeIndex + 1, 1);
        if (e.key === 'ArrowLeft') changeCollection(activeIndex - 1, -1);
        if (e.key === 'Enter') setMode('detail');
      } else if (e.key === 'Escape') {
        setMode('salon');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPreloader, mode, activeIndex, changeCollection, handleEnterSalon]);

  // Continuous circular spin of the SINGLE jar on scroll → then smoothly arc-swap to next jar!
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (mode !== 'salon' || drawerOpen) return;
      const now = Date.now();
      if (now < switchLockRef.current) return;

      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 4) return;

      const spinStep = THREE_CLAMP(delta * 0.0065, -0.45, 0.45);
      sceneRef.current?.spinBy(spinStep);
      scrollAccumRef.current += spinStep;

      // Once user has smoothly spun ~170° (~2.95 rad), sweep circularly into the next tea jar!
      if (Math.abs(scrollAccumRef.current) >= 2.85) {
        const dir = scrollAccumRef.current > 0 ? 1 : -1;
        scrollAccumRef.current = 0;
        switchLockRef.current = now + 950;
        changeCollection(activeIndex + dir, dir);
      }
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [mode, drawerOpen, activeIndex, changeCollection]);

  const handleToggleSound = () => setSoundOn(ambientAudio.toggle());

  const handleContactClick = () => {
    const email = 'bonjour@mariagefreres.com';
    setShowContactEmail(true);
    if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(email);
    setCopiedToast(true);
    window.setTimeout(() => setCopiedToast(false), 1850);
  };

  const handleAddToSelection = (col: TeaCollection) => {
    setSelection((prev) => {
      const existing = prev.find((e) => e.collection.id === col.id);
      if (existing) {
        return prev.map((e) => (e.collection.id === col.id ? { ...e, qty: e.qty + 1 } : e));
      }
      return [...prev, { collection: col, qty: 1 }];
    });
  };

  const handleRemoveItem = (id: string) => {
    setSelection((prev) => prev.filter((e) => e.collection.id !== id));
  };

  const totalCount = useMemo(() => selection.reduce((sum, item) => sum + item.qty, 0), [selection]);
  const totalPrice = useMemo(
    () =>
      selection.reduce((sum, item) => {
        const num = parseFloat(item.collection.price.replace(/[^0-9.]/g, '')) || 0;
        return sum + num * item.qty;
      }, 0),
    [selection]
  );

  return (
    <div onClick={handleGlobalClick} style={{ width: '100%', height: '100%' }}>
      {/* Persistent 3D WebGL Mariage Frères Salon */}
      <div ref={mountRef} className="webgl-layer" aria-hidden="true" />

      <CustomCursor />

      {/* ==================== PHASE 1: WRITTEN GOLD-INK PRELOADER ==================== */}
      {showPreloader && (
        <div className={`written-preloader ${preloaderFading ? 'is-fading' : ''}`} aria-hidden="true">
          <svg className="written-svg" viewBox="0 0 1320 320">
            <defs>
              <linearGradient id="goldWriteGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#c79b4b" />
                <stop offset="48%" stopColor="#fcf0cc" />
                <stop offset="100%" stopColor="#d7af62" />
              </linearGradient>
              <radialGradient id="nibGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fff7d6" stopOpacity="1" />
                <stop offset="40%" stopColor="#e9c474" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#e9c474" stopOpacity="0" />
              </radialGradient>
              <clipPath id="handwriteClip">
                <rect x="0" y="0" height="320" className="write-clip-rect" />
              </clipPath>
            </defs>
            <text
              x="50%"
              y="214"
              textAnchor="middle"
              className="written-script"
              clipPath="url(#handwriteClip)"
            >
              Mariage Frères
            </text>
            <circle cx="0" cy="175" r="24" fill="url(#nibGlow)" className="write-nib-glow" />
          </svg>
          <div className="written-sub">Paris • Maison de Thé • Depuis 1854</div>
        </div>
      )}

      {/* Minimal Top Bar (hidden on landing page & preloader — clean pure cinema!) */}
      <header className={`topbar ${mode === 'intro' ? 'is-hidden' : ''} ${isLightPage ? 'is-light' : ''}`}>
        <div className="topbar-left">
          {mode === 'salon' ? (
            <span className="tagline">30 rue du Bourg-Tibourg • Paris 1854</span>
          ) : (
            <button type="button" className="back-btn" onClick={() => setMode('salon')}>
              ← Back to the salon
            </button>
          )}
        </div>

        <button
          type="button"
          className="topbar-center"
          onClick={() => setMode('salon')}
          aria-label="Mariage Frères Home"
        >
          <span>Mariage Frères</span>
          <span className="dot-sep" />
          <span>Thé Français</span>
        </button>

        <div className="topbar-right">
          <button
            type="button"
            className={`nav-link ${mode === 'about' ? 'is-active' : ''}`}
            onClick={() => setMode(mode === 'about' ? 'salon' : 'about')}
          >
            la maison
          </button>
          <span style={{ opacity: 0.45 }}>•</span>
          <span className="contact-wrap">
            <button type="button" className="nav-link" onClick={handleContactClick}>
              {showContactEmail ? 'bonjour@mariagefreres.com' : 'contact'}
            </button>
            {copiedToast && <span className="copied-toast">Copied</span>}
          </span>

          {totalCount > 0 && (
            <button
              type="button"
              className="bag-pill"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open Tea Selection"
            >
              <ShoppingBag size={11} />
              <span>{totalCount}</span>
            </button>
          )}

          <button
            type="button"
            className={`sound-btn ${soundOn ? 'is-on' : ''}`}
            onClick={handleToggleSound}
            aria-label={soundOn ? 'Mute ambient salon sound' : 'Play ambient salon sound'}
          >
            <svg className="sound-wave" viewBox="0 0 22 12">
              {soundOn ? (
                <path d="M1 6 C 4 1, 7 1, 10 6 S 16 11, 21 6" />
              ) : (
                <path d="M1 6 C 5 4, 7 8, 11 6 S 17 4, 21 6" opacity="0.6" />
              )}
            </svg>
          </button>
        </div>
      </header>

      {/* ==================== PHASE 2: CLEAN CONSERVATORY LANDING (NO TOP NAV, CLICK ANYWHERE) ==================== */}
      {mode === 'intro' && (
        <section className={`intro-screen ${introLeaving ? 'is-leaving' : ''} ${showPreloader ? 'is-behind' : ''}`}>
          <div className="intro-seal-wrap">
            <img
              src="/assets/mariage_freres_logo.ico"
              alt="Mariage Frères 1854 Medallion"
              className="intro-seal"
            />
          </div>

          <h1 className="intro-wordmark">Mariage Frères</h1>
          <div className="intro-divider">
            <span className="intro-rule" />
            <span className="intro-star" aria-hidden="true">✦</span>
            <span className="intro-rule" />
          </div>

          <div className="intro-sub is-ready">
            Maison de Thé — Paris, depuis 1854
          </div>

          <div className="intro-footer">
            <button type="button" className="intro-start-btn" onClick={handleEnterSalon}>
              Enter the Salon
            </button>
            <span className="intro-anywhere-hint">Click anywhere to enter</span>
          </div>
        </section>
      )}

      {/* ==================== PHASE 3: SINGLE 3D TEA JAR SALON HUD ==================== */}
      <div className={`salon-hud ${mode !== 'salon' ? 'is-hidden' : ''} ${isCollectionTransitioning ? 'is-switching' : ''}`}>
        <div className="salon-eyebrow" key={`eye-${displayCollection.id}`}>
          <span>{String(displayIndex + 1).padStart(2, '0')} / {String(TEA_COLLECTIONS.length).padStart(2, '0')}</span>
          <span>•</span>
          <span>{displayCollection.family}</span>
          <span>•</span>
          <span>{displayCollection.origin}</span>
        </div>

        <button
          type="button"
          className="stem-title-btn"
          onClick={() => setMode('detail')}
          aria-label={`Discover ${displayCollection.title}`}
        >
          <span className="stem-title" key={titleKey}>
            {renderSwashedTitle(displayCollection.title)}
          </span>
        </button>

        <button
          type="button"
          className="meadow-arrow is-prev"
          onClick={() => changeCollection(activeIndex - 1, -1)}
          aria-label="Previous tea collection"
        >
          <ChevronLeft size={16} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          className="meadow-arrow is-next"
          onClick={() => changeCollection(activeIndex + 1, 1)}
          aria-label="Next tea collection"
        >
          <ChevronRight size={16} strokeWidth={1.5} />
        </button>

        <div className="meadow-info" key={`info-${displayCollection.id}`}>
          <p>{displayCollection.description}</p>
          <button type="button" className="meadow-cta" onClick={() => setMode('detail')}>
            Discover Collection
          </button>
        </div>

        <div className="meadow-dots" role="tablist" aria-label="Tea collections">
          {TEA_COLLECTIONS.map((col, idx) => (
            <button
              key={col.id}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              aria-label={col.title}
              className={`meadow-dot-btn ${idx === activeIndex ? 'is-active' : ''}`}
              onClick={() => changeCollection(idx, idx > activeIndex ? 1 : -1)}
            />
          ))}
        </div>

        {!hasInteracted && (
          <div className="stage-hint">
            Scroll to turn canister • Tap for petals
          </div>
        )}

        <button
          type="button"
          className="meadow-thumb"
          key={`thumb-${displayCollection.id}`}
          onClick={() => setMode('detail')}
          aria-label={`Open ${displayCollection.title} showcase`}
        >
          <img src={displayCollection.thumbnail} alt={displayCollection.title} />
          <div className="meadow-thumb-meta">
            <span>{displayCollection.shortTitle}</span>
            <span>{displayCollection.price}</span>
          </div>
        </button>
      </div>

      {/* ==================== COLLECTION DETAIL PARCHMENT VIEW ==================== */}
      {mode === 'detail' && (
        <CollectionDetailView
          collection={currentCollection}
          nextCollection={nextCollection}
          onNextCollection={() => {
            changeCollection(activeIndex + 1, 1);
            const overlay = document.querySelector('.overlay-view');
            overlay?.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onAddToSelection={handleAddToSelection}
        />
      )}

      {/* ==================== LA MAISON HERITAGE VIEW ==================== */}
      {mode === 'about' && <MaisonAboutView onBackToMeadow={() => setMode('salon')} />}

      {/* ==================== BOUTIQUE SELECTION DRAWER ==================== */}
      {drawerOpen && (
        <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <h3>Your Selection</h3>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close selection drawer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="drawer-items">
              {selection.map(({ collection, qty }) => (
                <div className="drawer-item" key={collection.id}>
                  <img src={collection.thumbnail} alt={collection.title} />
                  <div className="drawer-item-info">
                    <strong>{collection.title}</strong>
                    <small>
                      {qty} × {collection.price} • {collection.weight}
                    </small>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(collection.id)}
                    aria-label={`Remove ${collection.title}`}
                    style={{ opacity: 0.6 }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>

            <div className="drawer-footer">
              <div className="drawer-total">
                <span>Estimated Total</span>
                <span>€{totalPrice.toFixed(2)}</span>
              </div>
              <button
                type="button"
                className="action-link-mono"
                style={{ width: '100%', textAlign: 'center' }}
                onClick={() => setCheckoutNote(true)}
              >
                Reserve at Le Marais Salon
              </button>
              {checkoutNote && (
                <p style={{ margin: 0, fontSize: 11.5, color: 'var(--ink-muted)', textAlign: 'center' }}>
                  Preview experience — visit mariagefreres.com/en/ to place an order.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function THREE_CLAMP(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
