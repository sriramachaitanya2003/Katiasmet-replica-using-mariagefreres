import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { TeaCollection, TeaThemePalette } from '../data/collections';
import {
  createAgedTablePBR,
  createBrushedMetalTexture,
  createContactDecalTexture,
  createFlowMapTexture,
  createMarblePBR,
  createSoftGlowTexture,
  seededRandom,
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

function createCanisterLabelTexture(col: TeaCollection, sealImage?: HTMLImageElement | null): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = col.theme.tinColor;
  ctx.fillRect(0, 0, w, h);

  const sheen = ctx.createLinearGradient(0, 0, w, 0);
  sheen.addColorStop(0.0, 'rgba(0,0,0,0.4)');
  sheen.addColorStop(0.28, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.42, 'rgba(255,244,218,0.14)');
  sheen.addColorStop(0.55, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(0.76, 'rgba(255,240,210,0.09)');
  sheen.addColorStop(1.0, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = col.theme.tinRimColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(w, 56);
  ctx.moveTo(0, h - 56);
  ctx.lineTo(w, h - 56);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 72);
  ctx.lineTo(w, 72);
  ctx.moveTo(0, h - 72);
  ctx.lineTo(w, h - 72);
  ctx.stroke();

  const lx = w * 0.5;
  const ly = h * 0.49;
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

  ctx.strokeStyle = '#33230f';
  ctx.lineWidth = 4;
  ctx.strokeRect(lx - cardW / 2 + 12, ly - cardH / 2 + 12, cardW - 24, cardH - 24);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(lx - cardW / 2 + 22, ly - cardH / 2 + 22, cardW - 44, cardH - 44);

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

  ctx.strokeStyle = '#382712';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(lx, ly - 102, 118, 96, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#1d1409';
  ctx.textAlign = 'center';
  ctx.font = '600 23px Georgia, serif';
  ctx.fillText('MARIAGE FRÈRES', lx, ly + 42);
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('Thé à Paris depuis 1854', lx, ly + 69);

  ctx.strokeStyle = '#5a4320';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(lx - 118, ly + 88);
  ctx.lineTo(lx + 118, ly + 88);
  ctx.stroke();

  ctx.fillStyle = '#170f06';
  ctx.font = 'italic 42px Georgia, serif';
  ctx.fillText(col.shortTitle, lx, ly + 138);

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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createWingShape(kind: 'butterfly' | 'bird'): THREE.Shape {
  const s = new THREE.Shape();
  if (kind === 'butterfly') {
    s.moveTo(0, 0);
    s.bezierCurveTo(0.11, 0.13, 0.34, 0.26, 0.32, 0.06);
    s.bezierCurveTo(0.3, -0.05, 0.17, -0.08, 0.09, -0.04);
    s.bezierCurveTo(0.2, -0.1, 0.22, -0.24, 0.08, -0.2);
    s.bezierCurveTo(0.02, -0.18, 0, -0.09, 0, 0);
  } else {
    s.moveTo(0, 0);
    s.bezierCurveTo(0.12, 0.15, 0.32, 0.21, 0.42, 0.07);
    s.bezierCurveTo(0.26, 0.02, 0.13, -0.04, 0, -0.04);
  }
  return s;
}

interface CreatureRig {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  wingMat: THREE.MeshBasicMaterial;
  phase: number;
  radius: number;
  speed: number;
  heightOffset: number;
  flapRate: number;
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
  private pedestalRimMat!: THREE.MeshStandardMaterial;
  private contactDecal!: THREE.Mesh;
  private tableGroup!: THREE.Group;
  private propsGroup!: THREE.Group;

  private marblePBR: MarblePBRSet;
  private tablePBR: TablePBRSet;
  private flowTex: THREE.CanvasTexture;
  private brushedRoughness: THREE.CanvasTexture;

  private canisterGroup: THREE.Group;
  private bodyMat!: THREE.MeshPhysicalMaterial;
  private lidMat!: THREE.MeshPhysicalMaterial;
  private rimMat!: THREE.MeshStandardMaterial;
  private labelTextures: (THREE.CanvasTexture | null)[] = [];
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
    rot: THREE.Euler;
    rotSpeed: THREE.Vector3;
    scale: number;
    phase: number;
  }[] = [];

  private burstMesh!: THREE.InstancedMesh;
  private burstMat!: THREE.MeshBasicMaterial;
  private burstPool: BurstItem[] = [];

  private creatures: CreatureRig[] = [];
  private dustPoints!: THREE.Points;
  private dustMat!: THREE.PointsMaterial;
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
    this.labelTextures = new Array(collections.length).fill(null);
    this.stageTextures = new Array(collections.length).fill(null);

    this.marblePBR = createMarblePBR();
    this.tablePBR = createAgedTablePBR();
    this.flowTex = createFlowMapTexture();
    this.brushedRoughness = createBrushedMetalTexture();

    this.sealImage = new Image();
    this.sealImage.crossOrigin = 'anonymous';
    this.sealImage.onload = () => {
      this.collections.forEach((col, i) => {
        this.labelTextures[i]?.dispose();
        this.labelTextures[i] = createCanisterLabelTexture(col, this.sealImage);
      });
      if (this.bodyMat && this.labelTextures[this.currentIndex]) {
        this.bodyMat.map = this.labelTextures[this.currentIndex];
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
      // Gentle camera parallax for fine pointers / ambient motion
      if (e.pointerType === 'mouse' || !this.isPointerDown) {
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = -(e.clientY / window.innerHeight) * 2 + 1;
        this.mouse.set(nx, ny);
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
        this.triggerClickBurst(tapX, tapY);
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
    this.dustMat.opacity = this.targetDustOpacity;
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
    const tex = createCanisterLabelTexture(this.collections[0], this.sealImage);
    this.labelTextures[0] = tex;

    const bodyGeo = new THREE.CylinderGeometry(1.06, 1.06, 2.58, 72, 1, true);
    bodyGeo.rotateY(Math.PI);
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.16,
      metalness: 0.38,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.2,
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

    // Animated FLOW-MAP glowing amber tea surface inside the teacup!
    this.teaSurfaceMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFlow: { value: this.flowTex },
        uColor: { value: new THREE.Color('#c8762a') },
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
        varying vec2 vUv;
        void main() {
          vec2 flow = texture2D(uFlow, vUv + vec2(uTime * 0.05)).rg * 2.0 - 1.0;
          float ripple = sin(length(vUv - 0.5 + flow * 0.06) * 28.0 - uTime * 2.0) * 0.5 + 0.5;
          vec3 col = mix(uColor * 0.72, uColor * 1.4, ripple * 0.45);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const teaDisc = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), this.teaSurfaceMat);
    teaDisc.rotation.x = -Math.PI / 2;
    teaDisc.position.y = 0.285;
    cupGroup.add(teaDisc);

    cupGroup.position.set(-2.38, -1.68, 0.65);
    this.propsGroup.add(cupGroup);

    // 2. Sculpted antique brass salon candle lantern on right side (EMISSIVE FLAME + BLOOM!)
    const lanternGroup = new THREE.Group();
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

    lanternGroup.position.set(2.58, -1.68, 0.55);
    this.propsGroup.add(lanternGroup);

    this.scene.add(this.propsGroup);
  }

  private buildFloatingPetals(): void {
    const count = 20;
    const geo = new THREE.PlaneGeometry(0.2, 0.3, 6, 8);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const v = Math.max(0, Math.min(1, (y + 0.15) / 0.3));
      const widen = Math.pow(Math.sin(Math.pow(v, 0.55) * Math.PI), 0.48);
      const cup = Math.sin(v * Math.PI) * 0.045 + x * x * 1.3;
      pos.setXYZ(i, x * widen * 1.15, y, cup);
    }
    geo.computeVertexNormals();

    this.petalMat = new THREE.MeshBasicMaterial({
      color: this.currentColors.petalAccent.clone(),
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    this.petalsMesh = new THREE.InstancedMesh(geo, this.petalMat, count);
    const rand = seededRandom(888);

    for (let i = 0; i < count; i++) {
      this.petalData.push({
        pos: new THREE.Vector3((rand() - 0.5) * 11, (rand() - 0.5) * 6.5, (rand() - 0.5) * 4.0),
        speed: new THREE.Vector3((rand() - 0.5) * 0.12 - 0.04, -0.12 - rand() * 0.16, 0),
        rot: new THREE.Euler(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI),
        rotSpeed: new THREE.Vector3((rand() - 0.5) * 0.8, (rand() - 0.5) * 0.7, (rand() - 0.5) * 0.7),
        scale: 0.42 + rand() * 0.7,
        phase: rand() * Math.PI * 2,
      });
    }
    this.scene.add(this.petalsMesh);
  }

  private buildBurstPool(): void {
    const count = 40;
    const geo = new THREE.PlaneGeometry(0.18, 0.28, 5, 6);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const v = Math.max(0, Math.min(1, (y + 0.14) / 0.28));
      const widen = Math.pow(Math.sin(Math.pow(v, 0.55) * Math.PI), 0.5);
      pos.setXYZ(i, x * widen * 1.1, y, Math.sin(v * Math.PI) * 0.04);
    }
    geo.computeVertexNormals();

    this.burstMat = new THREE.MeshBasicMaterial({
      color: this.currentColors.petalAccent.clone(),
      transparent: true,
      opacity: 0.85,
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

  /** Serene natural-pace butterflies & Parisian songbirds */
  private buildFlyingCreatures(): void {
    const configs: { kind: 'butterfly' | 'bird'; radius: number; y: number; speed: number; flap: number }[] = [
      { kind: 'butterfly', radius: 2.35, y: 1.05, speed: 0.28, flap: 9.5 },
      { kind: 'butterfly', radius: 2.85, y: -0.05, speed: 0.22, flap: 8.2 },
      { kind: 'bird', radius: 3.15, y: 1.45, speed: 0.2, flap: 5.8 },
    ];

    configs.forEach((cfg, idx) => {
      const group = new THREE.Group();
      const bodyMat = new THREE.MeshBasicMaterial({ color: 0x3a2614 });
      const wingMat = new THREE.MeshBasicMaterial({
        color: this.currentColors.petalAccent.clone(),
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      });

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), bodyMat);
      body.scale.set(0.75, 0.75, 2.2);
      group.add(body);

      const wShape = createWingShape(cfg.kind);
      const wGeo = new THREE.ShapeGeometry(wShape);

      const wingL = new THREE.Mesh(wGeo, wingMat);
      wingL.position.set(0.02, 0.01, 0);
      wingL.rotation.x = -Math.PI / 2;
      group.add(wingL);

      const wingR = new THREE.Mesh(wGeo, wingMat);
      wingR.position.set(-0.02, 0.01, 0);
      wingR.rotation.x = -Math.PI / 2;
      wingR.scale.x = -1;
      group.add(wingR);

      this.scene.add(group);
      this.creatures.push({
        group,
        wingL,
        wingR,
        wingMat,
        phase: idx * 2.15,
        radius: cfg.radius,
        speed: cfg.speed,
        heightOffset: cfg.y,
        flapRate: cfg.flap,
      });
    });
  }

  private buildGoldDust(): void {
    const count = 165;
    const positions = new Float32Array(count * 3);
    const rand = seededRandom(2026);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 13;
      positions[i * 3 + 1] = (rand() - 0.5) * 7.2;
      positions[i * 3 + 2] = (rand() - 0.5) * 6.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: this.currentColors.goldDust.clone(),
      size: 0.11,
      map: createSoftGlowTexture(),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(geo, this.dustMat);
    this.scene.add(this.dustPoints);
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
    if (!this.labelTextures[index]) {
      this.labelTextures[index] = createCanisterLabelTexture(this.collections[index], this.sealImage);
    }
    this.bodyMat.map = this.labelTextures[index];
    this.bodyMat.needsUpdate = true;
    this.lidMat.color.set(this.collections[index].theme.tinColor);
    this.rimMat.color.set(this.collections[index].theme.tinRimColor);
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
    this.dustMat.color.copy(c.goldDust);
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
    this.dustMat.opacity += (this.targetDustOpacity - this.dustMat.opacity) * k;

    this.altCreatureColor.lerp(this.targetAltCreatureColor, k);

    for (let i = 0; i < this.creatures.length; i++) {
      this.creatures[i].wingMat.color.lerp(i === 2 ? this.altCreatureColor : c.petalAccent, k);
    }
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
    this.gradePass.uniforms.uTime.value = this.elapsed;

    // Gentle candle flicker on antique brass lantern (intensity tuned per collection atmosphere)
    const flicker = 0.88 + 0.12 * Math.sin(this.elapsed * 9.5) + 0.05 * Math.cos(this.elapsed * 17.0);
    this.lanternLight.intensity = this.targetLanternIntensity * flicker;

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

    // Dynamic contact AO shadow decal scales with canister float height!
    this.contactDecal.scale.setScalar(0.95 - floatY * 1.2);
    this.contactDecal.position.x = arcX * 0.35;
    (this.contactDecal.material as THREE.MeshBasicMaterial).opacity = this.heroPresence * 0.7;

    this.pedestalGroup.position.y = -1.5 - (1 - easeEnter) * 1.2;
    this.tableGroup.position.y = -1.88 - (1 - easeEnter) * 1.2;
    this.propsGroup.position.y = -(1 - easeEnter) * 1.2;

    const dummy = this.dummy;
    for (let i = 0; i < this.petalData.length; i++) {
      const p = this.petalData[i];
      p.pos.x += (this.driftX + p.speed.x * 0.5 + Math.sin(this.elapsed * 0.65 + p.phase) * 0.16) * dt;
      p.pos.y += (this.driftY + p.speed.y * 0.35) * dt;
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

    for (const cr of this.creatures) {
      const t = this.elapsed * cr.speed + cr.phase;
      const x = Math.cos(t) * cr.radius + Math.sin(t * 1.9) * 0.25 + this.smoothMouse.x * 0.25;
      const z = Math.sin(t) * cr.radius * 0.62 + 0.65;
      const y = cr.heightOffset + Math.sin(t * 1.6) * 0.32;
      const nextX = Math.cos(t + 0.06) * cr.radius + Math.sin((t + 0.06) * 1.9) * 0.25 + this.smoothMouse.x * 0.25;
      const nextZ = Math.sin(t + 0.06) * cr.radius * 0.62 + 0.65;
      cr.group.position.set(x, y, z);
      cr.group.lookAt(nextX, y + Math.cos(t * 1.6) * 0.08, nextZ);
      const flap = Math.sin(this.elapsed * cr.flapRate + cr.phase) * 0.68;
      cr.wingL.rotation.z = flap;
      cr.wingR.rotation.z = -flap;
      cr.group.visible = showSalon && easeEnter > 0.3;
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
    this.labelTextures.forEach((t) => t?.dispose());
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
