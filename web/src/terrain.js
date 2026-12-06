// Rendu 3D du relief et de la glace (Three.js, WebGL 2).
import {
  WebGLRenderer, Scene, PerspectiveCamera, PlaneGeometry, Mesh, ShaderMaterial, DataTexture,
  RedFormat, FloatType, NearestFilter, Vector3, Color, SRGBColorSpace, NoToneMapping, BackSide,
  SphereGeometry, NormalBlending, BufferGeometry, Float32BufferAttribute,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { iceAt } from './data.js';

const SUN = new Vector3(-0.62, 0.52, -0.58).normalize(); // soleil au nord-ouest, comme un ombrage cartographique

const VERT = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D uBed, uIce, uIce0;
uniform float uN, uCell, uExag, uZ0, uGhost;
varying vec3 vN; varying vec3 vW; varying float vIce; varying float vIce0; varying float vZ; varying float vSlope;
ivec2 px(vec2 uv){ return ivec2(clamp(floor(uv.x*(uN-1.)+.5),0.,uN-1.), clamp(floor((1.-uv.y)*(uN-1.)+.5),0.,uN-1.)); }
float ice(ivec2 p){ return uGhost > .5 ? texelFetch(uIce0,p,0).r : texelFetch(uIce,p,0).r; }
float H(ivec2 p){ p = clamp(p, ivec2(0), ivec2(int(uN)-1)); return texelFetch(uBed,p,0).r + ice(p); }
void main(){
  ivec2 p = px(uv);
  float h = H(p);
  float hl = H(p-ivec2(1,0)), hr = H(p+ivec2(1,0)), hu = H(p-ivec2(0,1)), hd = H(p+ivec2(0,1));
  float dx = (hr-hl)/(2.*uCell)*uExag, dz = (hd-hu)/(2.*uCell)*uExag;
  vN = normalize(vec3(-dx, 1., -dz));
  vSlope = 1. - vN.y;
  vIce = texelFetch(uIce,p,0).r; vIce0 = texelFetch(uIce0,p,0).r;
  vZ = h;
  vec3 pos = vec3(position.x, (h - uZ0)*uExag, position.z);
  if (uGhost > .5) pos.y += .6;
  vec4 w = modelMatrix*vec4(pos,1.);
  vW = w.xyz;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uSun, uSky, uHaze, uCam;
uniform float uMode, uLine, uGhost, uFogNear, uFogFar, uYearFrac;
varying vec3 vN; varying vec3 vW; varying float vIce; varying float vIce0; varying float vZ; varying float vSlope;
vec3 lossRamp(float t){
  t = clamp(t,0.,1.);
  vec3 a = vec3(1.00,0.93,0.55), b = vec3(0.98,0.55,0.18), c = vec3(0.80,0.15,0.25), d = vec3(0.38,0.05,0.42);
  return t < .33 ? mix(a,b,t/.33) : t < .66 ? mix(b,c,(t-.33)/.33) : mix(c,d,(t-.66)/.34);
}
void main(){
  vec3 n = normalize(vN);
  vec3 v = normalize(uCam - vW);
  if (uGhost > .5) {
    float lost = vIce0 - vIce;
    if (vIce0 < .3 || lost < .8) discard;
    float fade = smoothstep(.3, 6., vIce0) * smoothstep(.8, 6., lost);
    float fres = pow(1. - max(dot(n,v),0.), 2.5);
    float c = abs(fract(vZ/10.) - .5);
    float line = 1. - smoothstep(.0, fwidth(vZ/10.)*1.3, c - .44);
    float a = (.035 + .10*fres + .20*line) * fade;
    vec3 col = mix(vec3(.80,.90,1.), vec3(1.), line);
    gl_FragColor = vec4(col, a);
    return;
  }
  // roche : prairie en bas, calcaire/granite clair en haut, assombri sur les parois
  vec3 meadow = vec3(.33,.37,.27), rockLo = vec3(.40,.37,.34), rockHi = vec3(.53,.51,.49);
  vec3 rock = mix(rockLo, rockHi, smoothstep(2500., 3200., vZ));
  rock = mix(meadow, rock, smoothstep(2150., 2550., vZ + 260.*vSlope));
  rock *= mix(1., .72, smoothstep(.25, .65, vSlope));
  float ice = smoothstep(.05, 2.0, vIce);
  vec3 iceCol = mix(vec3(.80,.89,.96), vec3(.50,.70,.88), clamp(vIce/60., 0., 1.));
  vec3 base = mix(rock, iceCol, ice);
  if (uMode > .5) {
    float lost = max(vIce0 - vIce, 0.);
    float k = smoothstep(.3, 1.5, vIce0);
    vec3 lc = lossRamp(lost/80.);
    base = mix(rock*.85, lc, k*smoothstep(.2, 1.5, lost));
    base = mix(base, mix(base, vec3(.92,.97,1.), .55), ice);
  }
  // ligne du maximum du Petit Âge glaciaire (1850)
  if (uLine > .5) {
    float e = abs(vIce0 - .5);
    float w = fwidth(vIce0) * 1.5 + 1e-4;
    float trim = (1. - smoothstep(0., w, e)) * step(.1, uYearFrac);
    base = mix(base, vec3(.98,.96,.80), trim*.9);
  }
  // éclairage
  float dif = max(dot(n, uSun), 0.);
  float amb = .22 + .18*n.y;
  vec3 col = base * (amb + 1.25*dif);
  vec3 hlf = normalize(uSun + v);
  col += ice * pow(max(dot(n,hlf),0.), 60.) * .35;
  col += ice * vec3(.05,.10,.16) * (1.-dif);
  // brume atmosphérique
  float d = length(uCam - vW);
  float f = smoothstep(uFogNear, uFogFar, d);
  col = mix(col, uHaze, f*.45);
  gl_FragColor = vec4(pow(col, vec3(1./1.15)), 1.);
}`;

const SKIRT_VERT = `varying float vT; varying vec3 vW; attribute float side; varying float vSide; void main(){ vT = uv.y; vSide = side; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const SKIRT_FRAG = `varying float vT; varying float vSide; void main(){ vec3 top = vec3(.36,.31,.27), bot = vec3(.12,.11,.11); vec3 c = mix(bot, top, pow(vT, 1.4)); c *= .75 + .25*vSide; gl_FragColor = vec4(pow(c, vec3(1./1.15)), 1.); }`;

const SKY_VERT = `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const SKY_FRAG = `varying vec3 vP; uniform vec3 uTop, uHorizon; void main(){ float t = clamp(vP.y*1.6+.05,0.,1.); gl_FragColor = vec4(mix(uHorizon,uTop,pow(t,.7)),1.); }`;

function floatTex(arr, n) {
  const t = new DataTexture(arr, n, n, RedFormat, FloatType);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

export class Terrain {
  constructor(canvas, { preserve = false, segments } = {}) {
    this.canvas = canvas;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: preserve, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(38, 1, 20, 40000);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 500, maxDistance: 14000, maxPolarAngle: 1.38, screenSpacePanning: false });
    this.controls.addEventListener('change', () => this.invalidate());
    this.segments = segments || (Math.min(screen.width, screen.height) < 700 ? 255 : 511);
    this.year = 2024; this.yearB = 1850; this.scenario = 'engage';
    this.mode = 0; this.line = true; this.ghost = true; this.split = null; this.exag = 1.0;
    const sky = new Mesh(new SphereGeometry(30000, 32, 16), new ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: BackSide, depthWrite: false,
      uniforms: { uTop: { value: new Color('#0b1622') }, uHorizon: { value: new Color('#2b4257') } },
    }));
    this.scene.add(sky);
    this.sky = sky;
    this._dirty = true;
    this.onFrame = null;
    this._loop = this._loop.bind(this);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    requestAnimationFrame(this._loop);
  }

  invalidate() { this._dirty = true; }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  setScene(sc) {
    if (this.mesh) {
      this.scene.remove(this.mesh, this.ghostMesh, this.skirt);
      this.mesh.geometry.dispose();
      this.skirt.geometry.dispose();
      Object.values(this.tex).forEach((t) => t.dispose());
    }
    this.data = sc;
    const { meta, bed, epochs } = sc;
    const n = meta.n;
    this.iceA = new Float32Array(n * n);
    this.iceB = new Float32Array(n * n);
    const e1850 = epochs.find((e) => e.year === 1850);
    this.tex = { bed: floatTex(bed, n), ice: floatTex(this.iceA, n), iceB: floatTex(this.iceB, n), ice0: floatTex(e1850.h, n) };
    const L = meta.size_m;
    const geo = new PlaneGeometry(L, L, this.segments, this.segments);
    geo.rotateX(-Math.PI / 2);
    const uniforms = {
      uBed: { value: this.tex.bed }, uIce: { value: this.tex.ice }, uIce0: { value: this.tex.ice0 },
      uN: { value: n }, uCell: { value: L / (n - 1) }, uExag: { value: this.exag }, uZ0: { value: meta.z_min },
      uSun: { value: SUN }, uSky: { value: new Color('#9fc3e0') }, uHaze: { value: new Color('#7f97aa') },
      uCam: { value: new Vector3() }, uMode: { value: 0 }, uLine: { value: 1 }, uGhost: { value: 0 },
      uFogNear: { value: 6000 }, uFogFar: { value: 24000 }, uYearFrac: { value: 1 },
    };
    this.mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms });
    this.mesh = new Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    const gu = { ...uniforms, uGhost: { value: 1 } };
    this.ghostMat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: gu, transparent: true, depthWrite: false, blending: NormalBlending });
    this.ghostMesh = new Mesh(geo, this.ghostMat);
    this.ghostMesh.frustumCulled = false;
    this.ghostMesh.renderOrder = 2;
    this.skirt = this._skirt(meta, bed);
    this.scene.add(this.mesh, this.ghostMesh, this.skirt);
    this.updateIce();
  }

  _skirt(meta, bed) {
    // flancs verticaux du bloc de relief (effet « diorama »)
    const n = meta.n, L = meta.size_m, z0 = meta.z_min, ex = this.exag;
    const base = -260;
    const pos = [], uv = [], side = [], idx = [];
    const edges = [
      (k) => [0, k, 0.55], (k) => [n - 1, k, 0.9], (k) => [k, 0, 0.7], (k) => [k, n - 1, 1.0],
    ];
    for (const e of edges) {
      const start = pos.length / 3;
      for (let k = 0; k < n; k++) {
        const [c, r, s] = e(k);
        const x = (c / (n - 1)) * L - L / 2, z = (r / (n - 1)) * L - L / 2;
        const h = (bed[r * n + c] - z0) * ex;
        pos.push(x, h, z, x, base, z);
        uv.push(0, 1, 0, 0);
        side.push(s, s);
        if (k) { const a = start + (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('side', new Float32BufferAttribute(side, 1));
    g.setIndex(idx);
    const m = new Mesh(g, new ShaderMaterial({ vertexShader: SKIRT_VERT, fragmentShader: SKIRT_FRAG, side: 2 }));
    m.frustumCulled = false;
    return m;
  }

  /** Hauteur (m) du terrain au point local (x est, y nord), glace comprise pour l'année affichée. */
  heightAt(x, y) {
    const { meta, bed } = this.data;
    const n = meta.n, L = meta.size_m;
    const c = Math.round(((x + L / 2) / L) * (n - 1));
    const r = Math.round(((L / 2 - y) / L) * (n - 1));
    const i = Math.max(0, Math.min(n - 1, r)) * n + Math.max(0, Math.min(n - 1, c));
    return bed[i] + this.iceA[i];
  }

  toWorld(x, y, z) {
    return new Vector3(x, (z - this.data.meta.z_min) * this.exag, -y);
  }

  updateIce() {
    if (!this.data) return;
    iceAt(this.data, this.year, this.scenario, this.iceA);
    this.tex.ice.needsUpdate = true;
    if (this.split != null) {
      iceAt(this.data, this.yearB, this.scenario, this.iceB);
      this.tex.iceB.needsUpdate = true;
    }
    this.invalidate();
  }

  set(opts) {
    Object.assign(this, opts);
    if ('year' in opts || 'scenario' in opts || 'yearB' in opts || 'split' in opts) this.updateIce();
    this.invalidate();
  }

  _uniforms(iceTex, year) {
    for (const m of [this.mat, this.ghostMat]) {
      const u = m.uniforms;
      u.uIce.value = iceTex;
      u.uMode.value = this.mode;
      u.uLine.value = this.line ? 1 : 0;
      u.uExag.value = this.exag;
      u.uCam.value.copy(this.camera.position);
      u.uYearFrac.value = (year - 1850) / 200;
    }
    this.ghostMesh.visible = this.ghost && year > 1860;
  }

  render() {
    if (!this.mesh) return;
    const r = this.renderer;
    const size = r.getSize(new Vector3());
    if (this.split == null) {
      r.setScissorTest(false);
      this._uniforms(this.tex.ice, this.year);
      r.render(this.scene, this.camera);
    } else {
      const sx = Math.round(size.x * this.split);
      r.setScissorTest(true);
      // gauche : année de comparaison (B), droite : année courante (A)
      r.setScissor(0, 0, sx, size.y); r.setViewport(0, 0, size.x, size.y);
      this._uniforms(this.tex.iceB, this.yearB);
      r.render(this.scene, this.camera);
      r.setScissor(sx, 0, size.x - sx, size.y);
      this._uniforms(this.tex.ice, this.year);
      r.render(this.scene, this.camera);
      r.setScissorTest(false);
    }
  }

  _loop(t) {
    requestAnimationFrame(this._loop);
    if (this.onFrame) this.onFrame(t);
    const moved = this.controls.enabled ? this.controls.update() : false;
    if (this._dirty || moved || this.continuous) {
      this._dirty = false;
      this.render();
      if (this.afterRender) this.afterRender();
    }
  }

  flyTo(target, pos, ms = 1400) {
    const c = this.controls;
    const t0 = c.target.clone(), p0 = this.camera.position.clone();
    const start = performance.now();
    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    return new Promise((res) => {
      const step = () => {
        const k = Math.min(1, (performance.now() - start) / ms);
        const e = ease(k);
        c.target.lerpVectors(t0, target, e);
        this.camera.position.lerpVectors(p0, pos, e);
        this.invalidate();
        if (k < 1 && !this._cancelFly) requestAnimationFrame(step); else res();
      };
      this._cancelFly = false;
      if (ms <= 0) { c.target.copy(target); this.camera.position.copy(pos); this.camera.lookAt(target); this.invalidate(); res(); } else step();
    });
  }
}

export function webgl2Available() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch (e) {
    return false;
  }
}
