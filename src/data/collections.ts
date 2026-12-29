export type TeaCanisterStyle = 'obsidian' | 'amber' | 'sapphire' | 'jade' | 'crimson';

export interface GallerySlide {
  src: string;
  caption: string;
  eyebrow: string;
  price?: string;
}

export interface PreparationStep {
  label: string;
  value: string;
  note: string;
}

export type BotanicalStyle = 'rose' | 'minimal' | 'cornflower' | 'bamboo' | 'seasonal';

export interface CollectionAtmosphere {
  /** Diagonal god-ray angle in radians */
  rayAngle: number;
  /** God-ray peak opacity */
  rayOpacity: number;
  /** Rising steam veil opacity */
  steamOpacity: number;
  /** UnrealBloomPass strength tuned per room mood */
  bloomStrength: number;
  /** UnrealBloomPass threshold tuned per room contrast */
  bloomThreshold: number;
  /** Key directional light position for distinct collection lighting */
  keyLightPos: [number, number, number];
  /** Key light color temperature */
  keyLightColor: string;
  /** Ambient fill light color */
  ambientColor: string;
  /** Ambient fill intensity */
  ambientIntensity: number;
  /** Foreground bounce light color */
  bounceColor: string;
  /** Foreground bounce intensity */
  bounceIntensity: number;
  /** Drift velocity multiplier & direction for botanical particles */
  driftX: number;
  driftY: number;
  /** Particle scale & opacity modulation */
  petalOpacity: number;
  petalScale: number;
  leafOpacity: number;
  leafSpeed: number;
  /** Dust mote opacity */
  dustOpacity: number;
  /** Lantern candle intensity */
  lanternIntensity: number;
  /** Color-grade warmth, contrast & saturation */
  gradeWarmth: number;
  gradeContrast: number;
  gradeSaturation: number;
  /** Atmospheric horizon/room haze tint and opacity */
  hazeColor: string;
  hazeOpacity: number;
  /** Subtle tabletop planar reflection pool opacity */
  pedestalReflOpacity: number;
  /** Foreground botanical presentation profile */
  botanicalStyle: BotanicalStyle;
  /** Foreground blossom card tint */
  blossomTint: string;
  /** Foreground botanical card opacity (for minimal vs lush moods) */
  botanicalOpacity: number;
  /** Ambient creature wing tint secondary */
  creatureAltColor: string;
}

export interface TeaThemePalette {
  bgTop: string;
  bgBottom: string;
  glowColor: string;
  fogColor: string;
  tinColor: string;
  tinRimColor: string;
  tinLabelAccent: string;
  steamColor: string;
  leafColor: string;
  petalAccent: string;
  goldDust: string;
  titleColor: string;
  accentColor: string;
  pageBg: string;
  pageCardBg: string;
  eyebrowColor: string;
}

export interface TeaCollection {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  description: string;
  story: string;
  canister: TeaCanisterStyle;
  stageBackdrop: string;
  thumbnail: string;
  backdropImage: string;
  cupImage: string;
  price: string;
  weight: string;
  origin: string;
  family: string;
  notes: string;
  infusion: string;
  edition: string;
  labelSubtitle: string;
  ingredientStory: {
    heading: string;
    composition: string;
    character: string;
    image: string;
    caption: string;
  };
  preparation: {
    temperature: string;
    time: string;
    dosage: string;
    vesselNote: string;
    steps: PreparationStep[];
  };
  atmosphere: CollectionAtmosphere;
  theme: TeaThemePalette;
  gallery: GallerySlide[];
  editorialBlocks: {
    image: string;
    title: string;
    copy: string;
    tag: string;
  }[];
  pairings: string[];
}

