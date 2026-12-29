import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { TeaCollection, TeaThemePalette } from '../data/collections';
import {
  createAgedTablePBR,
  createBrushedMetalTexture,
  createButterflyWingTexture,
  createContactDecalTexture,
  createFlowMapTexture,
  createMarblePBR,
  createRealisticPetalTexture,
  createSoftGlowTexture,
  seededRandom,
  type ButterflySpecies,
  type MarblePBRSet,
  type TablePBRSet,
} from './proceduralAssets';

export type SceneMode = 'intro' | 'salon' | 'detail' | 'about';

interface PaletteColors {
  bgTop: THREE.Color;
  bgBottom: THREE.Color;
  glowColor: THREE.Color;
  steamColor: THREE.Color;
  leafColor: THREE.Color;
  petalAccent: THREE.Color;
  goldDust: THREE.Color;
  tinColor: THREE.Color;
  tinRimColor: THREE.Color;
}

function toPalette(t: TeaThemePalette): PaletteColors {
  return {
    bgTop: new THREE.Color(t.bgTop),
    bgBottom: new THREE.Color(t.bgBottom),
    glowColor: new THREE.Color(t.glowColor),
    steamColor: new THREE.Color(t.steamColor),
    leafColor: new THREE.Color(t.leafColor),
    petalAccent: new THREE.Color(t.petalAccent),
    goldDust: new THREE.Color(t.goldDust),
    tinColor: new THREE.Color(t.tinColor),
    tinRimColor: new THREE.Color(t.tinRimColor),
  };
}