export const TEA_COLLECTIONS: TeaCollection[] = [
  {
    id: 'marco-polo',
    title: 'Marco Polo',
    shortTitle: 'Marco Polo',
    subtitle: 'Velvety Tibetan flowers & rare fruits steeped in Parisian legend since 1986.',
    description:
      'A poetic black tea perfumed with blossoms and honeyed fruits from distant lands — the unmistakable signature of Maison Mariage Frères.',
    story:
      'An iconic flavoured black tea of Maison Mariage Frères, Marco Polo brings together a secret bouquet of fruit and flower fragrances evoking China and Tibet — cherished for its fruity, flowery aroma and unmistakably velvety taste on the palate.',
    canister: 'obsidian',
    stageBackdrop: '/assets/backdrops/Burgundy%20Sunlit%20Camellia%20Interior.png',
    thumbnail: '/assets/tc918.webp',
    backdropImage: '/assets/Noel2026_Patisseries_desktop.webp',
    cupImage: '/assets/The-blanc-rosy.webp',
    price: '€24',
    weight: '100g Tin Canister',
    origin: 'China & Tibet (evocation)',
    family: 'Flavoured Black Tea',
    notes: 'Fruity & flowery bouquet, velvety mouthfeel',
    infusion: '95°C • 5 min',
    edition: 'Iconic House Blend',
    labelSubtitle: 'THÉ NOIR • FLEURS DU TIBET',
    ingredientStory: {
      heading: 'A Secret Bouquet of Flowers & Fruits',
      composition: 'Black tea base scented with proprietary fruit and flower fragrances (may contain traces of nuts).',
      character:
        'Described by Mariage Frères as wonderfully fruity and flowery with a signature velvety finish — composed to transport the palate toward distant lands from the very first infusion.',
      image: '/assets/tc918.webp',
      caption: 'Loose-leaf Marco Polo beside its signature matte black canister and crystal tasting cup.',
    },
    preparation: {
      temperature: '95°C',
      time: '5 minutes',
      dosage: '2.5 g / 20 cl',
      vesselNote: 'Warm porcelain or glass teapot to preserve the delicate floral bouquet.',
      steps: [
        { label: 'Water Temperature', value: '95°C', note: 'Use freshly heated low-mineral water just off the boil.' },
        { label: 'Steeping Time', value: '5 min', note: 'Allow whole leaves to unfurl fully for the velvety texture.' },
        { label: 'Proportion', value: '2.5 g / 20 cl', note: 'Approximately one silver tea scoop per cup.' },
      ],
    },
    atmosphere: {
      rayAngle: 0.62,
      rayOpacity: 0.2,
      steamOpacity: 0.14,
      bloomStrength: 0.19,
      bloomThreshold: 0.89,
      keyLightPos: [5.4, 6.8, 5.2],
      keyLightColor: '#ffdfbc',
      ambientColor: '#f8e6da',
      ambientIntensity: 0.66,
      bounceColor: '#d98a72',
      bounceIntensity: 8.5,
      driftX: -0.06,
      driftY: -0.14,
      petalOpacity: 0.78,
      petalScale: 1.02,
      leafOpacity: 0.88,
      leafSpeed: 0.9,
      dustOpacity: 0.78,
      lanternIntensity: 5.2,
      gradeWarmth: 0.04,
      gradeContrast: 1.0,
      gradeSaturation: 1.06,
      hazeColor: '#481520',
      hazeOpacity: 0.1,
      pedestalReflOpacity: 0.14,
      botanicalStyle: 'rose',
      blossomTint: '#dfb2bc',
      botanicalOpacity: 0.88,
      creatureAltColor: '#f3d4a0',
    },
    theme: {
      bgTop: '#160d0f',
      bgBottom: '#2d151b',
      glowColor: '#c46874',
      fogColor: '#1b1012',
      tinColor: '#141211',
      tinRimColor: '#d9b56c',
      tinLabelAccent: '#d9b262',
      steamColor: '#f6dfd4',
      leafColor: '#2d1e17',
      petalAccent: '#d06c7f',
      goldDust: '#f0d79c',
      titleColor: '#f2d9a3',
      accentColor: '#e2bd72',
      pageBg: '#f6efe5',
      pageCardBg: '#fcf9f4',
      eyebrowColor: '#8d5b34',
    },
    gallery: [
      {
        src: '/assets/tc918.webp',
        eyebrow: 'SIGNATURE CADDY',
        caption: 'Marco Polo Loose-Leaf Black Tea — Classic Black Canister & Cup',
        price: '€24',
      },
      {
        src: '/assets/Noel2026_Patisseries_desktop.webp',
        eyebrow: 'PÂTISSERIE AU THÉ',
        caption: 'Seasonal Tea Pâtisserie served in the Parisian Salon de Thé',
        price: '€48',
      },
      {
        src: '/assets/PushProduct-GuimauvesMarcoPolo-desktop_1.webp',
        eyebrow: 'ÉPICERIE GOURMANDE',
        caption: 'Guimauves au Thé Marco Polo',
        price: '€19',
      },
      {
        src: '/assets/3Push_Noel2026_ConnaisseurNoel.webp',
        eyebrow: 'COFFRET CONNAISSEUR',
        caption: 'Tea & Confiture Tasting Presentation',
        price: '€58',
      },
    ],
    editorialBlocks: [
      {
        image: '/assets/Noel2026_Patisseries_desktop.webp',
        tag: 'SALON DE THÉ • PARIS',
        title: 'Pastry as Perfume',
        copy: 'In the Parisian tearooms of Mariage Frères, tea extends beyond the cup into seasonal pâtisserie, pairing delicate glazes and cakes directly alongside aromatic infusions.',
      },
      {
        image: '/assets/PushProduct-GuimauvesMarcoPolo-desktop_1.webp',
        tag: 'GOURMANDISE',
        title: 'Marco Polo Confections',
        copy: 'Soft tea-scented confections extend the Maison’s iconic floral signature from loose-leaf canister to afternoon accompaniment.',
      },
    ],
    pairings: ['Shortbread biscuits', 'Seasonal tea pastry', 'Guimauves Marco Polo', 'Dark chocolate'],
  },
  {
    id: 'haute-couture',
    title: 'Haute Couture',
    shortTitle: 'Haute Couture',
    subtitle: 'Tailored Parisian canisters dressed in gold, sapphire, rose, and crimson.',
    description:
      'Iconic canisters including French Breakfast, Rue du Bourg-Tibourg, and 1854 — crafted for refined morning rituals.',
    story:
      'Presented in tall lacquered metal canisters, the Haute Couture wardrobe brings together Mariage Frères’ signature Parisian classics — including French Breakfast Tea — for an unmistakably French morning table.',
    canister: 'amber',
    stageBackdrop: '/assets/backdrops/Golden%20Hour%20in%20a%20Gilded%20Room.png',
    thumbnail: '/assets/Slider-2026-10-HauteCouture_desktop.webp',
    backdropImage: '/assets/Slider-2026-10-HauteCouture_desktop.webp',
    cupImage: '/assets/The-jaune_4.webp',
    price: '€26',
    weight: '100g Collector Tin',
    origin: 'Paris Blending Atelier',
    family: 'Morning & Classic Blends',
    notes: 'Full-bodied morning cup, rounded & balanced character',
    infusion: '95°C • 5 min',
    edition: 'Haute Couture Wardrobe',
    labelSubtitle: 'FRENCH BREAKFAST • PARIS 1854',
    ingredientStory: {
      heading: 'A Wardrobe of Parisian Classics',
      composition: 'Whole-leaf black tea blends offered in lacquered canisters and natural cotton muslin sachets.',
      character:
        'Designed to accompany viennoiserie and fine chocolate, balancing brisk morning structure with smooth, lingering warmth.',
      image: '/assets/tb7000.webp',
      caption: 'French Breakfast Tea presented in hand-sewn cotton muslin sachets with crystal tasting cup.',
    },
    preparation: {
      temperature: '95°C',
      time: '5 minutes',
      dosage: '2.5 g / 20 cl',
      vesselNote: 'Official Mariage Frères guidance for French Breakfast Tea — enjoyable plain or with a splash of milk.',
      steps: [
        { label: 'Water Temperature', value: '95°C', note: 'Heat fresh water to 95°C before pouring over leaves.' },
        { label: 'Steeping Time', value: '5 min', note: 'Full 5-minute steep develops body and morning richness.' },
        { label: 'Proportion', value: '2.5 g / 20 cl', note: 'Use loose leaf or one cotton muslin sachet per 20 cl cup.' },
      ],
    },
    atmosphere: {
      rayAngle: 0.46,
      rayOpacity: 0.26,
      steamOpacity: 0.09,
      bloomStrength: 0.2,
      bloomThreshold: 0.88,
      keyLightPos: [6.4, 7.6, 4.4],
      keyLightColor: '#ffe7be',
      ambientColor: '#f2dec8',
      ambientIntensity: 0.62,
      bounceColor: '#e2ab55',
      bounceIntensity: 9.0,
      driftX: -0.08,
      driftY: -0.08,
      petalOpacity: 0.4,
      petalScale: 0.72,
      leafOpacity: 0.52,
      leafSpeed: 0.62,
      dustOpacity: 0.88,
      lanternIntensity: 4.8,
      gradeWarmth: 0.045,
      gradeContrast: 1.02,
      gradeSaturation: 1.08,
      hazeColor: '#401514',
      hazeOpacity: 0.08,
      pedestalReflOpacity: 0.16,
      botanicalStyle: 'minimal',
      blossomTint: '#e8d4ac',
      botanicalOpacity: 0.42,
      creatureAltColor: '#fff0c9',
    },
    theme: {
      bgTop: '#171008',
      bgBottom: '#3c240c',
      glowColor: '#e2a44c',
      fogColor: '#1f150b',
      tinColor: '#9c2320',
      tinRimColor: '#ebc878',
      tinLabelAccent: '#f2d080',
      steamColor: '#fcedd2',
      leafColor: '#362111',
      petalAccent: '#f0b85a',
      goldDust: '#ffe5a8',
      titleColor: '#f7dfa4',
      accentColor: '#eac675',
      pageBg: '#f6efe2',
      pageCardBg: '#fdfaf3',
      eyebrowColor: '#8d5b20',
    },
    gallery: [
      {
        src: '/assets/Slider-2026-10-HauteCouture_desktop.webp',
        eyebrow: 'COLLECTION COUTURE',
        caption: '1854, Bourg-Tibourg, French Tea & Haute Couture Collector Canisters',
        price: '€26',
      },
      {
        src: '/assets/Slider-2025-10-ChocolateWeek_desktop_1.webp',
        eyebrow: 'SEMAINE DU CHOCOLAT',
        caption: 'Chocolat des Mandarins — Tea-Inspired Chocolate Collection',
        price: '€32',
      },
      {
        src: '/assets/tb7000.webp',
        eyebrow: 'SACHETS MOUSSELINE',
        caption: 'French Breakfast Tea in natural cotton muslin sachets',
        price: '€28',
      },
      {
        src: '/assets/2push_Noel2026_EpicerieAuThe.webp',
        eyebrow: 'ÉPICERIE FINE',
        caption: 'Artisanal Tea Loaf & Dark Chocolate Selection',
        price: '€24',
      },
    ],
    editorialBlocks: [
      {
        image: '/assets/Slider-2025-10-ChocolateWeek_desktop_1.webp',
        tag: 'TERROIR & CACAO',
        title: 'Amber Liquor & Dark Cacao',
        copy: 'Poured into faceted glass or fine porcelain, the warm morning infusion brings balance alongside tea-inspired chocolates and pastry.',
      },
      {
        image: '/assets/tb7000.webp',
        tag: 'COTTON MUSLIN',
        title: 'Space for Whole Leaves',
        copy: 'Mariage Frères cotton muslin sachets give whole leaves room to expand freely during the infusion.',
      },
    ],
    pairings: ['Warm croissant', 'Orange marmalade', 'Chocolate squares', 'Morning viennoiserie'],
  },
  {
    id: 'millesimes',
    title: 'Millésimes',
    shortTitle: 'Millésimes',
    subtitle: 'Vintage-dated tea harvests presented inside midnight-indigo caddies.',
    description:
      'Numbered vintage harvests sealed to preserve aromatic evolution — inspired by the cellar culture of fine French wines.',
    story:
      'Thés Millésimés celebrates singular harvest years inside deep sapphire canisters marked with the official Mariage Frères vintage emblem — honoring patient maturation and careful single-lot curation.',
    canister: 'sapphire',
    stageBackdrop: '/assets/backdrops/Cornflowers%20in%20a%20Moody%20Blue%20Interior.png',
    thumbnail: '/assets/Slider-2025-07-ThesMillesimes2025-desktop-2_1.webp',
    backdropImage: '/assets/Slider-2025-07-ThesMillesimes2025-desktop-2_1.webp',
    cupImage: '/assets/The-bleu.webp',
    price: '€45',
    weight: '80g Vintage Caddy',
    origin: 'Selected Harvests',
    family: 'Vintage & Aged Teas',
    notes: 'Complex, refined & evolving vintage profile',
    infusion: '90°C • 4 min',
    edition: '2025 Vintage Showcase',
    labelSubtitle: 'GRAND CRU • RÉCOLTE 2025',
    ingredientStory: {
      heading: 'Harvests Marked by Their Year',
      composition: 'Curated whole-leaf teas and classic botanical-blossomed creations (including blue cornflower petals).',
      character:
        'Each harvest reflects the season and garden conditions of its vintage year, best savoured slowly in a quiet tasting setting.',
      image: '/assets/t8005.webp',
      caption: 'Whole-leaf tea accented with vibrant blue cornflower petals and the Mariage Frères monogram.',
    },
    preparation: {
      temperature: '90°C',
      time: '4 minutes',
      dosage: '2.5 g / 20 cl',
      vesselNote: 'General tasting guide for delicate vintage & blue-blossomed teas; adjust gently to taste.',
      steps: [
        { label: 'Water Temperature', value: '90°C', note: 'Slightly cooler than boiling to preserve subtle aromatics.' },
        { label: 'Steeping Time', value: '4 min', note: 'Decant promptly after steeping for clarity.' },
        { label: 'Proportion', value: '2.5 g / 20 cl', note: 'A measured scoop reveals layered fragrance without heaviness.' },
      ],
    },
    atmosphere: {
      rayAngle: 0.74,
      rayOpacity: 0.19,
      steamOpacity: 0.1,
      bloomStrength: 0.18,
      bloomThreshold: 0.91,
      keyLightPos: [4.2, 6.4, 6.4],
      keyLightColor: '#d9e7ff',
      ambientColor: '#c8daf2',
      ambientIntensity: 0.68,
      bounceColor: '#769cd4',
      bounceIntensity: 8.5,
      driftX: 0.03,
      driftY: -0.06,
      petalOpacity: 0.66,
      petalScale: 0.84,
      leafOpacity: 0.7,
      leafSpeed: 0.52,
      dustOpacity: 0.68,
      lanternIntensity: 3.4,
      gradeWarmth: -0.025,
      gradeContrast: 1.0,
      gradeSaturation: 1.04,
      hazeColor: '#162b4a',
      hazeOpacity: 0.1,
      pedestalReflOpacity: 0.13,
      botanicalStyle: 'cornflower',
      blossomTint: '#6c92e0',
      botanicalOpacity: 0.82,
      creatureAltColor: '#cfe0ff',
    },
    theme: {
      bgTop: '#080e1a',
      bgBottom: '#142744',
      glowColor: '#5888cc',
      fogColor: '#0c1524',
      tinColor: '#12294a',
      tinRimColor: '#d9c080',
      tinLabelAccent: '#e2ca88',
      steamColor: '#dbe7f8',
      leafColor: '#1a2738',
      petalAccent: '#5f90ee',
      goldDust: '#dce6fb',
      titleColor: '#efe1bc',
      accentColor: '#c9d7ee',
      pageBg: '#eff1f5',
      pageCardBg: '#fafbfe',
      eyebrowColor: '#2c4c7e',
    },
    gallery: [
      {
        src: '/assets/Slider-2025-07-ThesMillesimes2025-desktop-2_1.webp',
        eyebrow: 'THÉ MILLÉSIMÉ 2025',
        caption: 'Vintage Tea Caddy bearing the official Mariage Frères aged seal',
        price: '€45',
      },
      {
        src: '/assets/Slider-2026-11_CoffretsNoel2026_desktop.webp',
        eyebrow: 'COFFRET DÉCOUVERTE',
        caption: 'Iskandar, Opéra & Marco Polo Tasting Coffret',
        price: '€72',
      },
      {
        src: '/assets/Noel2026__Collections_Bandeau_desktop.webp',
        eyebrow: 'NOËL IMPÉRIAL',
        caption: 'Sapphire Lacquered Tin & Collector Gift Case',
        price: '€34',
      },
      {
        src: '/assets/t8005.webp',
        eyebrow: 'BOTANICAL ART',
        caption: 'Whole Tea Leaves with Blue Cornflower Petals',
        price: '€24',
      },
    ],
    editorialBlocks: [
      {
        image: '/assets/Slider-2026-11_CoffretsNoel2026_desktop.webp',
        tag: 'THE CELLAR',
        title: 'Curated Discovery Sets',
        copy: 'Signature coffrets bring complementary aromatic families together for side-by-side comparison at home.',
      },
      {
        image: '/assets/t8005.webp',
        tag: 'SIGNATURE BLENDING',
        title: 'Blue Cornflower & Leaf',
        copy: 'Deep folded tea leaves studded with blue cornflower petals reflect the visual precision of classic French tea blending.',
      },
    ],
    pairings: ['Aged Comté', 'Toasted almonds', 'Poached pear', 'Dark chocolate'],
  },
  {
    id: 'matcha-midori',
    title: 'Matcha Midori',
    shortTitle: 'Matcha Midori',
    subtitle: 'Stone-milled emerald Japanese green tea prepared with a bamboo whisk.',
    description:
      'Vibrant Japanese matcha powder radiating fresh botanical brightness — prepared gently with cooler water and a bamboo chasen.',
    story:
      'Showcased alongside traditional bamboo whisk and scoop, Matcha Midori celebrates the serene green tea tradition of Japan inside a refined Parisian tea house setting.',
    canister: 'jade',
    stageBackdrop: '/assets/backdrops/Sunlit%20Sage%20Tea%20Room%20Still%20Life.png',
    thumbnail: '/assets/Slider-2026-02-Matcha-v4_1.webp',
    backdropImage: '/assets/Slider-2026-02-Matcha-v4_1.webp',
    cupImage: '/assets/The-vert.webp',
    price: '€38',
    weight: '30g Hermetic Tin',
    origin: 'Japan',
    family: 'Japanese Green Tea (Matcha)',
    notes: 'Fresh green vitality, smooth whisked texture',
    infusion: '70–80°C • Whisked',
    edition: 'Japanese Matcha Collection',
    labelSubtitle: 'GRAND MATCHA • JAPON',
    ingredientStory: {
      heading: 'Pure Milled Green Tea Leaf',
      composition: 'Finely ground Japanese green tea prepared directly in the bowl with warm water.',
      character:
        'Using water kept below boiling preserves Matcha’s natural sweetness and vibrant emerald colour without bringing out bitterness.',
      image: '/assets/PushProductLaMaison-Engagements-Desktop.webp',
      caption: 'Freshly harvested green tea leaves gathered in a woven basket.',
    },
    preparation: {
      temperature: '70–80°C',
      time: 'Whisk gently',
      dosage: '1–2 bamboo scoops',
      vesselNote: 'Whisk briskly with a bamboo chasen in a wide warm bowl until fine foam forms.',
      steps: [
        { label: 'Water Temperature', value: '70–80°C', note: 'Cool water prevents scorching delicate green tea powder.' },
        { label: 'Preparation', value: 'Chasen Whisk', note: 'Whisk in a brisk zigzag motion until velvety and luminous.' },
        { label: 'Proportion', value: 'Chashaku Scoop', note: 'Sift before whisking for a smooth, silky cup.' },
      ],
    },
    atmosphere: {
      rayAngle: 0.36,
      rayOpacity: 0.24,
      steamOpacity: 0.17,
      bloomStrength: 0.17,
      bloomThreshold: 0.92,
      keyLightPos: [6.0, 7.8, 5.2],
      keyLightColor: '#eef8e2',
      ambientColor: '#dcead2',
      ambientIntensity: 0.76,
      bounceColor: '#88bc6d',
      bounceIntensity: 8.0,
      driftX: -0.04,
      driftY: 0.04,
      petalOpacity: 0.54,
      petalScale: 0.84,
      leafOpacity: 0.96,
      leafSpeed: 0.7,
      dustOpacity: 0.62,
      lanternIntensity: 3.6,
      gradeWarmth: 0.01,
      gradeContrast: 1.0,
      gradeSaturation: 1.06,
      hazeColor: '#25442b',
      hazeOpacity: 0.09,
      pedestalReflOpacity: 0.12,
      botanicalStyle: 'bamboo',
      blossomTint: '#e2edd4',
      botanicalOpacity: 0.86,
      creatureAltColor: '#e8f5b8',
    },
    theme: {
      bgTop: '#0a140b',
      bgBottom: '#1c3a1d',
      glowColor: '#76b05c',
      fogColor: '#0e1b0f',
      tinColor: '#1b361f',
      tinRimColor: '#d9bc73',
      tinLabelAccent: '#dfc47c',
      steamColor: '#e4f1db',
      leafColor: '#2a5223',
      petalAccent: '#86c963',
      goldDust: '#e7f0b8',
      titleColor: '#f2dfb0',
      accentColor: '#d8c982',
      pageBg: '#eff3ea',
      pageCardBg: '#fafcf7',
      eyebrowColor: '#37612a',
    },
    gallery: [
      {
        src: '/assets/Slider-2026-02-Matcha-v4_1.webp',
        eyebrow: 'MATCHA MIDORI',
        caption: 'Emerald Matcha bowl paired with canister and traditional bamboo whisk',
        price: '€38',
      },
      {
        src: '/assets/Slider-2027-01-TheDesSignesMouton-desktop.webp',
        eyebrow: 'THÉ DES SIGNES',
        caption: 'Celestial turquoise collector edition canister',
        price: '€36',
      },
      {
        src: '/assets/PushProductLaMaison-Engagements-Desktop.webp',
        eyebrow: 'NOS ENGAGEMENTS',
        caption: 'Fresh green tea leaves gathered in woven baskets',
        price: 'Harvest',
      },
    ],
    editorialBlocks: [
      {
        image: '/assets/PushProductLaMaison-Engagements-Desktop.webp',
        tag: 'NOS ENGAGEMENTS',
        title: 'Respect for the Leaf',
        copy: 'Mariage Frères highlights thoughtful sourcing and stewardship across tea-growing regions featured in its seasonal showcases.',
      },
      {
        image: '/assets/Slider-2027-01-TheDesSignesMouton-desktop.webp',
        tag: 'COLLECTOR EDITION',
        title: 'Tea & Ceremony',
        copy: 'From luminous porcelain cups to seasonal lacquered canisters, presentation remains integral to the French Art of Tea.',
      },
    ],
    pairings: ['Yuzu tartlet', 'White chocolate', 'Sesame sweets', 'Pistachio pastry'],
  },
  {
    id: 'noel-imperial',
    title: 'Noël Impérial',
    shortTitle: 'Noël Impérial',
    subtitle: 'Festive red & gold holiday canisters inspired by winter lights in Paris.',
    description:
      'Seasonal holiday teas and sculptural Art Deco teapots presented inside glowing crimson and gold canisters.',
    story:
      'Mariage Frères’ festive holiday showcase gathers Noël Over The Rainbow, Esprit de Noël, Christmas in Love, and mirror-finished Objets du Thé designed for winter celebrations around the table.',
    canister: 'crimson',
    stageBackdrop: '/assets/backdrops/Elegant%20Holiday%20Green%20Room%20Display.png',
    thumbnail: '/assets/Slider-2026-11_NoelOverTheRainbow_desktop_2.webp',
    backdropImage: '/assets/Slider-2026-11_NoelOverTheRainbow_desktop_2.webp',
    cupImage: '/assets/The-rouge-v3_1.webp',
    price: '€32',
    weight: '100g Holiday Tin',
    origin: 'Paris Holiday Collection',
    family: 'Seasonal Holiday Showcase',
    notes: 'Warm, festive winter presentation',
    infusion: '95°C • 5 min',
    edition: 'Holiday 2026 Showcase',
    labelSubtitle: 'ÉDITION DE NOËL • PARIS',
    ingredientStory: {
      heading: 'A Festive Parisian Tea Table',
      composition: 'Seasonal holiday editions spanning black, red (rooibos), and scented festive blends.',
      character:
        'Dressed in gilded canisters and crimson gift boxes to pair with holiday pâtisserie, chocolates, and evening gatherings.',
      image: '/assets/PushCategorie-ArtDecov2025-desktop_1.webp',
      caption: 'Mirror-finished Art Deco teapot beside a fine Mariage Frères porcelain cup.',
    },
    preparation: {
      temperature: '95°C',
      time: '5 minutes',
      dosage: '2.5 g / 20 cl',
      vesselNote: 'Warm the teapot first to hold steady heat throughout winter table service.',
      steps: [
        { label: 'Water Temperature', value: '95°C', note: 'Ideal for festive black and red holiday infusions.' },
        { label: 'Steeping Time', value: '5 min', note: 'Let warm holiday aromatics open slowly in the pot.' },
        { label: 'Serving Vessel', value: 'Art Deco Teapot', note: 'Insulated metal shells keep every second cup fragrant and hot.' },
      ],
    },
    atmosphere: {
      rayAngle: 0.56,
      rayOpacity: 0.24,
      steamOpacity: 0.14,
      bloomStrength: 0.22,
      bloomThreshold: 0.87,
      keyLightPos: [4.8, 6.0, 5.6],
      keyLightColor: '#ffd998',
      ambientColor: '#c4d9c0',
      ambientIntensity: 0.66,
      bounceColor: '#5d8a55',
      bounceIntensity: 9.0,
      driftX: -0.03,
      driftY: 0.06,
      petalOpacity: 0.62,
      petalScale: 0.8,
      leafOpacity: 0.82,
      leafSpeed: 0.66,
      dustOpacity: 0.88,
      lanternIntensity: 6.4,
      gradeWarmth: 0.04,
      gradeContrast: 1.02,
      gradeSaturation: 1.07,
      hazeColor: '#163524',
      hazeOpacity: 0.1,
      pedestalReflOpacity: 0.16,
      botanicalStyle: 'seasonal',
      blossomTint: '#e2cba0',
      botanicalOpacity: 0.82,
      creatureAltColor: '#ffdca0',
    },
    theme: {
      bgTop: '#190a09',
      bgBottom: '#421611',
      glowColor: '#d46c32',
      fogColor: '#210e0c',
      tinColor: '#8d1d16',
      tinRimColor: '#edc975',
      tinLabelAccent: '#f4d380',
      steamColor: '#fae2cf',
      leafColor: '#3d1c12',
      petalAccent: '#e6783c',
      goldDust: '#ffe5a4',
      titleColor: '#f6d897',
      accentColor: '#e8c16f',
      pageBg: '#f6ede4',
      pageCardBg: '#fcf8f3',
      eyebrowColor: '#8a351e',
    },
    gallery: [
      {
        src: '/assets/Slider-2026-11_NoelOverTheRainbow_desktop_2.webp',
        eyebrow: 'NOËL OVER THE RAINBOW',
        caption: 'Gilded Holiday Canister & Matching Gift Box',
        price: '€32',
      },
      {
        src: '/assets/Slider-2026-11_OverTheRainbow_desktop_2.webp',
        eyebrow: 'ICONIC SPECTRUM',
        caption: 'Love, Noël, Paris, London, Peace & Tokyo — Collector Series',
        price: '€29',
      },
      {
        src: '/assets/Slider-2026-11_EspritDeNoel_desktop_1.webp',
        eyebrow: 'ESPRIT DE NOËL',
        caption: 'Classic black canister crowned by a striped Parisian balloon',
        price: '€28',
      },
      {
        src: '/assets/2push_Noel2026_ObjetsDuThe.webp',
        eyebrow: 'OBJETS DU THÉ',
        caption: 'Mirror-finished Artisan Teapot & Fine Porcelain Cup',
        price: '€195',
      },
      {
        src: '/assets/3Push_Noel2026_BucheDeNoelTea.webp',
        eyebrow: 'CHRISTMAS IN LOVE',
        caption: 'Limited crimson & gold holiday tea edition',
        price: '€32',
      },
    ],
    editorialBlocks: [
      {
        image: '/assets/PushCategorie-ArtDecov2025-desktop_1.webp',
        tag: 'OBJETS DU THÉ',
        title: 'Sculptural Teapots & Porcelain',
        copy: 'Art Deco metallic teapots reflect candlelight across the table while keeping every infusion warmly insulated.',
      },
      {
        image: '/assets/PushCategorie-TeaClub-desktop.webp',
        tag: 'THE TEA CLUB',
        title: 'The Ceremony of Service',
        copy: 'Unhurried pouring in white-linen salons expresses the timeless hospitality of the French Art of Tea.',
      },
    ],
    pairings: ['Holiday cake', 'Candied chestnut', 'Citrus zest', 'Crème brûlée'],
  },
];