/** Cinematic warm Parisian color-grading post pass */
const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uWarmth: { value: 0.04 },
    uContrast: { value: 1.04 },
    uSaturation: { value: 1.06 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uWarmth;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;

    float rand(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Subtle warm highlight / cool deep shadow split tone
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col += vec3(uWarmth, uWarmth * 0.45, -uWarmth * 0.35) * smoothstep(0.25, 0.9, luma);

      // Gentle saturation + contrast curve with lifted dark floor to preserve paneling detail
      col = mix(vec3(luma), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;
      col = max(col, vec3(0.014, 0.011, 0.01));

      // Delicate film grain finish
      col += (rand(vUv * 640.0 + uTime * 0.1) - 0.5) * 0.006;

      // Very light optical lens vignette (keeps both edges clearly visible!)
      float v = smoothstep(1.42, 0.46, length((vUv - 0.5) * vec2(1.06, 1.02)));
      col *= mix(0.95, 1.02, v);

      gl_FragColor = vec4(max(col, vec3(0.0)), tex.a);
    }
  `,
};

interface CanisterLabelPBR {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/** Builds a 360° canister PBR set: foil-embossed front parchment label + seamless back heritage seal */
function createCanisterLabelPBR(col: TeaCollection, sealImage?: HTMLImageElement | null): CanisterLabelPBR {
  const w = 1024;
  const h = 1024;
  const aC = document.createElement('canvas');
  const bC = document.createElement('canvas');
  const rC = document.createElement('canvas');
  const mC = document.createElement('canvas');
  [aC, bC, rC, mC].forEach((c) => {
    c.width = w;
    c.height = h;
  });

  const ctx = aC.getContext('2d')!;
  const bCtx = bC.getContext('2d')!;
  const rCtx = rC.getContext('2d')!;
  const mCtx = mC.getContext('2d')!;

  // Base satin lacquered tin maps
  ctx.fillStyle = col.theme.tinColor;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Lacquer roughness (~0.18 = #2e) and metalness (~0.42 = #6b)
  rCtx.fillStyle = '#323232';
  rCtx.fillRect(0, 0, w, h);
  mCtx.fillStyle = '#6c6c6c';
  mCtx.fillRect(0, 0, w, h);

  const sheen = ctx.createLinearGradient(0, 0, w, 0);
  sheen.addColorStop(0.0, 'rgba(0,0,0,0.34)');
  sheen.addColorStop(0.28, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.42, 'rgba(255,244,218,0.14)');
  sheen.addColorStop(0.55, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(0.76, 'rgba(255,240,210,0.09)');
  sheen.addColorStop(1.0, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Raised metallic gold pinstripe bands along top & bottom across ALL 4 PBR maps
  const drawStripe = (y: number, lw: number) => {
    ctx.strokeStyle = col.theme.tinRimColor;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();

    bCtx.strokeStyle = '#ececec';
    bCtx.lineWidth = lw;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(w, y);
    bCtx.stroke();

    rCtx.strokeStyle = '#242424';
    rCtx.lineWidth = lw;
    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(w, y);
    rCtx.stroke();

    mCtx.strokeStyle = '#f2f2f2';
    mCtx.lineWidth = lw;
    mCtx.beginPath();
    mCtx.moveTo(0, y);
    mCtx.lineTo(w, y);
    mCtx.stroke();
  };
  drawStripe(56, 5);
  drawStripe(72, 2);
  drawStripe(h - 72, 2);
  drawStripe(h - 56, 5);

  // Helper to paint foil-embossed front label centered at lx
  const drawFrontLabel = (lx: number, ly: number) => {
    const cardW = 398;
    const cardH = 534;

    const labelGrad = ctx.createLinearGradient(lx - cardW / 2, ly - cardH / 2, lx + cardW / 2, ly + cardH / 2);
    labelGrad.addColorStop(0, '#f4e4bc');
    labelGrad.addColorStop(0.45, '#e8cf90');
    labelGrad.addColorStop(1, '#d5b56c');

    ctx.save();
    ctx.fillStyle = labelGrad;
    ctx.shadowColor = 'rgba(0,0,0,0.52)';
    ctx.shadowBlur = 26;
    ctx.fillRect(lx - cardW / 2, ly - cardH / 2, cardW, cardH);
    ctx.restore();

    // Matte parchment paper surface on bump/roughness/metalness maps
    bCtx.fillStyle = '#929292';
    bCtx.fillRect(lx - cardW / 2, ly - cardH / 2, cardW, cardH);
    rCtx.fillStyle = '#c8c8c8'; // matte fine paper (~0.78 roughness)
    rCtx.fillRect(lx - cardW / 2, ly - cardH / 2, cardW, cardH);
    mCtx.fillStyle = '#080808'; // non-metallic paper
    mCtx.fillRect(lx - cardW / 2, ly - cardH / 2, cardW, cardH);

    // Foil-embossed double border frame
    const drawFoilRect = (inset: number, lw: number) => {
      ctx.strokeStyle = '#33230f';
      ctx.lineWidth = lw;
      ctx.strokeRect(lx - cardW / 2 + inset, ly - cardH / 2 + inset, cardW - inset * 2, cardH - inset * 2);

      bCtx.strokeStyle = '#f8f8f8';
      bCtx.lineWidth = lw + 1.5;
      bCtx.strokeRect(lx - cardW / 2 + inset, ly - cardH / 2 + inset, cardW - inset * 2, cardH - inset * 2);

      rCtx.strokeStyle = '#2d2d2d';
      rCtx.lineWidth = lw + 1.5;
      rCtx.strokeRect(lx - cardW / 2 + inset, ly - cardH / 2 + inset, cardW - inset * 2, cardH - inset * 2);

      mCtx.strokeStyle = '#e8e8e8';
      mCtx.lineWidth = lw + 1.5;
      mCtx.strokeRect(lx - cardW / 2 + inset, ly - cardH / 2 + inset, cardW - inset * 2, cardH - inset * 2);
    };
    drawFoilRect(12, 4);
    drawFoilRect(22, 1.5);

    if (sealImage && sealImage.complete && sealImage.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(lx, ly - 102, 118, 96, 0, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.globalCompositeOperation = 'multiply';
      const s = Math.min(sealImage.naturalWidth, sealImage.naturalHeight);
      ctx.drawImage(
        sealImage,
        (sealImage.naturalWidth - s) * 0.5,
        (sealImage.naturalHeight - s) * 0.08,
        s,
        s * 0.82,
        lx - 122,
        ly - 208,
        244,
        210
      );
      ctx.restore();
    }

    // Embossed gold crest ellipse catches real specular glint on drag!
    [ctx, bCtx, rCtx, mCtx].forEach((targetCtx, ci) => {
      targetCtx.strokeStyle = ci === 0 ? '#382712' : ci === 1 ? '#ffffff' : ci === 2 ? '#262626' : '#f0f0f0';
      targetCtx.lineWidth = ci === 0 ? 2.6 : 4;
      targetCtx.beginPath();
      targetCtx.ellipse(lx, ly - 102, 118, 96, 0, 0, Math.PI * 2);
      targetCtx.stroke();
    });

    // Embossed title & Mariage Frères wordmark
    ctx.fillStyle = '#1d1409';
    ctx.textAlign = 'center';
    ctx.font = '600 23px Georgia, serif';
    ctx.fillText('MARIAGE FRÈRES', lx, ly + 42);
    ctx.font = 'italic 16px Georgia, serif';
    ctx.fillText('Thé à Paris depuis 1854', lx, ly + 69);

    bCtx.fillStyle = '#ffffff';
    bCtx.textAlign = 'center';
    bCtx.font = '600 23px Georgia, serif';
    bCtx.fillText('MARIAGE FRÈRES', lx, ly + 42);
    rCtx.fillStyle = '#262626';
    rCtx.textAlign = 'center';
    rCtx.font = '600 23px Georgia, serif';
    rCtx.fillText('MARIAGE FRÈRES', lx, ly + 42);
    mCtx.fillStyle = '#efefef';
    mCtx.textAlign = 'center';
    mCtx.font = '600 23px Georgia, serif';
    mCtx.fillText('MARIAGE FRÈRES', lx, ly + 42);

    ctx.strokeStyle = '#5a4320';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(lx - 118, ly + 88);
    ctx.lineTo(lx + 118, ly + 88);
    ctx.stroke();

    ctx.fillStyle = '#170f06';
    ctx.font = 'italic 42px Georgia, serif';
    ctx.fillText(col.shortTitle, lx, ly + 138);

    bCtx.fillStyle = '#f6f6f6';
    bCtx.font = 'italic 42px Georgia, serif';
    bCtx.fillText(col.shortTitle, lx, ly + 138);
    rCtx.fillStyle = '#2c2c2c';
    rCtx.font = 'italic 42px Georgia, serif';
    rCtx.fillText(col.shortTitle, lx, ly + 138);
    mCtx.fillStyle = '#dcdcdc';
    mCtx.font = 'italic 42px Georgia, serif';
    mCtx.fillText(col.shortTitle, lx, ly + 138);

    ctx.fillStyle = '#382712';
    ctx.font = '500 13.5px sans-serif';
    ctx.fillText(col.labelSubtitle, lx, ly + 170);

    ctx.strokeStyle = 'rgba(90, 67, 32, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lx - 86, ly + 190);
    ctx.lineTo(lx + 86, ly + 190);
    ctx.stroke();

    ctx.fillStyle = '#24180a';
    ctx.font = 'italic 14.5px Georgia, serif';
    ctx.fillText(`THÉ FRANÇAIS  •  ${col.weight.toUpperCase()}`, lx, ly + 218);
  };

  // Authentic foil-stamped BACK HERITAGE SEAL (drawn at BOTH x = 0 and x = w so the seam stitches invisibly!)
  const drawBackSeal = (bx: number, by: number) => {
    const bw = 310;
    const bh = 410;

    // Subtle dark satin panel framed by raised metallic gold hairlines
    ctx.save();
    ctx.fillStyle = 'rgba(18, 13, 10, 0.34)';
    ctx.fillRect(bx - bw / 2, by - bh / 2, bw, bh);
    ctx.restore();

    const drawGoldFrame = (inset: number, lw: number) => {
      [ctx, bCtx, rCtx, mCtx].forEach((tc, ci) => {
        tc.strokeStyle =
          ci === 0 ? col.theme.tinRimColor : ci === 1 ? '#f5f5f5' : ci === 2 ? '#242424' : '#f2f2f2';
        tc.lineWidth = lw;
        tc.strokeRect(bx - bw / 2 + inset, by - bh / 2 + inset, bw - inset * 2, bh - inset * 2);
      });
    };
    drawGoldFrame(10, 2.2);
    drawGoldFrame(18, 1.0);

    const drawGoldText = (text: string, y: number, font: string, fillAlpha = 1.0) => {
      ctx.save();
      ctx.globalAlpha = fillAlpha;
      ctx.fillStyle = col.theme.tinRimColor;
      ctx.textAlign = 'center';
      ctx.font = font;
      ctx.fillText(text, bx, y);
      ctx.restore();

      bCtx.fillStyle = '#eaeaea';
      bCtx.textAlign = 'center';
      bCtx.font = font;
      bCtx.fillText(text, bx, y);

      rCtx.fillStyle = '#282828';
      rCtx.textAlign = 'center';
      rCtx.font = font;
      rCtx.fillText(text, bx, y);

      mCtx.fillStyle = '#f0f0f0';
      mCtx.textAlign = 'center';
      mCtx.font = font;
      mCtx.fillText(text, bx, y);
    };

    // Decorative gold circular 1854 monogram
    [ctx, bCtx, rCtx, mCtx].forEach((tc, ci) => {
      tc.strokeStyle =
        ci === 0 ? col.theme.tinRimColor : ci === 1 ? '#f4f4f4' : ci === 2 ? '#252525' : '#efefef';
      tc.lineWidth = 1.6;
      tc.beginPath();
      tc.arc(bx, by - 118, 38, 0, Math.PI * 2);
      tc.stroke();
    });
    drawGoldText('1854', by - 111, 'italic 20px Georgia, serif');
    drawGoldText('MARIAGE FRÈRES', by - 46, '600 18px Georgia, serif');
    drawGoldText('MAISON DE THÉ • PARIS', by - 22, '500 10.5px sans-serif', 0.85);

    ctx.strokeStyle = col.theme.tinRimColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx - 74, by - 4);
    ctx.lineTo(bx + 74, by - 4);
    ctx.stroke();
    ctx.globalAlpha = 1.0;

    drawGoldText(col.shortTitle, by + 32, 'italic 27px Georgia, serif');
    drawGoldText(col.family.toUpperCase(), by + 62, '500 10px sans-serif', 0.82);

    drawGoldText('INFUSION', by + 102, '500 9.5px sans-serif', 0.72);
    drawGoldText(col.infusion, by + 124, 'italic 16px Georgia, serif');

    drawGoldText(col.origin, by + 152, 'italic 12px Georgia, serif', 0.8);
    drawGoldText('30 rue du Bourg-Tibourg • 75004 Paris', by + 180, '500 8.5px sans-serif', 0.72);
  };

  drawFrontLabel(w * 0.5, h * 0.49);
  // Draw back heritage seal at both horizontal edges so RepeatWrapping stitches it seamlessly at u = 0 / 1
  drawBackSeal(0, h * 0.49);
  drawBackSeal(w, h * 0.49);

  const map = new THREE.CanvasTexture(aC);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bC);
  const roughnessMap = new THREE.CanvasTexture(rC);
  const metalnessMap = new THREE.CanvasTexture(mC);
  [map, bumpMap, roughnessMap, metalnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.needsUpdate = true;
  });

  return {
    map,
    bumpMap,
    roughnessMap,
    metalnessMap,
    dispose: () => [map, bumpMap, roughnessMap, metalnessMap].forEach((t) => t.dispose()),
  };
}

interface CreatureRig {
  group: THREE.Group;
  wingPivotL: THREE.Group;
  wingPivotR: THREE.Group;
  wingMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  target: THREE.Vector3;
  wingPhase: number;
  wingAngle: number;
  flapSpeed: number;
  mode: 'flutter' | 'glide' | 'hover';
  modeTimer: number;
  noiseSeed: number;
  maxSpeed: number;
  yaw: number;
  pitch: number;
  bank: number;
  scale: number;
}

/** Creates a subtly curved single wing plane with hinge along x = 0 for organic butterfly wing-flex */
function createCurvedWingGeometry(width: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 6, 6);
  // Shift pivot so left edge sits right on thorax hinge (x = 0)
  geo.translate(width * 0.5, 0, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / width;
    const ny = y / (height * 0.5);
    // Gentle arch along wing span + slight camber for natural sunlit volume
    const arch = Math.sin(nx * Math.PI) * 0.042 - ny * ny * 0.015;
    pos.setZ(i, arch);
  }
  geo.computeVertexNormals();
  return geo;
}

interface BurstItem {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotSpeed: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
}

function wrapAnglePi(a: number): number {
  const twoPi = Math.PI * 2;
  return ((((a + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
}

export class TeaSalonScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private gradePass: ShaderPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private collections: TeaCollection[];
  private palettes: PaletteColors[];

  private currentColors: PaletteColors;
  private targetColors: PaletteColors;
  private currentIndex = 0;
  private pendingIndex = 0;
  private mode: SceneMode = 'intro';
  private targetMode: SceneMode = 'intro';

  private rafId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private mouse = new THREE.Vector2(0, 0);
  private smoothMouse = new THREE.Vector2(0, 0);

  private backdropMat!: THREE.ShaderMaterial;
  private texLoader = new THREE.TextureLoader();
  private landingTex: THREE.Texture | null = null;
  private stageTextures: (THREE.Texture | null)[] = [];
  private activeBgTex: THREE.Texture | null = null;
  private prevBgTex: THREE.Texture | null = null;
  private bgCrossfade = 1.0;

  private backdropMesh!: THREE.Mesh;
  private godRayMat!: THREE.ShaderMaterial;
  private steamMat!: THREE.ShaderMaterial;
  private introSteamMat!: THREE.ShaderMaterial;
  private causticsMat!: THREE.ShaderMaterial;
  private sdfHaloMat!: THREE.ShaderMaterial;
  private teaSurfaceMat!: THREE.ShaderMaterial;
  private flashMat!: THREE.MeshBasicMaterial;
  private lanternFlameMat!: THREE.MeshBasicMaterial;
  private lanternLight!: THREE.PointLight;

  private keyLight!: THREE.DirectionalLight;
  private ambientLight!: THREE.AmbientLight;
  private softboxLight!: THREE.DirectionalLight;
  private floorBounceLight!: THREE.PointLight;
  private planarReflMat!: THREE.MeshBasicMaterial;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private rayAngle = 0.62;
  private targetRayAngle = 0.62;
  private targetRayOpacity = 0.24;
  private targetSteamOpacity = 0.16;
  private targetBloom = 0.23;
  private targetBloomThreshold = 0.87;
  private targetLanternIntensity = 6.4;
  private targetGradeWarmth = 0.052;
  private targetGradeContrast = 1.05;
  private targetGradeSaturation = 1.1;
  private targetKeyPos = new THREE.Vector3(5.4, 6.8, 5.2);
  private targetKeyColor = new THREE.Color('#ffdfbc');
  private targetAmbientColor = new THREE.Color('#f8e6da');
  private targetAmbientIntensity = 0.64;
  private targetBounceColor = new THREE.Color('#d98a72');
  private targetBounceIntensity = 14.0;
  private hazeColor = new THREE.Color('#4c1824');
  private targetHazeColor = new THREE.Color('#4c1824');
  private hazeOpacity = 0.26;
  private targetHazeOpacity = 0.26;
  private targetReflOpacity = 0.18;
  private driftX = -0.06;
  private driftY = -0.14;
  private targetDriftX = -0.06;
  private targetDriftY = -0.14;
  private petalScaleMult = 1.08;
  private targetPetalScaleMult = 1.08;
  private targetPetalOpacity = 0.8;
  private targetDustOpacity = 0.8;
  private altCreatureColor = new THREE.Color('#f3d4a0');
  private targetAltCreatureColor = new THREE.Color('#f3d4a0');

  private pedestalGroup!: THREE.Group;
  private pedestalReflector!: Reflector;
  private pedestalRimMat!: THREE.MeshStandardMaterial;
  private contactDecal!: THREE.Mesh;
  private tableGroup!: THREE.Group;
  private propsGroup!: THREE.Group;
  private cupGroup!: THREE.Group;
  private lanternGroup!: THREE.Group;
  private cupSteamMat!: THREE.ShaderMaterial;
  private lanternEmberPoints!: THREE.Points;
  private lanternEmberMat!: THREE.PointsMaterial;
  private emberData: { pos: THREE.Vector3; vel: THREE.Vector3; life: number; maxLife: number }[] = [];

  private raycaster = new THREE.Raycaster();
  private cursorPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.55);
  private cursorWorld = new THREE.Vector3(99, 99, 0.55);
  private prevCursorWorld = new THREE.Vector3(99, 99, 0.55);
  private cursorVel = new THREE.Vector3();
  private cursorActive = 0;
  private cupHovered = false;
  private lanternHovered = false;
  private cupSteamBoost = 0;
  private lanternFlare = 0;

  private marblePBR: MarblePBRSet;
  private tablePBR: TablePBRSet;
  private flowTex: THREE.CanvasTexture;
  private brushedRoughness: THREE.CanvasTexture;

  private canisterGroup: THREE.Group;
  private bodyMat!: THREE.MeshPhysicalMaterial;
  private lidMat!: THREE.MeshPhysicalMaterial;
  private rimMat!: THREE.MeshStandardMaterial;
  private labelSets: (CanisterLabelPBR | null)[] = [];
  private sealImage: HTMLImageElement;

  private userSpin = 0;
  private angularVelocity = 0;
  private lastInteractionAt = -10;
  private autoResumeBlend = 1.0;

  private activePointerId: number | null = null;
  private isPointerDown = false;
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPointerX = 0;
  private lastPointerTime = 0;
  private totalDragDist = 0;
  private onStageTapCallback?: (x: number, y: number) => void;

  private transitionState: 'idle' | 'out' | 'in' = 'idle';
  private transitionTimer = 0;
  private transitionDir = 1;
  private heroPresence = 1.0;

  private enterBlend = 0;
  private enterFlash = 0;

  private petalsMesh!: THREE.InstancedMesh;
  private petalMat!: THREE.MeshBasicMaterial;
  private petalData: {
    pos: THREE.Vector3;
    speed: THREE.Vector3;
    wake: THREE.Vector3;
    rot: THREE.Euler;
    rotSpeed: THREE.Vector3;
    scale: number;
    phase: number;
  }[] = [];

  private burstMesh!: THREE.InstancedMesh;
  private burstMat!: THREE.MeshBasicMaterial;
  private burstPool: BurstItem[] = [];

  private creatures: CreatureRig[] = [];
  private butterflyTextures: THREE.CanvasTexture[] = [];
  private petalTex!: THREE.CanvasTexture;
  private dustPoints!: THREE.Points;
  private dustShaderMat!: THREE.ShaderMaterial;
  private bokehPoints!: THREE.Points;
  private bokehShaderMat!: THREE.ShaderMaterial;
  private rimLight!: THREE.PointLight;
  private dummy = new THREE.Object3D();

  private resizeObserver: ResizeObserver;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private disposed = false;

  constructor(
    container: HTMLElement,
    collections: TeaCollection[],
    onStageTap?: (x: number, y: number) => void
  ) {
    this.container = container;
    this.collections = collections;
    this.onStageTapCallback = onStageTap;
    this.palettes = collections.map((c) => toPalette(c.theme));
    this.currentColors = toPalette(collections[0].theme);
    this.targetColors = toPalette(collections[0].theme);
    this.labelSets = new Array(collections.length).fill(null);
    this.stageTextures = new Array(collections.length).fill(null);

    this.marblePBR = createMarblePBR();
    this.tablePBR = createAgedTablePBR();
    this.flowTex = createFlowMapTexture();
    this.brushedRoughness = createBrushedMetalTexture();

    this.sealImage = new Image();
    this.sealImage.crossOrigin = 'anonymous';
    this.sealImage.onload = () => {
      this.collections.forEach((col, i) => {
        this.labelSets[i]?.dispose();
        this.labelSets[i] = createCanisterLabelPBR(col, this.sealImage);
      });
      if (this.bodyMat && this.labelSets[this.currentIndex]) {
        const ls = this.labelSets[this.currentIndex]!;
        this.bodyMat.map = ls.map;
        this.bodyMat.bumpMap = ls.bumpMap;
        this.bodyMat.roughnessMap = ls.roughnessMap;
        this.bodyMat.metalnessMap = ls.metalnessMap;
        this.bodyMat.needsUpdate = true;
      }
    };
    this.sealImage.src = '/assets/MariageFreres_VisuelOpenGraph_logo.webp';

    this.scene = new THREE.Scene();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
    this.camera.position.set(0, 0.34, 9.4);
    this.camera.lookAt(0, 0.12, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    // Enable PCF soft shadows!
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Procedural PMREM studio softbox environment map for realistic brass & lacquer reflections
    this.buildStudioEnvironment();

    // Post-processing composer: RenderPass + Emissive UnrealBloom + Cinematic Color Grading + OutputPass
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.55, 0.88);
    this.composer.addPass(this.bloomPass);
    this.gradePass = new ShaderPass(CinematicGradeShader);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(new OutputPass());

    this.canisterGroup = new THREE.Group();
    this.canisterGroup.position.set(0, 0.25, 0);
    this.scene.add(this.canisterGroup);

    this.buildLights();
    this.buildBackdrop();
    this.buildGodRays();
    this.buildSteamVeils();
    this.buildAgedTableAndReflection();
    this.buildPedestalAndCaustics();
    this.buildSingleCanister();
    this.buildWorldDressingProps();
    this.buildFloatingPetals();
    this.buildBurstPool();
    this.buildFlyingCreatures();
    this.buildGoldDust();
    this.buildTransitionMist();

    this.syncInitialAtmosphere(collections[0]);
    this.loadBackdrops();

    // Preserve native vertical page scrolling while allowing horizontal 360° canister drag
    this.renderer.domElement.style.touchAction = 'pan-y';

    this.onPointerDownBound = (e: PointerEvent) => {
      if (this.targetMode !== 'salon' || this.activePointerId !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      this.activePointerId = e.pointerId;
      this.isPointerDown = true;
      this.isDragging = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.lastPointerX = e.clientX;
      this.lastPointerTime = performance.now();
      this.totalDragDist = 0;
      this.angularVelocity = 0;
      this.lastInteractionAt = this.elapsed;
    };

    this.onPointerMoveBound = (e: PointerEvent) => {
      // Gentle camera parallax + live 3D cursor projection for butterflies, petal wake & prop hover
      if (e.pointerType === 'mouse' || !this.isPointerDown) {
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = -(e.clientY / window.innerHeight) * 2 + 1;
        this.mouse.set(nx, ny);

        if (this.targetMode === 'salon') {
          this.raycaster.setFromCamera(this.mouse, this.camera);
          this.prevCursorWorld.copy(this.cursorWorld);
          if (this.raycaster.ray.intersectPlane(this.cursorPlane, this.cursorWorld)) {
            if (this.cursorActive > 0.05) {
              this.cursorVel.subVectors(this.cursorWorld, this.prevCursorWorld).clampLength(0, 1.4);
            }
            this.cursorActive = 1.0;
          }
          // Subtle hover detection on porcelain teacup & brass lantern
          if (!this.isDragging && this.cupGroup && this.lanternGroup) {
            this.cupHovered = this.raycaster.intersectObject(this.cupGroup, true).length > 0;
            this.lanternHovered = this.raycaster.intersectObject(this.lanternGroup, true).length > 0;
          }
        }
      }

      if (!this.isPointerDown || e.pointerId !== this.activePointerId) return;

      const absDx = Math.abs(e.clientX - this.dragStartX);
      const absDy = Math.abs(e.clientY - this.dragStartY);
      this.totalDragDist = Math.hypot(absDx, absDy);

      // Promote to horizontal 360° drag only after exceeding 6px horizontally and leading vertical movement
      if (!this.isDragging) {
        if (absDx >= 6 && absDx >= absDy) {
          this.isDragging = true;
          try {
            this.renderer.domElement.setPointerCapture(e.pointerId);
          } catch {
            // Pointer capture may fail in synthetic test events; safe to ignore
          }
          this.lastPointerX = e.clientX;
          this.lastPointerTime = performance.now();
        } else if (absDy > 10 && absDy > absDx) {
          // Yield to vertical page scroll
          this.resetPointerState();
          return;
        }
      }

      if (this.isDragging) {
        const now = performance.now();
        const dtSec = Math.max(0.008, (now - this.lastPointerTime) / 1000);
        const dx = e.clientX - this.lastPointerX;
        const dAngle = dx * 0.0095;

        this.userSpin += dAngle;
        const instVel = Math.max(-10.5, Math.min(10.5, dAngle / dtSec));
        this.angularVelocity = this.angularVelocity * 0.55 + instVel * 0.45;

        this.lastPointerX = e.clientX;
        this.lastPointerTime = now;
        this.lastInteractionAt = this.elapsed;
      }
    };

    this.onPointerUpBound = (e: PointerEvent) => {
      if (!this.isPointerDown || e.pointerId !== this.activePointerId) return;
      const wasTap = !this.isDragging && this.totalDragDist < 6;
      const tapX = e.clientX;
      const tapY = e.clientY;

      // Clear stale inertia if pointer paused before lifting
      if (performance.now() - this.lastPointerTime > 120) {
        this.angularVelocity = 0;
      }

      this.releasePointer(e.pointerId);

      if (wasTap && this.targetMode === 'salon') {
        const hitProp = this.handleInteractivePropTap(tapX, tapY);
        if (!hitProp) {
          this.triggerClickBurst(tapX, tapY);
        }
        this.onStageTapCallback?.(tapX, tapY);
      } else {
        this.lastInteractionAt = this.elapsed;
      }
    };

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound, { passive: true });
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.clock.start();
    this.animate();
  }

  private loadBackdrops(): void {
    this.texLoader.load('/assets/backdrops/Golden%20Conservatory%20at%20Dusk.png', (tex) => {
      if (this.disposed) return;
      tex.colorSpace = THREE.SRGBColorSpace;
      this.landingTex = tex;
      if (this.mode === 'intro') this.setActiveBackdropTexture(tex, true);
    });

    this.collections.forEach((col, i) => {
      this.texLoader.load(col.stageBackdrop, (tex) => {
        if (this.disposed) return;
        tex.colorSpace = THREE.SRGBColorSpace;
        this.stageTextures[i] = tex;
        if (this.mode === 'salon' && this.currentIndex === i) {
          this.setActiveBackdropTexture(tex, false);
        }
      });
    });
  }

  private setActiveBackdropTexture(tex: THREE.Texture | null, instant = false): void {
    if (!tex || tex === this.activeBgTex) return;
    if (instant || !this.activeBgTex) {
      this.prevBgTex = tex;
      this.activeBgTex = tex;
      this.backdropMat.uniforms.uPrevTex.value = tex;
      this.backdropMat.uniforms.uCurrTex.value = tex;
      this.backdropMat.uniforms.uHasTex.value = 1.0;
      this.bgCrossfade = 1.0;
      this.backdropMat.uniforms.uCrossfade.value = 1.0;
    } else {
      this.prevBgTex = this.activeBgTex;
      this.activeBgTex = tex;
      this.backdropMat.uniforms.uPrevTex.value = this.prevBgTex;
      this.backdropMat.uniforms.uCurrTex.value = this.activeBgTex;
      this.backdropMat.uniforms.uHasTex.value = 1.0;
      this.bgCrossfade = 0.0;
    }
  }

  private syncInitialAtmosphere(col: TeaCollection): void {
    const atm = col.atmosphere;
    this.rayAngle = this.targetRayAngle = atm.rayAngle;
    this.targetRayOpacity = atm.rayOpacity;
    this.targetSteamOpacity = atm.steamOpacity;
    this.targetBloom = atm.bloomStrength;
    this.targetBloomThreshold = atm.bloomThreshold;
    this.targetLanternIntensity = atm.lanternIntensity;
    this.targetGradeWarmth = atm.gradeWarmth;
    this.targetGradeContrast = atm.gradeContrast;
    this.targetGradeSaturation = atm.gradeSaturation;
    this.targetKeyPos.set(atm.keyLightPos[0], atm.keyLightPos[1], atm.keyLightPos[2]);
    this.targetKeyColor.set(atm.keyLightColor);
    this.targetAmbientColor.set(atm.ambientColor);
    this.targetAmbientIntensity = atm.ambientIntensity;
    this.targetBounceColor.set(atm.bounceColor);
    this.targetBounceIntensity = atm.bounceIntensity;
    this.hazeColor.set(atm.hazeColor);
    this.targetHazeColor.set(atm.hazeColor);
    this.hazeOpacity = this.targetHazeOpacity = atm.hazeOpacity;
    this.targetReflOpacity = atm.pedestalReflOpacity;
    this.driftX = this.targetDriftX = atm.driftX;
    this.driftY = this.targetDriftY = atm.driftY;
    this.petalScaleMult = this.targetPetalScaleMult = atm.petalScale;
    this.targetPetalOpacity = atm.petalOpacity;
    this.targetDustOpacity = atm.dustOpacity;
    this.altCreatureColor.set(atm.creatureAltColor);
    this.targetAltCreatureColor.set(atm.creatureAltColor);

    this.keyLight.position.copy(this.targetKeyPos);
    this.keyLight.color.copy(this.targetKeyColor);
    this.ambientLight.color.copy(this.targetAmbientColor);
    this.ambientLight.intensity = this.targetAmbientIntensity;
    this.floorBounceLight.color.copy(this.targetBounceColor);
    this.floorBounceLight.intensity = this.targetBounceIntensity;
    this.bloomPass.strength = this.targetBloom;
    this.bloomPass.threshold = this.targetBloomThreshold;
    this.gradePass.uniforms.uWarmth.value = this.targetGradeWarmth;
    this.gradePass.uniforms.uContrast.value = this.targetGradeContrast;
    this.gradePass.uniforms.uSaturation.value = this.targetGradeSaturation;
    this.backdropMat.uniforms.uHazeColor.value.copy(this.hazeColor);
    this.backdropMat.uniforms.uHazeOpacity.value = this.hazeOpacity;
    this.planarReflMat.opacity = this.targetReflOpacity;
    this.petalMat.opacity = this.targetPetalOpacity;
    this.dustShaderMat.uniforms.uOpacity.value = this.targetDustOpacity;
  }

  private buildLights(): void {
    this.ambientLight = new THREE.AmbientLight(0xf8e6da, 0.64);
    this.scene.add(this.ambientLight);

    // Key sunbeam light casting REAL soft PCF shadows onto the marble pedestal & walnut table
    this.keyLight = new THREE.DirectionalLight(0xffdfbc, 2.55);
    this.keyLight.position.set(5.4, 6.8, 5.2);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.radius = 4;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.025;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 22;
    this.keyLight.shadow.camera.left = -5.5;
    this.keyLight.shadow.camera.right = 5.5;
    this.keyLight.shadow.camera.top = 5.5;
    this.keyLight.shadow.camera.bottom = -4.5;
    this.scene.add(this.keyLight);

    this.softboxLight = new THREE.DirectionalLight(0xffffff, 1.15);
    this.softboxLight.position.set(-2.5, 2.2, 6.0);
    this.scene.add(this.softboxLight);

    this.rimLight = new THREE.PointLight(this.currentColors.glowColor.getHex(), 26, 26);
    this.rimLight.position.set(4.0, 3.2, -1.6);
    this.scene.add(this.rimLight);

    this.floorBounceLight = new THREE.PointLight(0xd98a72, 8.5, 16);
    this.floorBounceLight.position.set(0.3, -0.75, 4.1);
    this.scene.add(this.floorBounceLight);
  }

  /** BRIGHT sRGB cinema backdrop plane — 1×1 base dynamically scaled to true aspect-preserving cover fit */
  private buildBackdrop(): void {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.backdropMat = new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: {
        uTop: { value: this.currentColors.bgTop.clone() },
        uBottom: { value: this.currentColors.bgBottom.clone() },
        uGlow: { value: this.currentColors.glowColor.clone() },
        uHazeColor: { value: this.hazeColor.clone() },
        uHazeOpacity: { value: this.hazeOpacity },
        uPrevTex: { value: null },
        uCurrTex: { value: null },
        uHasTex: { value: 0.0 },
        uCrossfade: { value: 1.0 },
        uExposureBoost: { value: 1.12 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop;
        uniform vec3 uBottom;
        uniform vec3 uGlow;
        uniform vec3 uHazeColor;
        uniform float uHazeOpacity;
        uniform sampler2D uPrevTex;
        uniform sampler2D uCurrTex;
        uniform float uHasTex;
        uniform float uCrossfade;
        uniform float uExposureBoost;
        varying vec2 vUv;

        void main() {
          vec2 uv = vUv;
          if (uHasTex > 0.5) {
            vec3 cPrev = texture2D(uPrevTex, uv).rgb;
            vec3 cCurr = texture2D(uCurrTex, uv).rgb;
            float e = uCrossfade * uCrossfade * (3.0 - 2.0 * uCrossfade);
            vec3 col = mix(cPrev, cCurr, e) * uExposureBoost;

            // Gentle collection-tuned atmospheric depth haze framing room walls & lower horizon
            float edge = smoothstep(0.24, 0.92, length((uv - vec2(0.54, 0.48)) * vec2(1.12, 1.05)));
            float lowHaze = smoothstep(0.68, 0.12, uv.y) * 0.35;
            col = mix(col, uHazeColor, clamp((edge * 0.48 + lowHaze) * uHazeOpacity, 0.0, 0.42));

            // Gentle atmospheric Mie scattering glow near upper-right Parisian window
            float mie = exp(-pow(length((uv - vec2(0.88, 0.72)) * vec2(1.4, 1.0)), 2.0) * 3.8);
            col += uGlow * mie * 0.14;

            gl_FragColor = vec4(col, 1.0);
          } else {
            vec3 fallback = mix(uBottom, uTop, smoothstep(0.0, 1.0, uv.y));
            float d = length((uv - vec2(0.5, 0.54)) * vec2(1.35, 1.0));
            fallback += uGlow * exp(-d * d * 4.2) * 0.65;
            gl_FragColor = vec4(fallback, 1.0);
          }
        }
      `,
    });
    this.backdropMesh = new THREE.Mesh(geo, this.backdropMat);
    this.backdropMesh.position.set(0, -0.1, -10.8);
    this.backdropMesh.name = 'cinemaBackdrop';
    this.scene.add(this.backdropMesh);
  }

  /** Scales the 16:9 backdrop plane to guarantee edge-to-edge CSS cover fit on any aspect ratio (incl. ultrawide) */
  private updateBackdropCover(zDist: number, extraZoom = 1.0): void {
    const dist = Math.max(1.0, zDist - this.backdropMesh.position.z);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const frustumH = 2 * Math.tan(vFovRad * 0.5) * dist;
    const frustumW = frustumH * this.camera.aspect;

    // Include safe bleed margin covering full mouse parallax offset without ever revealing edges
    const bleed = 1.09 * extraZoom;
    const neededW = frustumW * bleed;
    const neededH = frustumH * bleed;
    const texAspect = 16 / 9;

    if (neededW / neededH > texAspect) {
      this.backdropMesh.scale.set(neededW, neededW / texAspect, 1);
    } else {
      this.backdropMesh.scale.set(neededH * texAspect, neededH, 1);
    }
  }

  /** Builds a lightweight studio softbox environment map via PMREMGenerator for crisp brass & lacquer reflections */
  private buildStudioEnvironment(): void {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#201612');

    const panelGeo = new THREE.PlaneGeometry(8, 8);
    // Warm golden Parisian window softbox (right)
    const pWarm = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffecd0').multiplyScalar(2.4), side: THREE.DoubleSide }));
    pWarm.position.set(6, 3, 2);
    pWarm.lookAt(0, 0, 0);
    envScene.add(pWarm);

    // Cool soft daylight fill strip (left)
    const pCool = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8eff8').multiplyScalar(1.35), side: THREE.DoubleSide }));
    pCool.position.set(-6, 1.5, 4);
    pCool.lookAt(0, 0, 0);
    envScene.add(pCool);

    // Overhead warm gold ceiling bounce
    const pTop = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#f7dfad').multiplyScalar(1.4), side: THREE.DoubleSide }));
    pTop.position.set(0, 7, 1);
    pTop.lookAt(0, 0, 0);
    envScene.add(pTop);

    this.envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();
  }

  /** Diagonal volumetric GLSL god-ray sunbeams with per-collection angle & opacity */
  private buildGodRays(): void {
    const geo = new THREE.PlaneGeometry(32, 18);
    this.godRayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: this.currentColors.glowColor.clone() },
        uTime: { value: 0 },
        uOpacity: { value: 0.2 },
        uAngle: { value: 0.62 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uOpacity;
        uniform float uAngle;
        varying vec2 vUv;

        void main() {
          vec2 p = vUv - vec2(0.84, 0.98);
          float angle = uAngle;
          mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
          vec2 r = rot * p;

          float b1 = exp(-pow((r.x + 0.08) * 6.5, 2.0));
          float b2 = exp(-pow((r.x - 0.16) * 8.0, 2.0)) * 0.72;
          float b3 = exp(-pow((r.x + 0.34) * 5.2, 2.0)) * 0.45;
          float shimmer = 0.86 + 0.14 * sin(uTime * 0.55 + r.y * 5.0);
          float fadeDist = smoothstep(-1.35, -0.05, r.y) * smoothstep(0.18, -0.08, r.y);
          float intensity = (b1 + b2 + b3) * fadeDist * shimmer * uOpacity;
          gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.94, 0.82), 0.5), intensity);
        }
      `,
    });
    const rays = new THREE.Mesh(geo, this.godRayMat);
    rays.position.set(1.2, 1.1, 1.2);
    this.scene.add(rays);
  }

  /** FLOW-MAP advected silky rising tea steam wisps */
  private buildSteamVeils(): void {
    const createSteamMat = (opacity: number) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: this.currentColors.steamColor.clone() },
          uFlowMap: { value: this.flowTex },
          uTime: { value: 0 },
          uOpacity: { value: opacity },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform sampler2D uFlowMap;
          uniform float uTime;
          uniform float uOpacity;
          varying vec2 vUv;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }
          float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
              mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
              f.y
            );
          }

          void main() {
            vec2 uv = vUv;
            vec2 flow = texture2D(uFlowMap, vec2(uv.x, uv.y - uTime * 0.14)).rg * 2.0 - 1.0;
            vec2 fUv = uv * 2.4 + flow * 0.18 - vec2(0.0, uTime * 0.34);
            float wisp = noise(fUv) * 0.65 + noise(fUv * 2.2) * 0.35;
            float maskX = smoothstep(0.08, 0.5, uv.x) * smoothstep(0.92, 0.5, uv.x);
            float maskY = smoothstep(0.02, 0.24, uv.y) * smoothstep(1.0, 0.26, uv.y);
            float alpha = smoothstep(0.42, 0.88, wisp) * maskX * maskY * uOpacity;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      });

    this.steamMat = createSteamMat(0.14);
    const salonSteam = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 8.2), this.steamMat);
    salonSteam.position.set(0, 0.9, -1.8);
    this.scene.add(salonSteam);

    this.introSteamMat = createSteamMat(0.32);
    const cupSteam = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.5), this.introSteamMat);
    cupSteam.position.set(2.42, -0.35, 0.8);
    this.scene.add(cupSteam);
  }

  /** Foreground aged walnut salon table (tile color variation, peeling patina, soft shadows, planar Fresnel sheen) */
  private buildAgedTableAndReflection(): void {
    this.tableGroup = new THREE.Group();
    this.tableGroup.position.set(0, -1.88, 0);

    const tableGeo = new THREE.BoxGeometry(44, 0.22, 6.2);
    const tableMat = new THREE.MeshPhysicalMaterial({
      map: this.tablePBR.map,
      bumpMap: this.tablePBR.bumpMap,
      bumpScale: 0.04,
      roughnessMap: this.tablePBR.roughnessMap,
      roughness: 0.32,
      metalness: 0.08,
      clearcoat: 0.72,
      clearcoatRoughness: 0.24,
    });
    const tableMesh = new THREE.Mesh(tableGeo, tableMat);
    tableMesh.receiveShadow = true;
    this.tableGroup.add(tableMesh);

    // Subtle simulated planar reflection tint pool directly underneath the pedestal
    const reflGeo = new THREE.PlaneGeometry(7.2, 4.4);
    reflGeo.rotateX(-Math.PI / 2);
    this.planarReflMat = new THREE.MeshBasicMaterial({
      map: createSoftGlowTexture(),
      color: this.currentColors.glowColor.clone(),
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const refl = new THREE.Mesh(reflGeo, this.planarReflMat);
    refl.position.y = 0.115;
    refl.name = 'planarReflPool';
    this.tableGroup.add(refl);

    this.scene.add(this.tableGroup);
  }

  /** Veined Nero Marquina marble pedestal (displacement + AO + roughness) + GLSL Caustics + SDF 1854 Ring + Contact Decal */
  private buildPedestalAndCaustics(): void {
    this.pedestalGroup = new THREE.Group();
    this.pedestalGroup.position.set(0, -1.5, 0);

    const marbleGeo = new THREE.CylinderGeometry(1.78, 1.82, 0.54, 96, 16);
    marbleGeo.setAttribute('uv2', marbleGeo.attributes.uv);
    const marbleMat = new THREE.MeshPhysicalMaterial({
      map: this.marblePBR.map,
      displacementMap: this.marblePBR.displacementMap,
      displacementScale: 0.015,
      roughnessMap: this.marblePBR.roughnessMap,
      aoMap: this.marblePBR.aoMap,
      aoMapIntensity: 0.75,
      roughness: 0.16,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });

    const marbleBlock = new THREE.Mesh(marbleGeo, marbleMat);
    marbleBlock.position.y = 0.02;
    marbleBlock.castShadow = true;
    marbleBlock.receiveShadow = true;
    this.pedestalGroup.add(marbleBlock);

    this.pedestalRimMat = new THREE.MeshStandardMaterial({
      color: this.currentColors.tinRimColor.clone(),
      roughness: 0.26,
      roughnessMap: this.brushedRoughness,
      metalness: 0.96,
    });
    const brassBase = new THREE.Mesh(new THREE.CylinderGeometry(2.04, 2.12, 0.16, 72), this.pedestalRimMat);
    brassBase.position.y = -0.26;
    brassBase.receiveShadow = true;
    this.pedestalGroup.add(brassBase);

    const brassLip = new THREE.Mesh(new THREE.TorusGeometry(2.04, 0.024, 16, 96), this.pedestalRimMat);
    brassLip.rotation.x = Math.PI / 2;
    brassLip.position.y = -0.18;
    this.pedestalGroup.add(brassLip);

    const topLip = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.016, 12, 96), this.pedestalRimMat);
    topLip.rotation.x = Math.PI / 2;
    topLip.position.y = 0.285;
    this.pedestalGroup.add(topLip);

    // Real-time planar mirror REFLECTOR inside the Nero Marquina top lip (reflects rotating tin, rims, butterflies!)
    const reflGeo = new THREE.CircleGeometry(1.75, 64);
    this.pedestalReflector = new Reflector(reflGeo, {
      clipBias: 0.004,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x8d7d6c,
    });
    this.pedestalReflector.rotation.x = -Math.PI / 2;
    this.pedestalReflector.position.y = 0.291;
    this.pedestalGroup.add(this.pedestalReflector);

    // Translucent dark-veined Nero Marquina glass overlay blending the mirror into authentic dark polished marble!
    const marbleOverlayMat = new THREE.MeshPhysicalMaterial({
      map: this.marblePBR.map,
      roughnessMap: this.marblePBR.roughnessMap,
      roughness: 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const marbleTopVeil = new THREE.Mesh(new THREE.CircleGeometry(1.755, 64), marbleOverlayMat);
    marbleTopVeil.rotation.x = -Math.PI / 2;
    marbleTopVeil.position.y = 0.293;
    this.pedestalGroup.add(marbleTopVeil);

    // Animated optical GLSL CAUSTICS shimmering across the polished marble pedestal top!
    this.causticsMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: this.currentColors.goldDust.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        varying vec2 vUv;

        float causticPattern(vec2 p, float t) {
          float a = sin(p.x * 7.0 + t * 0.9 + cos(p.y * 6.0 - t * 0.7));
          float b = cos(p.y * 8.0 - t * 0.8 + sin(p.x * 5.0 + t * 0.6));
          return pow(max(0.0, (a * b) * 0.5 + 0.5), 4.0);
        }

        void main() {
          vec2 c = vUv - 0.5;
          float r = length(c) * 2.0;
          float mask = smoothstep(1.0, 0.3, r);
          float pat = causticPattern(c * 2.8, uTime) + causticPattern(c * 4.1 + 1.3, -uTime * 0.8) * 0.6;
          gl_FragColor = vec4(uColor, pat * mask * 0.18);
        }
      `,
    });
    const causticsDisc = new THREE.Mesh(new THREE.CircleGeometry(1.75, 64), this.causticsMat);
    causticsDisc.rotation.x = -Math.PI / 2;
    causticsDisc.position.y = 0.295;
    this.pedestalGroup.add(causticsDisc);

    // Pure mathematical SIGNED DISTANCE FIELD (SDF) celestial filigree gold ring
    this.sdfHaloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#f2d084') },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float d = length(p);
          float a = atan(p.y, p.x);
          // SDF ring + subtle rotating star ticks
          float ring = abs(d - 0.86) - 0.006;
          float outer = abs(d - 0.94) - 0.003;
          float ticks = smoothstep(0.92, 0.99, cos(a * 24.0 + uTime * 0.15)) * smoothstep(0.03, 0.0, abs(d - 0.9));
          float glow = smoothstep(0.035, 0.0, ring) + smoothstep(0.02, 0.0, outer) * 0.5 + ticks * 0.4;
          gl_FragColor = vec4(uColor, glow * 0.36);
        }
      `,
    });
    const sdfHalo = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 3.85), this.sdfHaloMat);
    sdfHalo.rotation.x = -Math.PI / 2;
    sdfHalo.position.y = 0.298;
    this.pedestalGroup.add(sdfHalo);

    // DECAL PROJECTION: soft contact AO shadow projected onto marble directly underneath the floating canister
    const decalGeo = new THREE.PlaneGeometry(2.55, 2.55);
    decalGeo.rotateX(-Math.PI / 2);
    const decalMat = new THREE.MeshBasicMaterial({
      map: createContactDecalTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.contactDecal = new THREE.Mesh(decalGeo, decalMat);
    this.contactDecal.position.y = 0.3;
    this.pedestalGroup.add(this.contactDecal);

    this.scene.add(this.pedestalGroup);
  }

  private buildSingleCanister(): void {
    const ls = createCanisterLabelPBR(this.collections[0], this.sealImage);
    this.labelSets[0] = ls;

    const bodyGeo = new THREE.CylinderGeometry(1.06, 1.06, 2.58, 72, 1, true);
    bodyGeo.rotateY(Math.PI);
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      map: ls.map,
      bumpMap: ls.bumpMap,
      bumpScale: 0.022,
      roughnessMap: ls.roughnessMap,
      metalnessMap: ls.metalnessMap,
      roughness: 1.0,
      metalness: 1.0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.09,
      envMapIntensity: 1.32,
    });
    const body = new THREE.Mesh(bodyGeo, this.bodyMat);
    body.castShadow = true;
    this.canisterGroup.add(body);

    this.rimMat = new THREE.MeshStandardMaterial({
      color: this.currentColors.tinRimColor.clone(),
      roughness: 0.2,
      roughnessMap: this.brushedRoughness,
      metalness: 0.98,
      envMapIntensity: 1.45,
    });

    const bottomCap = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.14, 72), this.rimMat);
    bottomCap.position.y = -1.32;
    bottomCap.castShadow = true;
    this.canisterGroup.add(bottomCap);

    const lidCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.115, 1.115, 0.11, 72), this.rimMat);
    lidCollar.position.y = 1.02;
    this.canisterGroup.add(lidCollar);

    this.lidMat = new THREE.MeshPhysicalMaterial({
      color: this.currentColors.tinColor.clone(),
      roughness: 0.18,
      metalness: 0.34,
      clearcoat: 1.0,
      clearcoatRoughness: 0.09,
    });
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(1.095, 1.105, 0.44, 72), this.lidMat);
    lid.position.y = 1.29;
    lid.castShadow = true;
    this.canisterGroup.add(lid);

    const topRing = new THREE.Mesh(new THREE.TorusGeometry(1.045, 0.036, 16, 80), this.rimMat);
    topRing.rotation.x = Math.PI / 2;
    topRing.position.y = 1.5;
    this.canisterGroup.add(topRing);

    const topDome = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.04, 0.14, 72), this.rimMat);
    topDome.position.y = 1.55;
    this.canisterGroup.add(topDome);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), this.rimMat);
    finial.scale.set(1.25, 0.55, 1.25);
    finial.position.y = 1.64;
    this.canisterGroup.add(finial);
  }

  /** WORLD DRESSING: Procedural lathe porcelain teacup with flow-map tea liquid + glowing brass candle lantern */
  private buildWorldDressingProps(): void {
    this.propsGroup = new THREE.Group();

    // 1. Lathe-sculpted antique porcelain teacup on left side of marble pedestal
    const cupPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.24, 0.06),
      new THREE.Vector2(0.32, 0.24),
      new THREE.Vector2(0.34, 0.34),
      new THREE.Vector2(0.31, 0.34),
      new THREE.Vector2(0.28, 0.12),
      new THREE.Vector2(0.0, 0.08),
    ];
    const cupGeo = new THREE.LatheGeometry(cupPts, 36);
    const porcelainMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7f1e6,
      roughness: 0.16,
      metalness: 0.04,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    });
    const cupGroup = new THREE.Group();
    this.cupGroup = cupGroup;
    const cupMesh = new THREE.Mesh(cupGeo, porcelainMat);
    cupMesh.castShadow = true;
    cupMesh.receiveShadow = true;
    cupGroup.add(cupMesh);

    const cupGoldRim = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.012, 10, 48), this.rimMat);
    cupGoldRim.rotation.x = Math.PI / 2;
    cupGoldRim.position.y = 0.34;
    cupGroup.add(cupGoldRim);

    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.32, 0.045, 40), porcelainMat);
    saucer.position.y = 0.0;
    saucer.receiveShadow = true;
    cupGroup.add(saucer);

    // Animated FLOW-MAP glowing amber tea surface inside the teacup (ripples swell on hover/tap!)
    this.teaSurfaceMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFlow: { value: this.flowTex },
        uColor: { value: new THREE.Color('#c8762a') },
        uRippleBoost: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform sampler2D uFlow;
        uniform vec3 uColor;
        uniform float uRippleBoost;
        varying vec2 vUv;
        void main() {
          vec2 flow = texture2D(uFlow, vUv + vec2(uTime * 0.05)).rg * 2.0 - 1.0;
          float freq = mix(28.0, 46.0, uRippleBoost);
          float speed = mix(2.0, 6.5, uRippleBoost);
          float ripple = sin(length(vUv - 0.5 + flow * (0.06 + uRippleBoost * 0.05)) * freq - uTime * speed) * 0.5 + 0.5;
          vec3 col = mix(uColor * 0.72, uColor * (1.4 + uRippleBoost * 0.38), ripple * (0.45 + uRippleBoost * 0.35));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const teaDisc = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), this.teaSurfaceMat);
    teaDisc.rotation.x = -Math.PI / 2;
    teaDisc.position.y = 0.285;
    cupGroup.add(teaDisc);

    // Dedicated curling tea steam wisp rising directly out of the teacup (swells on hover/tap!)
    this.cupSteamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color('#fff2de') },
        uFlowMap: { value: this.flowTex },
        uTime: { value: 0 },
        uOpacity: { value: 0.22 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform sampler2D uFlowMap;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec2 uv = vUv;
          vec2 flow = texture2D(uFlowMap, vec2(uv.x, uv.y - uTime * 0.24)).rg * 2.0 - 1.0;
          float curl = noise(uv * vec2(3.2, 4.2) + flow * 0.28 - vec2(0.0, uTime * 0.65));
          float mx = smoothstep(0.1, 0.5, uv.x) * smoothstep(0.9, 0.5, uv.x);
          float my = smoothstep(0.0, 0.16, uv.y) * smoothstep(1.0, 0.35, uv.y);
          gl_FragColor = vec4(uColor, smoothstep(0.32, 0.85, curl) * mx * my * uOpacity);
        }
      `,
    });
    const cupSteamPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.65), this.cupSteamMat);
    cupSteamPlane.position.set(0, 1.12, 0.04);
    cupGroup.add(cupSteamPlane);

    cupGroup.position.set(-2.38, -1.68, 0.65);
    this.propsGroup.add(cupGroup);

    // 2. Sculpted antique brass salon candle lantern on right side (EMISSIVE FLAME + INTERACTIVE EMBERS!)
    const lanternGroup = new THREE.Group();
    this.lanternGroup = lanternGroup;
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 12), this.rimMat);
    lanternGroup.add(lBase);
    const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 8), this.rimMat);
    lCap.position.y = 0.72;
    lanternGroup.add(lCap);

    // Lantern vertical frame posts
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 6), this.rimMat);
      post.position.set(Math.cos(a) * 0.19, 0.34, Math.sin(a) * 0.19);
      lanternGroup.add(post);
    }

    // Emissive flickering candle flame (triggers soft Bloom!)
    this.lanternFlameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffda80').multiplyScalar(1.8) });
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), this.lanternFlameMat);
    flame.scale.set(0.85, 1.5, 0.85);
    flame.position.y = 0.24;
    lanternGroup.add(flame);

    this.lanternLight = new THREE.PointLight(0xffb85a, 6.5, 6.5);
    this.lanternLight.position.set(0, 0.32, 0);
    lanternGroup.add(this.lanternLight);

    // Rising golden candle embers emitted on lantern hover / click
    const emberCount = 22;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      this.emberData.push({
        pos: new THREE.Vector3(0, -10, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1.4,
      });
      emberPos[i * 3 + 1] = -10;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    this.lanternEmberMat = new THREE.PointsMaterial({
      color: 0xffdf8c,
      size: 0.14,
      map: createSoftGlowTexture(),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.lanternEmberPoints = new THREE.Points(emberGeo, this.lanternEmberMat);
    lanternGroup.add(this.lanternEmberPoints);

    lanternGroup.position.set(2.58, -1.68, 0.55);
    this.propsGroup.add(lanternGroup);

    this.scene.add(this.propsGroup);
  }

  private buildFloatingPetals(): void {
    const count = 22;
    this.petalTex = createRealisticPetalTexture();
    const geo = new THREE.PlaneGeometry(0.24, 0.32, 6, 8);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const v = Math.max(0, Math.min(1, (y + 0.16) / 0.32));
      const cup = Math.sin(v * Math.PI) * 0.042 + x * x * 1.1;
      pos.setZ(i, cup);
    }
    geo.computeVertexNormals();

    this.petalMat = new THREE.MeshBasicMaterial({
      map: this.petalTex,
      color: this.currentColors.petalAccent.clone(),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.petalsMesh = new THREE.InstancedMesh(geo, this.petalMat, count);
    const rand = seededRandom(888);

    for (let i = 0; i < count; i++) {
      this.petalData.push({
        pos: new THREE.Vector3((rand() - 0.5) * 12, (rand() - 0.5) * 6.5, (rand() - 0.5) * 4.0),
        speed: new THREE.Vector3((rand() - 0.5) * 0.12 - 0.04, -0.11 - rand() * 0.15, 0),
        wake: new THREE.Vector3(),
        rot: new THREE.Euler(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI),
        rotSpeed: new THREE.Vector3((rand() - 0.5) * 0.75, (rand() - 0.5) * 0.65, (rand() - 0.5) * 0.65),
        scale: 0.45 + rand() * 0.72,
        phase: rand() * Math.PI * 2,
      });
    }
    this.scene.add(this.petalsMesh);
  }

  private buildBurstPool(): void {
    const count = 42;
    const geo = new THREE.PlaneGeometry(0.22, 0.3, 5, 6);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const v = Math.max(0, Math.min(1, (y + 0.15) / 0.3));
      pos.setZ(i, Math.sin(v * Math.PI) * 0.038);
    }
    geo.computeVertexNormals();

    this.burstMat = new THREE.MeshBasicMaterial({
      map: this.petalTex,
      color: this.currentColors.petalAccent.clone(),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.burstMesh = new THREE.InstancedMesh(geo, this.burstMat, count);
    for (let i = 0; i < count; i++) {
      this.burstPool.push({
        pos: new THREE.Vector3(0, -30, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotSpeed: new THREE.Vector3(),
        scale: 0,
        life: 0,
        maxLife: 1.5,
      });
    }
    this.scene.add(this.burstMesh);
  }

  /** Multi-species realistic painted butterflies with true spine wing-hinges & screen-wide wandering physics */
  private buildFlyingCreatures(): void {
    const speciesList: ButterflySpecies[] = ['monarch', 'morpho', 'rose', 'emerald', 'gilded'];
    const texMap = new Map<ButterflySpecies, THREE.CanvasTexture>();
    speciesList.forEach((sp) => {
      const t = createButterflyWingTexture(sp);
      texMap.set(sp, t);
      this.butterflyTextures.push(t);
    });

    const wingGeo = createCurvedWingGeometry(0.46, 0.56);
    const thoraxGeo = new THREE.CapsuleGeometry(0.022, 0.09, 6, 8);
    const abdomenGeo = new THREE.CapsuleGeometry(0.016, 0.14, 6, 8);
    const headGeo = new THREE.SphereGeometry(0.026, 10, 8);
    const antennaCurveL = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.008, 0.008, 0.09),
      new THREE.Vector3(0.036, 0.045, 0.145),
      new THREE.Vector3(0.058, 0.056, 0.185)
    );
    const antennaCurveR = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.008, 0.008, 0.09),
      new THREE.Vector3(-0.036, 0.045, 0.145),
      new THREE.Vector3(-0.058, 0.056, 0.185)
    );
    const antGeoL = new THREE.TubeGeometry(antennaCurveL, 6, 0.0038, 4, false);
    const antGeoR = new THREE.TubeGeometry(antennaCurveR, 6, 0.0038, 4, false);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x241810,
      roughness: 0.72,
      metalness: 0.18,
    });

    // 9 diverse butterflies spread across the ENTIRE salon (far left, upper, mid, far right, near & deep)
    const configs: {
      species: ButterflySpecies;
      startPos: [number, number, number];
      target: [number, number, number];
      mode: 'flutter' | 'glide' | 'hover';
      flapSpeed: number;
      maxSpeed: number;
      scale: number;
      seed: number;
    }[] = [
      { species: 'morpho', startPos: [-4.6, 1.05, 0.85], target: [-2.8, 1.45, 0.4], mode: 'flutter', flapSpeed: 9.8, maxSpeed: 1.35, scale: 0.96, seed: 1.3 },
      { species: 'monarch', startPos: [4.25, 1.25, 0.7], target: [2.9, 0.55, 1.2], mode: 'glide', flapSpeed: 9.2, maxSpeed: 1.42, scale: 0.94, seed: 2.7 },
      { species: 'rose', startPos: [-3.35, 1.92, -0.35], target: [-4.8, 1.35, 0.5], mode: 'hover', flapSpeed: 11.2, maxSpeed: 1.15, scale: 0.88, seed: 4.1 },
      { species: 'emerald', startPos: [3.4, -0.45, 0.95], target: [4.9, 0.4, 0.3], mode: 'flutter', flapSpeed: 8.8, maxSpeed: 1.2, scale: 0.92, seed: 5.5 },
      { species: 'gilded', startPos: [-2.75, -0.32, 1.15], target: [-4.2, 0.55, 0.2], mode: 'flutter', flapSpeed: 10.4, maxSpeed: 1.28, scale: 0.8, seed: 6.9 },
      { species: 'monarch', startPos: [2.35, 1.85, -0.65], target: [4.6, 1.5, -0.1], mode: 'flutter', flapSpeed: 9.5, maxSpeed: 1.38, scale: 0.82, seed: 8.2 },
      { species: 'morpho', startPos: [5.15, 0.35, 0.1], target: [3.2, 1.15, 0.9], mode: 'hover', flapSpeed: 9.0, maxSpeed: 1.3, scale: 0.78, seed: 9.6 },
      { species: 'rose', startPos: [-5.1, 0.1, 0.45], target: [-3.1, -0.15, 1.1], mode: 'glide', flapSpeed: 10.6, maxSpeed: 1.18, scale: 0.76, seed: 11.1 },
      { species: 'gilded', startPos: [1.85, 0.88, -1.35], target: [-2.2, 1.6, -0.8], mode: 'flutter', flapSpeed: 11.0, maxSpeed: 1.24, scale: 0.72, seed: 12.4 },
    ];

    configs.forEach((cfg) => {
      const group = new THREE.Group();
      const wingMat = new THREE.MeshBasicMaterial({
        map: texMap.get(cfg.species)!,
        transparent: true,
        alphaTest: 0.04,
        opacity: 0.96,
        side: THREE.DoubleSide,
      });

      const thorax = new THREE.Mesh(thoraxGeo, bodyMat);
      thorax.rotation.x = Math.PI / 2;
      thorax.position.set(0, 0, 0.02);
      group.add(thorax);

      const abdomen = new THREE.Mesh(abdomenGeo, bodyMat);
      abdomen.rotation.x = Math.PI / 2 + 0.08;
      abdomen.position.set(0, -0.012, -0.095);
      group.add(abdomen);

      const head = new THREE.Mesh(headGeo, bodyMat);
      head.position.set(0, 0.008, 0.085);
      group.add(head);

      group.add(new THREE.Mesh(antGeoL, bodyMat));
      group.add(new THREE.Mesh(antGeoR, bodyMat));

      // Proper anatomical wing-pivot groups so rotation.z flaps wings UP/DOWN around forward spine (+Z)!
      const wingPivotL = new THREE.Group();
      wingPivotL.position.set(0.015, 0.014, 0.02);
      const wingMeshL = new THREE.Mesh(wingGeo, wingMat);
      wingMeshL.rotation.x = -Math.PI / 2;
      wingPivotL.add(wingMeshL);
      group.add(wingPivotL);

      const wingPivotR = new THREE.Group();
      wingPivotR.position.set(-0.015, 0.014, 0.02);
      const wingMeshR = new THREE.Mesh(wingGeo, wingMat);
      wingMeshR.rotation.x = -Math.PI / 2;
      wingMeshR.scale.x = -1;
      wingPivotR.add(wingMeshR);
      group.add(wingPivotR);

      const start = new THREE.Vector3(cfg.startPos[0], cfg.startPos[1], cfg.startPos[2]);
      const target = new THREE.Vector3(cfg.target[0], cfg.target[1], cfg.target[2]);
      const dir = target.clone().sub(start).normalize();
      const vel = dir.multiplyScalar(cfg.maxSpeed * 0.65);
      const yaw = Math.atan2(vel.x, vel.z);

      group.position.copy(start);
      group.scale.setScalar(cfg.scale);
      group.rotation.order = 'YXZ';
      this.scene.add(group);

      this.creatures.push({
        group,
        wingPivotL,
        wingPivotR,
        wingMat,
        pos: start,
        vel,
        target,
        wingPhase: cfg.seed * 1.9,
        wingAngle: 0.4,
        flapSpeed: cfg.flapSpeed,
        mode: cfg.mode,
        modeTimer: 1.2 + (cfg.seed % 2.4),
        noiseSeed: cfg.seed,
        maxSpeed: cfg.maxSpeed,
        yaw,
        pitch: 0,
        bank: 0,
        scale: cfg.scale,
      });
    });
  }

  /** Picks a new organic destination spread across the full visible room width, keeping away from the jar center */
  private pickButterflyTarget(cr: CreatureRig): void {
    const aspect = Math.max(1.2, Math.min(2.4, this.camera.aspect || 1.778));
    const halfW = 2.6 * aspect; // ~4.6 on 16:9, ~5.6 on 2.16:1 laptop, ~6.1 on 21:9 ultrawide
    const bias = Math.random();
    let tx: number;
    let ty: number;
    let tz: number;

    if (bias < 0.36) {
      // Left side: near camellia blossoms, porcelain teacup, or upper-left arch
      tx = -halfW * (0.42 + Math.random() * 0.56);
      ty = -0.65 + Math.random() * 2.75;
      tz = -1.2 + Math.random() * 2.7;
    } else if (bias < 0.72) {
      // Right side: near sunlit arched window, lantern, or upper-right rays
      tx = halfW * (0.42 + Math.random() * 0.56);
      ty = -0.65 + Math.random() * 2.75;
      tz = -1.2 + Math.random() * 2.7;
    } else {
      // High or back sweep gracefully crossing the room without blocking the label
      tx = (Math.random() - 0.5) * halfW * 1.85;
      ty = Math.random() < 0.65 ? 1.45 + Math.random() * 0.8 : -0.95 + Math.random() * 0.6;
      tz = -1.8 + Math.random() * 1.25;
    }

    // Clamp cleanly away from the center canister front label
    if (Math.abs(tx) < 1.7 && ty > -0.7 && ty < 1.5 && tz > -0.4) {
      tx = (tx < 0 ? -1 : 1) * (1.95 + Math.random() * 1.4);
    }
    cr.target.set(tx, ty, tz);
  }

  /** Twinkling multi-size gold shimmer dust + soft sunlit out-of-focus bokeh orbs */
  private buildGoldDust(): void {
    // Layer 1: Crisp twinkling golden star motes rising gently through the salon
    const count = 175;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const rand = seededRandom(2026);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 14.5;
      positions[i * 3 + 1] = (rand() - 0.5) * 7.8;
      positions[i * 3 + 2] = (rand() - 0.5) * 6.5;
      sizes[i] = 4.5 + Math.pow(rand(), 2.4) * 16;
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.7 + rand() * 1.9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    this.dustShaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: this.currentColors.goldDust.clone() },
        uGlowColor: { value: this.currentColors.glowColor.clone() },
        uOpacity: { value: 0.85 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aPhase;
        attribute float aSpeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vTwinkle;
        varying float vTint;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float pulse = 0.42 + 0.58 * sin(uTime * aSpeed + aPhase);
          vTwinkle = pulse * pulse;
          vTint = fract(aPhase * 0.73);
          gl_PointSize = aSize * (0.78 + 0.35 * vTwinkle) * uPixelRatio * (8.5 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform vec3 uGlowColor;
        uniform float uOpacity;
        varying float vTwinkle;
        varying float vTint;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          // Crisp glowing star core + soft halo
          float core = exp(-d * d * 42.0);
          float halo = smoothstep(0.5, 0.08, d) * 0.42;
          // Subtle four-point sparkle cross on brightest motes
          float crossStar = exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 6.5) + exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 6.5);
          float alpha = (core + halo + crossStar * 0.22) * vTwinkle * uOpacity;
          vec3 col = mix(uColor, mix(uGlowColor, vec3(1.0, 0.98, 0.9), 0.65), vTint);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.dustPoints = new THREE.Points(geo, this.dustShaderMat);
    this.scene.add(this.dustPoints);

    // Layer 2: Dreamy large out-of-focus sunlit bokeh orbs drifting diagonally in window rays
    const bCount = 26;
    const bPos = new Float32Array(bCount * 3);
    const bSize = new Float32Array(bCount);
    const bPhase = new Float32Array(bCount);
    for (let i = 0; i < bCount; i++) {
      bPos[i * 3] = (rand() - 0.35) * 14;
      bPos[i * 3 + 1] = (rand() - 0.5) * 6.8;
      bPos[i * 3 + 2] = -2.2 + rand() * 3.8;
      bSize[i] = 54 + rand() * 88;
      bPhase[i] = rand() * Math.PI * 2;
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    bGeo.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1));
    bGeo.setAttribute('aPhase', new THREE.BufferAttribute(bPhase, 1));

    this.bokehShaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: this.currentColors.glowColor.clone() },
        uGold: { value: this.currentColors.goldDust.clone() },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vFade;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.28 + aPhase) * 0.35;
          p.y += cos(uTime * 0.22 + aPhase * 1.3) * 0.26;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vFade = 0.55 + 0.45 * sin(uTime * 0.48 + aPhase);
          gl_PointSize = aSize * uPixelRatio * (8.5 / max(2.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform vec3 uGold;
        varying float vFade;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          // Authentic optical bokeh disc with soft bright rim
          float disc = smoothstep(1.0, 0.72, d) * 0.55;
          float rim = smoothstep(0.98, 0.78, d) * smoothstep(0.45, 0.8, d) * 0.35;
          vec3 col = mix(uColor, uGold, 0.52);
          gl_FragColor = vec4(col, (disc + rim) * vFade * 0.13);
        }
      `,
    });
    this.bokehPoints = new THREE.Points(bGeo, this.bokehShaderMat);
    this.scene.add(this.bokehPoints);
  }

  private buildTransitionMist(): void {
    const geo = new THREE.PlaneGeometry(24, 16);
    this.flashMat = new THREE.MeshBasicMaterial({
      color: 0xf7e3be,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    const flash = new THREE.Mesh(geo, this.flashMat);
    flash.position.set(0, 0.2, 4.5);
    flash.renderOrder = 99;
    this.scene.add(flash);
  }

  private applyCanisterAppearance(index: number): void {
    if (!this.labelSets[index]) {
      this.labelSets[index] = createCanisterLabelPBR(this.collections[index], this.sealImage);
    }
    const ls = this.labelSets[index]!;
    this.bodyMat.map = ls.map;
    this.bodyMat.bumpMap = ls.bumpMap;
    this.bodyMat.roughnessMap = ls.roughnessMap;
    this.bodyMat.metalnessMap = ls.metalnessMap;
    this.bodyMat.needsUpdate = true;
    this.lidMat.color.set(this.collections[index].theme.tinColor);
    this.rimMat.color.set(this.collections[index].theme.tinRimColor);
  }

  /** Checks if a tap hits the interactive porcelain teacup or brass lantern */
  private handleInteractivePropTap(clientX: number, clientY: number): boolean {
    const ndc = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    if (this.cupGroup && this.raycaster.intersectObject(this.cupGroup, true).length > 0) {
      this.cupSteamBoost = 1.0;
      return true;
    }
    if (this.lanternGroup && this.raycaster.intersectObject(this.lanternGroup, true).length > 0) {
      this.lanternFlare = 1.0;
      this.spawnLanternEmbers(16);
      return true;
    }
    return false;
  }

  private spawnLanternEmbers(count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.emberData.length && spawned < count; i++) {
      const em = this.emberData[i];
      if (em.life <= 0) {
        em.pos.set((Math.random() - 0.5) * 0.22, 0.28 + Math.random() * 0.14, (Math.random() - 0.5) * 0.22);
        em.vel.set((Math.random() - 0.5) * 0.48, 0.72 + Math.random() * 0.95, (Math.random() - 0.5) * 0.35);
        em.life = 0.001;
        em.maxLife = 1.1 + Math.random() * 0.9;
        spawned++;
      }
    }
  }

  private releasePointer(pointerId: number): void {
    try {
      if (this.renderer.domElement.hasPointerCapture(pointerId)) {
        this.renderer.domElement.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore synthetic pointer capture release errors
    }
    this.resetPointerState();
  }

  private resetPointerState(): void {
    this.activePointerId = null;
    this.isPointerDown = false;
    this.isDragging = false;
    this.totalDragDist = 0;
  }

  /** Gently impart rotational impulse from wheel scrolling while keeping label inspection smooth */
  public spinBy(radians: number): void {
    this.angularVelocity = Math.max(-7.5, Math.min(7.5, this.angularVelocity + radians * 3.8));
    this.lastInteractionAt = this.elapsed;
  }

  public triggerClickBurst(clientX?: number, clientY?: number): void {
    const origin = new THREE.Vector3(0, 0.35, 0.8);
    if (clientX !== undefined && clientY !== undefined) {
      origin.x = ((clientX / window.innerWidth) * 2 - 1) * 3.0;
      origin.y = (-(clientY / window.innerHeight) * 2 + 1) * 1.8;
    }

    for (let i = 0; i < this.burstPool.length; i++) {
      const bp = this.burstPool[i];
      const a = Math.random() * Math.PI * 2;
      const spd = 0.75 + Math.random() * 1.6;
      bp.pos.copy(origin);
      bp.vel.set(Math.cos(a) * spd, 0.3 + Math.random() * 1.3, (Math.random() - 0.5) * 1.4);
      bp.rot.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      bp.rotSpeed.set((Math.random() - 0.5) * 3.0, (Math.random() - 0.5) * 3.0, (Math.random() - 0.5) * 3.0);
      bp.scale = 0.45 + Math.random() * 0.75;
      bp.life = 0.001;
      bp.maxLife = 1.2 + Math.random() * 0.8;
    }

    // Playfully scatter nearby butterflies upward away from the tap!
    for (const cr of this.creatures) {
      const dx = cr.pos.x - origin.x;
      const dy = cr.pos.y - origin.y;
      const d = Math.hypot(dx, dy);
      if (d < 3.4) {
        const push = (1 - d / 3.4) * 2.6;
        const nx = d > 0.05 ? dx / d : Math.random() - 0.5;
        cr.vel.x += nx * push;
        cr.vel.y += Math.max(0.4, (dy / Math.max(0.3, d)) * push * 0.8 + 0.9);
        cr.mode = 'flutter';
        cr.modeTimer = 1.4 + Math.random() * 0.8;
      }
    }
  }

  public setMode(mode: SceneMode): void {
    const prev = this.mode;
    this.targetMode = mode;
    this.mode = mode;

    if (mode === 'intro') {
      if (this.landingTex) this.setActiveBackdropTexture(this.landingTex, false);
    } else if (mode === 'salon') {
      const st = this.stageTextures[this.currentIndex];
      if (st) this.setActiveBackdropTexture(st, false);
      if (prev === 'intro') {
        this.enterFlash = 1.0;
        this.userSpin = -Math.PI * 2;
        this.angularVelocity = 0;
        this.lastInteractionAt = -10;
      }
    }
  }

  public setCollection(index: number, direction = 1): void {
    const n = this.collections.length;
    const safe = ((index % n) + n) % n;
    if (safe === this.currentIndex && this.transitionState === 'idle') return;

    this.pendingIndex = safe;
    this.currentIndex = safe;
    this.transitionDir = direction;
    this.targetColors = this.palettes[safe];
    // Cancel any active drag so collection transitions remain crisp and uninterrupted
    if (this.activePointerId !== null) {
      this.releasePointer(this.activePointerId);
    }
    this.angularVelocity = 0;
    const atm = this.collections[safe].atmosphere;
    this.targetRayAngle = atm.rayAngle;
    this.targetRayOpacity = atm.rayOpacity;
    this.targetSteamOpacity = atm.steamOpacity;
    this.targetBloom = atm.bloomStrength;
    this.targetBloomThreshold = atm.bloomThreshold;
    this.targetLanternIntensity = atm.lanternIntensity;
    this.targetGradeWarmth = atm.gradeWarmth;
    this.targetGradeContrast = atm.gradeContrast;
    this.targetGradeSaturation = atm.gradeSaturation;
    this.targetKeyPos.set(atm.keyLightPos[0], atm.keyLightPos[1], atm.keyLightPos[2]);
    this.targetKeyColor.set(atm.keyLightColor);
    this.targetAmbientColor.set(atm.ambientColor);
    this.targetAmbientIntensity = atm.ambientIntensity;
    this.targetBounceColor.set(atm.bounceColor);
    this.targetBounceIntensity = atm.bounceIntensity;
    this.targetHazeColor.set(atm.hazeColor);
    this.targetHazeOpacity = atm.hazeOpacity;
    this.targetReflOpacity = atm.pedestalReflOpacity;
    this.targetDriftX = atm.driftX;
    this.targetDriftY = atm.driftY;
    this.targetPetalScaleMult = atm.petalScale;
    this.targetPetalOpacity = atm.petalOpacity;
    this.targetDustOpacity = atm.dustOpacity;
    this.targetAltCreatureColor.set(atm.creatureAltColor);
    this.transitionState = 'out';
    this.transitionTimer = 0;

    const st = this.stageTextures[safe];
    if (st) this.setActiveBackdropTexture(st, false);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  private lerpPalette(dt: number): void {
    const k = 1 - Math.exp(-dt * 2.8);
    const c = this.currentColors;
    const t = this.targetColors;
    c.bgTop.lerp(t.bgTop, k);
    c.bgBottom.lerp(t.bgBottom, k);
    c.glowColor.lerp(t.glowColor, k);
    c.steamColor.lerp(t.steamColor, k);
    c.leafColor.lerp(t.leafColor, k);
    c.petalAccent.lerp(t.petalAccent, k);
    c.goldDust.lerp(t.goldDust, k);
    c.tinRimColor.lerp(t.tinRimColor, k);

    this.backdropMat.uniforms.uTop.value.copy(c.bgTop);
    this.backdropMat.uniforms.uBottom.value.copy(c.bgBottom);
    this.backdropMat.uniforms.uGlow.value.copy(c.glowColor);
    this.godRayMat.uniforms.uColor.value.copy(c.glowColor);
    this.steamMat.uniforms.uColor.value.copy(c.steamColor);
    this.causticsMat.uniforms.uColor.value.copy(c.goldDust);
    this.petalMat.color.copy(c.petalAccent);
    this.burstMat.color.copy(c.petalAccent);
    this.dustShaderMat.uniforms.uColor.value.copy(c.goldDust);
    this.dustShaderMat.uniforms.uGlowColor.value.copy(c.glowColor);
    this.bokehShaderMat.uniforms.uColor.value.copy(c.glowColor);
    this.bokehShaderMat.uniforms.uGold.value.copy(c.goldDust);
    this.pedestalRimMat.color.copy(c.tinRimColor);
    this.rimLight.color.copy(c.glowColor);

    this.planarReflMat.color.copy(c.glowColor);
    this.planarReflMat.opacity += (this.targetReflOpacity - this.planarReflMat.opacity) * k;

    // Smoothly blend collection-specific atmosphere, lighting colors, contrast, bloom & botanical layers
    this.rayAngle += (this.targetRayAngle - this.rayAngle) * k;
    this.godRayMat.uniforms.uAngle.value = this.rayAngle;
    this.keyLight.position.lerp(this.targetKeyPos, k);
    this.keyLight.color.lerp(this.targetKeyColor, k);
    this.ambientLight.color.lerp(this.targetAmbientColor, k);
    this.ambientLight.intensity += (this.targetAmbientIntensity - this.ambientLight.intensity) * k;
    this.floorBounceLight.color.lerp(this.targetBounceColor, k);
    this.floorBounceLight.intensity += (this.targetBounceIntensity - this.floorBounceLight.intensity) * k;
    this.hazeColor.lerp(this.targetHazeColor, k);
    this.hazeOpacity += (this.targetHazeOpacity - this.hazeOpacity) * k;
    this.backdropMat.uniforms.uHazeColor.value.copy(this.hazeColor);
    this.backdropMat.uniforms.uHazeOpacity.value = this.hazeOpacity;

    this.bloomPass.strength += (this.targetBloom - this.bloomPass.strength) * k;
    this.bloomPass.threshold += (this.targetBloomThreshold - this.bloomPass.threshold) * k;
    this.gradePass.uniforms.uWarmth.value += (this.targetGradeWarmth - this.gradePass.uniforms.uWarmth.value) * k;
    this.gradePass.uniforms.uContrast.value += (this.targetGradeContrast - this.gradePass.uniforms.uContrast.value) * k;
    this.gradePass.uniforms.uSaturation.value += (this.targetGradeSaturation - this.gradePass.uniforms.uSaturation.value) * k;

    this.driftX += (this.targetDriftX - this.driftX) * k;
    this.driftY += (this.targetDriftY - this.driftY) * k;
    this.petalScaleMult += (this.targetPetalScaleMult - this.petalScaleMult) * k;
    this.petalMat.opacity += (this.targetPetalOpacity - this.petalMat.opacity) * k;
    this.dustShaderMat.uniforms.uOpacity.value += (this.targetDustOpacity - this.dustShaderMat.uniforms.uOpacity.value) * k;

    this.altCreatureColor.lerp(this.targetAltCreatureColor, k);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;
    this.smoothMouse.lerp(this.mouse, 1 - Math.exp(-dt * 4.0));
    this.lerpPalette(dt);

    if (this.bgCrossfade < 1.0) {
      this.bgCrossfade = Math.min(1.0, this.bgCrossfade + dt * 0.96);
      this.backdropMat.uniforms.uCrossfade.value = this.bgCrossfade;
    }

    const targetEnter = this.targetMode === 'intro' ? 0.0 : 1.0;
    this.enterBlend += (targetEnter - this.enterBlend) * (1 - Math.exp(-dt * 2.1));
    const easeEnter = this.enterBlend * this.enterBlend * (3 - 2 * this.enterBlend);

    this.enterFlash = Math.max(0, this.enterFlash - dt * 1.45);
    this.flashMat.opacity = Math.sin(this.enterFlash * Math.PI) * 0.4;

    this.godRayMat.uniforms.uTime.value = this.elapsed;
    this.steamMat.uniforms.uTime.value = this.elapsed;
    this.introSteamMat.uniforms.uTime.value = this.elapsed;
    this.causticsMat.uniforms.uTime.value = this.elapsed;
    this.sdfHaloMat.uniforms.uTime.value = this.elapsed;
    this.teaSurfaceMat.uniforms.uTime.value = this.elapsed;
    this.dustShaderMat.uniforms.uTime.value = this.elapsed;
    this.bokehShaderMat.uniforms.uTime.value = this.elapsed;
    this.gradePass.uniforms.uTime.value = this.elapsed;

    // Gentle candle flicker + interactive lantern flare & teacup steam boost
    this.cursorActive = Math.max(0, this.cursorActive - dt * 1.4);
    this.cursorVel.multiplyScalar(Math.exp(-dt * 7.5));
    const targetCupBoost = this.cupHovered ? 0.65 : 0.0;
    this.cupSteamBoost = Math.max(targetCupBoost, this.cupSteamBoost - dt * 0.42);
    const targetLanternFlare = this.lanternHovered ? 0.55 : 0.0;
    this.lanternFlare = Math.max(targetLanternFlare, this.lanternFlare - dt * 0.55);

    const flicker = 0.88 + 0.12 * Math.sin(this.elapsed * 9.5) + 0.05 * Math.cos(this.elapsed * 17.0);
    this.lanternLight.intensity = this.targetLanternIntensity * flicker * (1.0 + this.lanternFlare * 1.45);
    this.lanternFlameMat.color.set('#ffda80').multiplyScalar(1.8 + this.lanternFlare * 1.6);

    this.cupSteamMat.uniforms.uTime.value = this.elapsed;
    this.cupSteamMat.uniforms.uOpacity.value = 0.22 + this.cupSteamBoost * 0.58;
    this.teaSurfaceMat.uniforms.uRippleBoost.value = this.cupSteamBoost;

    // Gentle hover ember drip on lantern
    if (this.lanternHovered && Math.random() < dt * 7.5) {
      this.spawnLanternEmbers(1);
    }

    const eAttr = this.lanternEmberPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.emberData.length; i++) {
      const em = this.emberData[i];
      if (em.life > 0) {
        em.life += dt;
        if (em.life >= em.maxLife) {
          em.life = 0;
          eAttr.setXYZ(i, 0, -10, 0);
        } else {
          em.pos.x += (em.vel.x + Math.sin(this.elapsed * 4.5 + i) * 0.22) * dt;
          em.pos.y += em.vel.y * dt;
          em.pos.z += em.vel.z * dt;
          em.vel.multiplyScalar(0.985);
          eAttr.setXYZ(i, em.pos.x, em.pos.y, em.pos.z);
        }
      }
    }
    eAttr.needsUpdate = true;

    this.godRayMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(0.12, this.targetRayOpacity, easeEnter);
    this.steamMat.uniforms.uOpacity.value = this.targetSteamOpacity;
    this.introSteamMat.uniforms.uOpacity.value = (1 - easeEnter) * 0.34;

    // 3-layer spatial parallax depth: background (-0.28), midground (+0.05), foreground botanicals (+0.28)
    const zDist = THREE.MathUtils.lerp(9.9, 8.75, easeEnter) - Math.sin(this.enterFlash * Math.PI) * 1.4;
    this.camera.position.set(this.smoothMouse.x * 0.36, 0.32 + this.smoothMouse.y * 0.14, zDist);
    this.camera.lookAt(this.smoothMouse.x * 0.12, 0.12 + this.smoothMouse.y * 0.06, 0);

    this.backdropMesh.position.x = -this.smoothMouse.x * 0.28;
    this.backdropMesh.position.y = -0.1 - this.smoothMouse.y * 0.12;
    const extraZoom = THREE.MathUtils.lerp(1.04, 1.0, easeEnter) + Math.sin(this.enterFlash * Math.PI) * 0.05;
    this.updateBackdropCover(zDist, extraZoom);

    // Cinematic 360° drag rotation, velocity inertia, exponential damping, and 3s idle front-label restoration
    const idleDuration = this.elapsed - this.lastInteractionAt;
    const isIdleReady = !this.isDragging && this.transitionState === 'idle' && idleDuration >= 3.0;

    if (!this.isDragging) {
      if (Math.abs(this.angularVelocity) > 0.004) {
        this.userSpin += this.angularVelocity * dt;
        // Exponential inertia damping for weighted lacquered tin feel
        this.angularVelocity *= Math.exp(-dt * 3.4);
      } else {
        this.angularVelocity = 0;
      }

      if (isIdleReady) {
        // Gradually restore the embossed 1854 label to front-facing along shortest angular arc
        const wrappedErr = wrapAnglePi(this.userSpin);
        this.userSpin -= wrappedErr * (1 - Math.exp(-dt * 1.4));
        if (Math.abs(wrappedErr) < 0.002 && Math.abs(this.userSpin) > 0.002) {
          this.userSpin = 0;
        }
      }
    }

    const targetResume = isIdleReady ? 1.0 : 0.0;
    this.autoResumeBlend += (targetResume - this.autoResumeBlend) * (1 - Math.exp(-dt * 2.2));

    let arcX = 0;
    let arcZ = 0;
    let transRotY = 0;
    if (this.transitionState === 'out') {
      this.transitionTimer += dt;
      const t = Math.min(1, this.transitionTimer / 0.42);
      const e = t * t;
      this.heroPresence = 1 - e;
      arcX = -this.transitionDir * Math.sin(e * Math.PI * 0.5) * 4.2;
      arcZ = -e * 2.8;
      transRotY = -this.transitionDir * e * Math.PI * 0.85;
      if (t >= 1) {
        this.applyCanisterAppearance(this.pendingIndex);
        this.userSpin = 0;
        this.angularVelocity = 0;
        this.transitionState = 'in';
        this.transitionTimer = 0;
      }
    } else if (this.transitionState === 'in') {
      this.transitionTimer += dt;
      const t = Math.min(1, this.transitionTimer / 0.68);
      const e = 1 - Math.pow(1 - t, 3);
      this.heroPresence = e;
      arcX = this.transitionDir * (1 - e) * 4.2;
      arcZ = -(1 - e) * 2.8;
      transRotY = this.transitionDir * (1 - e) * Math.PI * 0.85;
      if (t >= 1) {
        this.transitionState = 'idle';
        this.lastInteractionAt = -10;
      }
    }

    const showSalon = this.targetMode === 'salon';
    this.canisterGroup.visible = easeEnter > 0.12 && showSalon;
    this.pedestalGroup.visible = easeEnter > 0.12 && showSalon;
    this.tableGroup.visible = easeEnter > 0.12 && showSalon;
    this.propsGroup.visible = easeEnter > 0.12 && showSalon;

    const floatY = Math.sin(this.elapsed * 0.9) * 0.06;
    const s = 0.72 + this.heroPresence * 0.17;
    this.canisterGroup.position.set(arcX, 0.32 + floatY - (1 - easeEnter) * 1.5, arcZ);
    const idleSway = Math.sin(this.elapsed * 0.36) * 0.14 * this.autoResumeBlend;
    const parallaxTilt = this.smoothMouse.x * 0.16 * this.autoResumeBlend;
    this.canisterGroup.rotation.y = this.userSpin + transRotY + idleSway + parallaxTilt;
    this.canisterGroup.rotation.x = this.smoothMouse.y * 0.05 + 0.02;
    this.canisterGroup.scale.setScalar(s * Math.min(1, easeEnter * 1.25));

    // Dynamic contact AO shadow decal scales with canister float height (kept soft so Reflector shines!)
    this.contactDecal.scale.setScalar(0.84 - floatY * 1.1);
    this.contactDecal.position.x = arcX * 0.35;
    (this.contactDecal.material as THREE.MeshBasicMaterial).opacity = this.heroPresence * 0.34;

    this.pedestalGroup.position.y = -1.5 - (1 - easeEnter) * 1.2;
    this.tableGroup.position.y = -1.88 - (1 - easeEnter) * 1.2;
    this.propsGroup.position.y = -(1 - easeEnter) * 1.2;

    const dummy = this.dummy;
    for (let i = 0; i < this.petalData.length; i++) {
      const p = this.petalData[i];
      // Petal air-wake swirl when cursor sweeps nearby
      if (this.cursorActive > 0.05) {
        const dx = p.pos.x - this.cursorWorld.x;
        const dy = p.pos.y - this.cursorWorld.y;
        const d = Math.hypot(dx, dy);
        if (d < 2.2) {
          const influence = (1 - d / 2.2) * this.cursorActive;
          const nx = d > 0.05 ? dx / d : 0;
          const ny = d > 0.05 ? dy / d : 1;
          p.wake.x += (this.cursorVel.x * 3.8 + nx * 0.9) * influence * dt;
          p.wake.y += (this.cursorVel.y * 3.8 + ny * 0.65) * influence * dt;
          p.rot.x += influence * 2.2 * dt;
          p.rot.z += influence * 1.8 * dt;
        }
      }
      p.wake.multiplyScalar(Math.exp(-dt * 2.1));
      p.pos.x += (this.driftX + p.speed.x * 0.5 + p.wake.x + Math.sin(this.elapsed * 0.65 + p.phase) * 0.16) * dt;
      p.pos.y += (this.driftY + p.speed.y * 0.35 + p.wake.y) * dt;
      p.rot.x += p.rotSpeed.x * dt;
      p.rot.y += p.rotSpeed.y * dt;
      if (p.pos.y < -3.9) {
        p.pos.y = 4.2;
        p.pos.x = (Math.random() - 0.5) * 11;
      } else if (p.pos.y > 4.4) {
        p.pos.y = -3.8;
        p.pos.x = (Math.random() - 0.5) * 11;
      }
      if (p.pos.x < -6.2) p.pos.x = 6.2;
      if (p.pos.x > 6.2) p.pos.x = -6.2;
      dummy.position.copy(p.pos);
      dummy.rotation.copy(p.rot);
      dummy.scale.setScalar(p.scale * this.petalScaleMult);
      dummy.updateMatrix();
      this.petalsMesh.setMatrixAt(i, dummy.matrix);
    }
    this.petalsMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.burstPool.length; i++) {
      const bp = this.burstPool[i];
      if (bp.life > 0) {
        bp.life += dt;
        const norm = bp.life / bp.maxLife;
        if (norm >= 1) {
          bp.life = 0;
          dummy.scale.setScalar(0);
          dummy.position.set(0, -30, 0);
        } else {
          bp.vel.y -= 0.75 * dt;
          bp.vel.multiplyScalar(0.99);
          bp.pos.addScaledVector(bp.vel, dt);
          bp.rot.x += bp.rotSpeed.x * dt;
          bp.rot.y += bp.rotSpeed.y * dt;
          dummy.position.copy(bp.pos);
          dummy.rotation.copy(bp.rot);
          dummy.scale.setScalar(bp.scale * (1 - norm * 0.65));
        }
      } else {
        dummy.scale.setScalar(0);
        dummy.position.set(0, -30, 0);
      }
      dummy.updateMatrix();
      this.burstMesh.setMatrixAt(i, dummy.matrix);
    }
    this.burstMesh.instanceMatrix.needsUpdate = true;

    const aspectNow = Math.max(1.2, Math.min(2.4, this.camera.aspect || 1.778));
    const roomHalfW = 2.75 * aspectNow;

    for (const cr of this.creatures) {
      cr.group.visible = showSalon && easeEnter > 0.25;
      if (!cr.group.visible) continue;

      // Transition organically between flutter, open-wing glide, and gentle hover
      cr.modeTimer -= dt;
      const toTargetX = cr.target.x - cr.pos.x;
      const toTargetY = cr.target.y - cr.pos.y;
      const toTargetZ = cr.target.z - cr.pos.z;
      const distToTarget = Math.hypot(toTargetX, toTargetY, toTargetZ);

      if (cr.modeTimer <= 0 || distToTarget < 0.45) {
        if (distToTarget < 0.55) {
          this.pickButterflyTarget(cr);
        }
        const r = Math.random();
        if (r < 0.56) {
          cr.mode = 'flutter';
          cr.modeTimer = 1.6 + Math.random() * 2.1;
        } else if (r < 0.82) {
          cr.mode = 'glide';
          cr.modeTimer = 0.75 + Math.random() * 0.95;
        } else {
          cr.mode = 'hover';
          cr.modeTimer = 0.55 + Math.random() * 0.9;
        }
      }

      // 1. Wingbeat kinematics: asymmetric snappy downstroke / airy upstroke recovery
      const targetFlapMult = cr.mode === 'glide' ? 0.14 : cr.mode === 'hover' ? 0.82 : 1.08;
      cr.wingPhase += cr.flapSpeed * targetFlapMult * dt;
      // Asymmetric stroke waveform: sharper downward power stroke, soft high fold above spine
      const rawStroke = Math.sin(cr.wingPhase) - 0.24 * Math.sin(cr.wingPhase * 2.0);
      const downStrokePower = Math.max(0, -Math.cos(cr.wingPhase));

      let targetWingAngle: number;
      if (cr.mode === 'glide') {
        // Sailing glide with graceful open dihedral V-angle & micro quiver
        targetWingAngle = 0.34 + Math.sin(cr.wingPhase * 2.0) * 0.08;
      } else {
        // Real butterfly range: folds high above back (+1.18 rad) down to slight push below (-0.36 rad)
        targetWingAngle = 0.4 + rawStroke * (cr.mode === 'hover' ? 0.62 : 0.76);
      }
      cr.wingAngle += (targetWingAngle - cr.wingAngle) * (1 - Math.exp(-dt * 18.0));
      cr.wingPivotL.rotation.z = cr.wingAngle;
      cr.wingPivotR.rotation.z = -cr.wingAngle;

      // 2. Steering forces: seek wander destination + organic multi-freq flutter noise
      const invD = distToTarget > 0.001 ? 1 / distToTarget : 0;
      const desiredSpeed = cr.mode === 'glide' ? cr.maxSpeed * 0.92 : cr.mode === 'hover' ? cr.maxSpeed * 0.28 : cr.maxSpeed;
      const steerStr = cr.mode === 'glide' ? 0.75 : cr.mode === 'hover' ? 1.85 : 2.15;

      let ax = (toTargetX * invD * desiredSpeed - cr.vel.x) * steerStr;
      let ay = (toTargetY * invD * desiredSpeed - cr.vel.y) * steerStr;
      let az = (toTargetZ * invD * desiredSpeed - cr.vel.z) * steerStr;

      // Organic air-current & erratic delicate side-slip (breaks robotic straight paths!)
      const nt = this.elapsed + cr.noiseSeed * 7.3;
      const wanderAmp = cr.mode === 'glide' ? 0.35 : 0.95;
      ax += (Math.sin(nt * 1.9) + Math.cos(nt * 3.7) * 0.45) * wanderAmp;
      ay += (Math.cos(nt * 2.3) + Math.sin(nt * 4.1) * 0.4) * wanderAmp * 0.55;
      az += Math.sin(nt * 1.5 + 1.1) * wanderAmp * 0.7;

      // 3. Physics-coupled wingbeat lift & gravity sink during glide!
      if (cr.mode === 'glide') {
        ay -= 0.42; // gentle sink under gravity while gliding open-winged
      } else {
        // Real bobbing lift pulse right on every downstroke!
        ay += (downStrokePower - 0.38) * (cr.mode === 'hover' ? 1.8 : 2.4);
      }

      // 4. Soft screen-wide boundary push-back so butterflies roam edge-to-edge without vanishing
      if (cr.pos.x > roomHalfW) ax -= (cr.pos.x - roomHalfW) * 3.2;
      if (cr.pos.x < -roomHalfW) ax += (-roomHalfW - cr.pos.x) * 3.2;
      if (cr.pos.y > 2.25) ay -= (cr.pos.y - 2.25) * 3.5;
      if (cr.pos.y < -1.15) ay += (-1.15 - cr.pos.y) * 4.2;
      if (cr.pos.z > 2.0) az -= (cr.pos.z - 2.0) * 3.0;
      if (cr.pos.z < -2.2) az += (-2.2 - cr.pos.z) * 3.0;

      // 5. Gentle aerodynamic repulsion around the central 3D tea canister so they weave around it naturally
      const cx = cr.pos.x;
      const cz = cr.pos.z;
      const cDist = Math.hypot(cx, cz);
      if (cDist < 1.85 && cr.pos.y > -0.95 && cr.pos.y < 1.72) {
        const push = (1.85 - cDist) * 4.2;
        const nx = cDist > 0.01 ? cx / cDist : 1;
        const nz = cDist > 0.01 ? cz / cDist : 0;
        ax += nx * push;
        az += nz * push;
        ay += 0.35;
      }

      // 5b. Cursor proximity flutter-away response (butterflies playfully evade your pointer!)
      if (this.cursorActive > 0.05) {
        const mdx = cr.pos.x - this.cursorWorld.x;
        const mdy = cr.pos.y - this.cursorWorld.y;
        const md = Math.hypot(mdx, mdy);
        if (md < 2.25) {
          const flee = (1 - md / 2.25) * 6.2 * this.cursorActive;
          const nx = md > 0.05 ? mdx / md : 1;
          const ny = md > 0.05 ? mdy / md : 0.6;
          ax += nx * flee + this.cursorVel.x * 2.2 * this.cursorActive;
          ay += ny * flee + 0.8 * this.cursorActive;
          if (md < 1.35 && cr.mode !== 'flutter') {
            cr.mode = 'flutter';
            cr.modeTimer = 0.9 + Math.random() * 0.7;
          }
        }
      }

      // Integrate velocity with natural air drag
      cr.vel.x += ax * dt;
      cr.vel.y += ay * dt;
      cr.vel.z += az * dt;
      const drag = Math.exp(-dt * (cr.mode === 'glide' ? 0.85 : 1.45));
      cr.vel.multiplyScalar(drag);

      const spd = cr.vel.length();
      if (spd > cr.maxSpeed * 1.45) {
        cr.vel.multiplyScalar((cr.maxSpeed * 1.45) / spd);
      }

      cr.pos.addScaledVector(cr.vel, dt);
      cr.group.position.copy(cr.pos);

      // 6. Real heading yaw, turn-driven banking roll, and climb/dive pitch!
      const horizSpd = Math.hypot(cr.vel.x, cr.vel.z);
      const targetYaw = horizSpd > 0.06 ? Math.atan2(cr.vel.x, cr.vel.z) : cr.yaw;
      const yawErr = wrapAnglePi(targetYaw - cr.yaw);
      const yawRate = yawErr * (1 - Math.exp(-dt * 6.5));
      cr.yaw += yawRate;

      // Climb noses slightly up, glide/dive tilts gently forward
      const targetPitch = THREE.MathUtils.clamp(-Math.atan2(cr.vel.y, Math.max(0.25, horizSpd)) * 0.72 + 0.14, -0.52, 0.58);
      cr.pitch += (targetPitch - cr.pitch) * (1 - Math.exp(-dt * 7.0));

      // Bank naturally into turns proportional to angular turn velocity!
      const targetBank = THREE.MathUtils.clamp(-yawErr * 0.65, -0.78, 0.78);
      cr.bank += (targetBank - cr.bank) * (1 - Math.exp(-dt * 5.8));

      cr.group.rotation.y = cr.yaw;
      cr.group.rotation.x = cr.pitch;
      cr.group.rotation.z = cr.bank;
    }

    const pAttr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pAttr.count; i++) {
      let y = pAttr.getY(i) + dt * (0.09 + (i % 5) * 0.02);
      let x = pAttr.getX(i) + Math.sin(this.elapsed * 0.4 + i) * dt * 0.07;
      if (y > 4.2) y = -3.8;
      pAttr.setXY(i, x, y);
    }
    pAttr.needsUpdate = true;

    this.composer.render();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
    this.resetPointerState();
    this.resizeObserver.disconnect();
    this.marblePBR.dispose();
    this.tablePBR.dispose();
    this.flowTex.dispose();
    this.brushedRoughness.dispose();
    this.petalTex.dispose();
    this.butterflyTextures.forEach((t) => t.dispose());
    this.dustShaderMat.dispose();
    this.bokehShaderMat.dispose();
    this.cupSteamMat.dispose();
    this.lanternEmberMat.dispose();
    this.pedestalReflector.dispose();
    this.labelSets.forEach((ls) => ls?.dispose());
    this.landingTex?.dispose();
    this.stageTextures.forEach((t) => t?.dispose());
    this.planarReflMat.dispose();
    this.composer.dispose();
    this.envRT?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