export const TEA_FAMILIES = [
  { name: 'Thé Blanc', english: 'White Tea', image: '/assets/The-blanc.webp', note: 'Silvery buds & whisper-soft florals' },
  { name: 'Thé Blanc Rosé', english: 'Rosé White', image: '/assets/The-blanc-rosy.webp', note: 'Delicate blush petals & orchard mist' },
  { name: 'Thé Vert', english: 'Green Tea', image: '/assets/The-vert.webp', note: 'Fresh spring grass & serene umami' },
  { name: 'Thé Jaune', english: 'Yellow Tea', image: '/assets/The-jaune_4.webp', note: 'Sun-warmed honey & rare velvet' },
  { name: 'Thé Bleu', english: 'Blue Oolong', image: '/assets/The-bleu.webp', note: 'Roasted orchid & mountain clarity' },
  { name: 'Thé Noir', english: 'Black Tea', image: '/assets/The-noir-v3_1.webp', note: 'Malted amber, spice & royal depth' },
  { name: 'Thé Rouge', english: 'Red Rooibos', image: '/assets/The-rouge-v3_1.webp', note: 'Theine-free ruby warmth & vanilla' },
  { name: 'Pu-erh', english: 'Aged Dark', image: '/assets/Thepu-erh_1.webp', note: 'Cellar-matured earth & silky cacao' },
];

export const HERITAGE_TIMELINE = [
  { label: 'Royal Expeditions', detail: 'Nicolas & Pierre Mariage — Persia & India', period: '1660 — 1669' },
  { label: 'Maison Fondée', detail: '30 rue du Bourg-Tibourg, Le Marais', period: '1854 — Today' },
  { label: 'Marco Polo Legend', detail: 'Birth of the house signature floral blend', period: '1986' },
  { label: 'Salon de Thé Virtuel', detail: 'Global salons in Paris, London & Tokyo', period: '2026' },
];

export const PARISIAN_SALONS = [
  'Le Marais — 30 rue du Bourg-Tibourg',
  'Étoile — 260 Faubourg Saint-Honoré',
  'Rive Gauche — 13 rue des Grands-Augustins',
  'Louvre — Carrousel du Louvre',
  'Printemps Haussmann — Paris',
  'Covent Garden — King Street, London',
  'Ginza — Chuo-ku, Tokyo',
];

export const SAVOIR_FAIRE = [
  'Over 1,000 references of single-origin teas',
  'Haute Couture seasonal scented creations',
  'Cellar-aged Thés Millésimés & rare harvests',
  'Parisian Pâtisserie & Épicerie au Thé',
  'Handcrafted teapots & cotton muslin sachets',
  'Private tastings & Tea Club workshops',
];
