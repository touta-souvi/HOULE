// Houle — scène 3D (Three.js, rendu physique) : océan à vagues de Gerstner, planche de surf, bateaux, déchets.
// Tout est généré par le code (aucun modèle externe). Les vagues sont calculées à l'identique sur GPU et CPU,
// ce qui permet aux objets de flotter vraiment sur la surface.
import * as THREE from '../vendor/three.module.js';

const TAU = Math.PI * 2;
const THEMES = {
  light: { deep: '#0a5f8f', shallow: '#3cc6c4', skyLow: '#eaf7ff', skyHigh: '#7fb8ff', sunCol: '#fff3d6' },
  dark: { deep: '#031b2a', shallow: '#0a5a73', skyLow: '#2a5d7a', skyHigh: '#081a2e', sunCol: '#cfe6ff' },
};
const WAVES = [[1, 0.2, 0.34, 14], [0.7, 0.7, 0.17, 8], [-0.3, 1, 0.08, 5], [0.9, -0.4, 0.04, 3]]; // dirX, dirZ, amplitude, longueur
const SPEED = 0.5;
const SUN = new THREE.Vector3(0.5, 0.55, -0.65).normalize();
export const waveY = (x, z, t) => { let y = 0; for (const [dx, dz, A, L] of WAVES) { const k = TAU / L, c = Math.sqrt(9.8 / k) * SPEED; y += A * Math.sin(k * ((dx * x + dz * z) / Math.hypot(dx, dz) - c * t)); } return y; };
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---------- Océan ----------
const VERT = `uniform float uTime; uniform vec4 uW[4]; varying vec3 vW; varying vec3 vN; varying float vH;
void main(){ vec3 p=position; vec3 n=vec3(0.,1.,0.); vec3 d3=vec3(0.);
  for(int i=0;i<4;i++){ vec2 d=normalize(uW[i].xy); float A=uW[i].z; float k=6.2831853/uW[i].w; float c=sqrt(9.8/k)*${SPEED.toFixed(2)}; float f=k*(dot(d,p.xz)-c*uTime);
    d3.x+=d.x*A*cos(f); d3.z+=d.y*A*cos(f); d3.y+=A*sin(f); n.x-=d.x*k*A*cos(f); n.z-=d.y*k*A*cos(f); n.y-=k*A*sin(f); }
  p+=d3; vH=d3.y; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; float dist=length(w.xz-cameraPosition.xz); vN=normalize(mix(normalize(n),vec3(0.,1.,0.),smoothstep(35.,90.,dist)));
  gl_Position=projectionMatrix*viewMatrix*w; }`;
const FRAG = `uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSkyLow; uniform vec3 uSkyHigh; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec2 uFade; varying vec3 vW; varying vec3 vN; varying float vH;
void main(){ vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vW); float fr=0.02+0.6*pow(1.-max(dot(N,V),0.),3.5);
  vec3 R=reflect(-V,N); vec3 sky=mix(uSkyLow*0.72,uSkyHigh,clamp(R.y*1.4,0.,1.)); vec3 body=mix(uDeep,uShallow,clamp(vH*1.4+0.45,0.,1.)); vec3 col=mix(body,sky,fr);
  vec3 H=normalize(normalize(uSunDir)+V); col+=uSunCol*pow(max(dot(N,H),0.),220.)*2.2;
  float gn=0.5+0.5*sin(vW.x*2.3+sin(vW.z*1.7)*2.)*sin(vW.z*2.9+sin(vW.x*1.3)*2.); float foam=smoothstep(0.62,0.95,vH/0.5+gn*0.18); col=mix(col,vec3(1.),foam*0.5);
  float dist=length(vW.xz-cameraPosition.xz); gl_FragColor=vec4(col,1.-smoothstep(uFade.x,uFade.y,dist));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function makeOcean() {
  const geo = new THREE.PlaneGeometry(240, 240, 220, 220); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({ transparent: true, vertexShader: VERT, fragmentShader: FRAG, uniforms: {
    uTime: { value: 0 }, uW: { value: WAVES.map((w) => new THREE.Vector4(...w)) }, uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() }, uSkyLow: { value: new THREE.Color() }, uSkyHigh: { value: new THREE.Color() },
    uSunDir: { value: SUN }, uSunCol: { value: new THREE.Color() }, uFade: { value: new THREE.Vector2(45, 110) } } });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; return m;
}
function makeEnv(renderer, th) {
  const sc = new THREE.Scene(), geo = new THREE.SphereGeometry(50, 32, 16);
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { top: { value: new THREE.Color(th.skyHigh) }, hor: { value: new THREE.Color(th.skyLow) }, bot: { value: new THREE.Color(th.deep) } },
    vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 bot; varying vec3 v; void main(){ float h=v.y; vec3 c=h>0.?mix(hor,top,pow(h,.6)):mix(hor,bot,pow(-h,.5)); gl_FragColor=vec4(c,1.); }' });
  sc.add(new THREE.Mesh(geo, mat));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(30, 28, 24) })); sun.position.copy(SUN).multiplyScalar(40); sc.add(sun);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, 0.02); pm.dispose(); geo.dispose(); mat.dispose(); return rt.texture;
}

// ---------- Géométries paramétriques (réalistes, sans modèle externe) ----------
function boardGeometry(L = 3.1, W = 0.62, T = 0.1) {
  const Nu = 64, Nv = 28, pos = [], uv = [], idx = [];
  for (let i = 0; i <= Nu; i++) {
    const u = (i / Nu) * 2 - 1, nose = u > 0, wv = (W / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), nose ? 2.1 : 2.6)), nose ? 0.62 : 0.5);
    const th = T * Math.pow(Math.max(0, 1 - u * u), 0.7) + 0.004, rock = (nose ? 0.2 : 0.07) * u * u * L * 0.12;
    for (let j = 0; j <= Nv; j++) {
      const a = (j / Nv) * TAU, c = Math.cos(a), s = Math.sin(a), z = wv * Math.sign(c) * Math.pow(Math.abs(c), 0.55);
      pos.push((u * L) / 2, rock + (s > 0 ? th * 0.55 * Math.pow(s, 0.85) : th * 0.45 * s * (0.85 + 0.15 * Math.abs(c))), z); uv.push(i / Nu, j / Nv);
    }
  }
  for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) { const a = i * (Nv + 1) + j, b = a + Nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function boardTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#0a4fd6'; g.fillRect(0, 0, 1024, 256);
  [[0.56, 0.7, '#f5f2e9'], [0.72, 0.77, '#00c2b8'], [0.14, 0.2, '#f5f2e9']].forEach(([a, b, col]) => { g.fillStyle = col; g.fillRect(a * 1024, 0, (b - a) * 1024, 256); });
  g.fillStyle = 'rgba(245,242,233,.7)'; g.fillRect(0, 63, 1024, 2); g.fillRect(0, 191, 1024, 2);
  g.fillStyle = '#e8412b'; g.beginPath(); g.arc(0.82 * 1024, 64, 14, 0, TAU); g.fill();
  g.fillStyle = '#f5f2e9'; g.font = '800 46px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(0.4 * 1024, 64); g.scale(1, -1); g.fillText('HOULE', 0, 0); g.restore();
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const P = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2, ...o });
function surfboard() {
  const g = new THREE.Group(), L = 3.1;
  g.add(new THREE.Mesh(boardGeometry(L), new THREE.MeshPhysicalMaterial({ map: boardTexture(), roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide })));
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.quadraticCurveTo(0.04, -0.1, 0.17, -0.21); fin.quadraticCurveTo(0.15, -0.1, 0.22, 0); fin.lineTo(0, 0);
  const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.014, bevelEnabled: false }), fm = P('#0b1d26', { roughness: 0.3, side: THREE.DoubleSide });
  [[-0.42, 0, 0], [-0.34, 0.19, 0.06], [-0.34, -0.19, -0.06]].forEach(([x, z, r]) => { const f = new THREE.Mesh(fg, fm); f.position.set(x * L, -0.03, z - 0.007); f.rotation.y = r; g.add(f); });
  return g;
}
function hullGeo({ L, W, D, S = 0.12, bowP = 1.8, sternW = 0.8 }) {
  const Nu = 44, Nv = 16, pos = [], idx = [];
  for (let i = 0; i <= Nu; i++) {
    const u = (i / Nu) * 2 - 1, w = u > 0 ? (W / 2) * Math.pow(1 - Math.pow(u, bowP), 0.65) : (W / 2) * (sternW + (1 - sternW) * Math.sqrt(Math.max(0, 1 - Math.pow(-u, 2.4)))), sheer = S * Math.pow(u * 0.5 + 0.5, 3), d = D * (1 - 0.45 * Math.pow(Math.abs(u), 1.6));
    for (let j = 0; j <= Nv; j++) { const a = (j / Nv) * Math.PI; pos.push((u * L) / 2, sheer - d * Math.pow(Math.sin(a), 0.8), w * Math.cos(a)); }
  }
  for (let i = 0; i < Nu; i++) for (let j = 0; j < Nv; j++) { const a = i * (Nv + 1) + j, b = a + Nv + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function deckGeo({ L, W, S = 0.12, bowP = 1.8, sternW = 0.8 }) {
  const Nu = 44, pos = [], idx = [];
  for (let i = 0; i <= Nu; i++) { const u = (i / Nu) * 2 - 1, w = u > 0 ? (W / 2) * Math.pow(1 - Math.pow(u, bowP), 0.65) : (W / 2) * (sternW + (1 - sternW) * Math.sqrt(Math.max(0, 1 - Math.pow(-u, 2.4)))), y = S * Math.pow(u * 0.5 + 0.5, 3) + 0.004; pos.push((u * L) / 2, y, w, (u * L) / 2, y, -w); }
  for (let i = 0; i < Nu; i++) { const l = i * 2, l1 = l + 2; idx.push(l, l1, l + 1, l + 1, l1, l1 + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const hullPair = (o, hull, deck, g) => { const h = new THREE.Mesh(hullGeo(o), P(hull)), d = new THREE.Mesh(deckGeo(o), P(deck, { roughness: 0.7, clearcoat: 0 })); h.position.y = d.position.y = o.D * 0.5; g.add(h, d); };
const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
const cyl = (r, h, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), mat); m.position.set(x, y, z); return m; };
function sail(p0, p1, p2, bulge, color) {
  const g = new THREE.PlaneGeometry(1, 1, 14, 14), pa = g.attributes.position, uv = g.attributes.uv, a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1), c = new THREE.Vector3(...p2);
  for (let i = 0; i < pa.count; i++) { const u = uv.getX(i), v = uv.getY(i), q = a.clone().add(b.clone().sub(a).multiplyScalar(u)).add(c.clone().sub(a).multiplyScalar(v * (1 - u))); pa.setXYZ(i, q.x, q.y, q.z + bulge * Math.sin(Math.PI * v) * (1 - u)); }
  g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide }));
}
function sailboat() {
  const g = new THREE.Group(), o = { L: 2.4, W: 0.52, D: 0.34, S: 0.14 }; hullPair(o, '#f7f9f8', '#c49a6c', g);
  const steel = P('#cfd6da', { metalness: 0.8, roughness: 0.3 });
  g.add(cyl(0.02, 2.9, steel, 0.15, 1.6, 0), cyl(0.014, 1.25, steel, -0.5, 0.52, 0), sail([0.15, 0.5, 0], [0.15, 2.95, 0], [-1.1, 0.52, 0], 0.14, '#fbfaf5'), sail([0.2, 0.46, 0], [0.2, 2.7, 0], [1.15, 0.3, 0], 0.1, '#e8412b'));
  g.children[3].rotation.z = Math.PI / 2; return g;
}
function fishingBoat() {
  const g = new THREE.Group(), o = { L: 2.7, W: 0.76, D: 0.46, S: 0.16 }; hullPair(o, '#16407f', '#e9edee', g);
  const white = P('#f2f5f6'), dark = P('#10202a', { roughness: 0.1 }), coral = P('#e8412b');
  g.add(box(0.64, 0.5, 0.5, white, -0.3, 0.58, 0), box(0.02, 0.18, 0.42, dark, 0.03, 0.64, 0), box(0.74, 0.05, 0.6, coral, -0.3, 0.86, 0), cyl(0.02, 1.5, P('#cfd6da', { metalness: 0.8 }), 0.45, 1.0, 0));
  [0.2, -0.2].forEach((z) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), coral); s.position.set(-1.0, 0.36, z); g.add(s); }); return g;
}
function speedboat() {
  const g = new THREE.Group(), o = { L: 2.1, W: 0.64, D: 0.3, S: 0.12, bowP: 1.5 }; hullPair(o, '#ffffff', '#dfe6e8', g);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#9fd8e8', transparent: true, opacity: 0.38, roughness: 0, metalness: 0.1 }), dark = P('#1c2b33');
  const ws = box(0.04, 0.26, 0.46, glass, 0.1, 0.42, 0); ws.rotation.z = -0.5;
  g.add(ws, box(0.3, 0.12, 0.4, dark, -0.45, 0.3, 0), box(0.22, 0.22, 0.34, P('#00a99f'), 0.02, 0.33, 0), box(0.18, 0.42, 0.22, P('#222a2e'), -1.02, 0.28, 0)); return g;
}
function bottle() {
  const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: '#9bd3e8', transparent: true, opacity: 0.78, roughness: 0.08, clearcoat: 1 });
  g.add(cyl(0.05, 0.2, m, 0, 0, 0), cyl(0.022, 0.07, m, 0, 0.135, 0), cyl(0.026, 0.025, P('#e8412b'), 0, 0.18, 0)); g.rotation.z = Math.PI / 2; const w = new THREE.Group(); w.add(g); return w;
}
function blobShadow() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(4,30,45,.5)'); gr.addColorStop(1, 'rgba(4,30,45,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m;
}
// Fait flotter un objet : hauteur et inclinaison issues de la vague réelle sous lui
function floatOn(o, x, z, t, yaw, lift = 0, k = 1) {
  const e = 0.6, sx = (waveY(x + e, z, t) - waveY(x - e, z, t)) / (2 * e), sz = (waveY(x, z + e, t) - waveY(x, z - e, t)) / (2 * e);
  o.rotation.order = 'YXZ'; o.position.set(x, waveY(x, z, t) + lift, z); o.rotation.y = yaw;
  o.rotation.z = Math.atan(sx * Math.cos(yaw) - sz * Math.sin(yaw)) * k; o.rotation.x = -Math.atan(sx * Math.sin(yaw) + sz * Math.cos(yaw)) * k;
}

// ---------- Scène ----------
export function mountScene(canvas, { mode = 'hero', seed = 'houle' } = {}) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return null; }
  renderer.setClearColor(0x000000, 0); renderer.toneMapping = THREE.ACESFilmicToneMapping; let dpr = Math.min(devicePixelRatio || 1, 1.5); renderer.setPixelRatio(dpr);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(mode === 'hero' ? 38 : 42, 1, 0.1, 400), ocean = makeOcean(), world = new THREE.Group();
  scene.add(ocean, world);
  const sunLight = new THREE.DirectionalLight('#fff4e0', 2.6); sunLight.position.copy(SUN).multiplyScalar(30); scene.add(sunLight, new THREE.HemisphereLight('#bfe3ff', '#0b4a66', 0.7));
  const dark = matchMedia('(prefers-color-scheme: dark)'), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function theme() {
    const th = dark.matches ? THEMES.dark : THEMES.light, u = ocean.material.uniforms;
    u.uDeep.value.set(th.deep); u.uShallow.value.set(th.shallow); u.uSkyLow.value.set(th.skyLow); u.uSkyHigh.value.set(th.skyHigh); u.uSunCol.value.set(th.sunCol);
    scene.environment?.dispose?.(); scene.environment = makeEnv(renderer, th); renderer.toneMappingExposure = dark.matches ? 0.85 : 0.95; sunLight.intensity = dark.matches ? 1.4 : 2.6;
  }
  theme(); dark.addEventListener('change', () => { theme(); frame(); });

  const floaters = [], rnd = rng(hash(seed)); let board, boardInner, shadow, W = 1, H = 1, aspect = 1, vis = true, running = false, t0 = performance.now(), tt = 0, yaw = -0.5, pitch = 0.3, vyaw = 0.004, drag = null, px = 0, py = 0;
  const addFloater = (obj, x, z, o = {}) => { obj.userData = { x, z, yaw: o.yaw ?? rnd() * TAU, lift: o.lift ?? 0.05, k: o.k ?? 1, orbit: o.orbit, ph: rnd() * 6 }; world.add(obj); floaters.push(obj); return obj; };

  function buildHero() {
    boardInner = surfboard(); boardInner.scale.setScalar(1.45); board = new THREE.Group(); board.add(boardInner); world.add(board); shadow = blobShadow(); world.add(shadow);
    const s1 = sailboat(); s1.scale.setScalar(2.1); addFloater(s1, 6, -30, { yaw: 0.2, lift: 0.3 });
    const s2 = fishingBoat(); s2.scale.setScalar(2.4); addFloater(s2, -3, -42, { yaw: 3.0, lift: 0.3 });
    const s3 = speedboat(); s3.scale.setScalar(1.9); addFloater(s3, 14, -24, { yaw: 1.2, lift: 0.2 });
  }
  function setTraffic(tr = {}) { // mode « spot » : fréquentation réelle du spot
    floaters.splice(0).forEach((o) => world.remove(o)); const r = rng(hash(seed + JSON.stringify(tr)));
    const spread = (r0, r1) => { let best = [0, 0], bd = -1; for (let k = 0; k < 14; k++) { const a = r() * TAU, rr = r0 + r() * (r1 - r0), p = [Math.cos(a) * rr, Math.sin(a) * rr * 0.75 - 1], d = Math.min(99, ...world.children.filter((o) => o.userData?.ph !== undefined).map((o) => Math.hypot(o.userData.x - p[0], o.userData.z - p[1]))); if (d > bd) { bd = d; best = p; } if (d > 2) break; } return best; };
    const many = (n, cap, make, r0, r1, o = {}) => { for (let i = 0; i < Math.min(n, cap); i++) { const [x, z] = spread(r0, r1); const obj = make(); addFloater(obj, x, z, { ...o, orbit: o.orbit ? { r: Math.hypot(x, z), a: Math.atan2(z, x), sp: (0.02 + r() * 0.03) * (r() < 0.5 ? 1 : -1) } : undefined }); } };
    many(tr.waterUsers || 0, 8, () => { const b = surfboard(); b.scale.setScalar(1.0); return b; }, 1.5, 5);
    many(tr.boatsSail || 0, 3, sailboat, 6.5, 10, { orbit: true, lift: 0.1 }); many(tr.boatsFishing || 0, 3, fishingBoat, 6.5, 10, { orbit: true, lift: 0.12 }); many(tr.boatsLeisure || 0, 3, speedboat, 6, 10, { orbit: true, lift: 0.08 });
    many(tr.litter || 0, 8, bottle, 2, 6.5, { lift: 0.02, k: 0.6 });
  }
  if (mode === 'hero') buildHero(); else setTraffic({});

  function layout() {
    if (mode === 'hero') { camera.position.set(px * 0.6, 2.5, 12); camera.lookAt(px * 0.6, 3.05, 0); }
    else { const a = tt * 0.05; camera.position.set(Math.sin(a) * 12, 3.2, Math.cos(a) * 12); camera.lookAt(0, 0.7, -1); }
  }
  function resize() { const r = canvas.getBoundingClientRect(); W = Math.max(2, r.width); H = Math.max(2, r.height); aspect = W / H; renderer.setSize(W, H, false); camera.aspect = aspect; camera.updateProjectionMatrix(); frame(); }
  function frame() {
    ocean.material.uniforms.uTime.value = tt; layout();
    if (board) {
      const bx = aspect > 1.15 ? Math.min(4.3, 1.95 * aspect) : 0, by = aspect > 1.15 ? 3.6 : 5.2, bob = Math.sin(tt * 0.9) * 0.08;
      board.position.set(bx, by + bob, 0); board.rotation.set(0, yaw, 0); boardInner.rotation.set(1.1 + Math.sin(tt * 0.6) * 0.05, 0, pitch);
      shadow.position.set(bx, waveY(bx, 0, tt) + 0.04, 0); shadow.scale.set(5.4, 2.0, 1); shadow.material.opacity = 0.75;
    }
    for (const o of floaters) { const d = o.userData; let x = d.x, z = d.z, yw = d.yaw;
      if (d.orbit) { const a = d.orbit.a + tt * d.orbit.sp; x = Math.cos(a) * d.orbit.r; z = Math.sin(a) * d.orbit.r * 0.75 - 1; yw = -a * 0.75 + (d.orbit.sp > 0 ? Math.PI : 0); }
      else { x += Math.sin(tt * 0.1 + d.ph) * 0.4; z += Math.cos(tt * 0.08 + d.ph) * 0.3; }
      floatOn(o, x, z, tt, yw, d.lift, d.k); }
    renderer.render(scene, camera);
  }
  let slow = 0, n = 0;
  function loop() { if (!vis || document.hidden) { running = false; return; } const now = performance.now(), dt = now - t0; tt += dt / 1000; t0 = now;
    if (dt > 34) slow++; if (++n >= 40) { if (slow > 24 && dpr > 0.6) { dpr = Math.max(0.6, dpr * 0.75); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); } slow = n = 0; } if (mode === 'hero' && !drag) yaw += vyaw; frame(); requestAnimationFrame(loop); }
  const start = () => { if (calm()) { frame(); return; } if (!running && vis) { running = true; t0 = performance.now(); requestAnimationFrame(loop); } };
  new IntersectionObserver((es) => { vis = es[0].isIntersecting; start(); }).observe(canvas); document.addEventListener('visibilitychange', start);
  new ResizeObserver(resize).observe(canvas);
  if (mode === 'hero') { // glisser pour faire tourner la planche, parallaxe douce au survol
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; });
    canvas.addEventListener('pointermove', (e) => { px = (e.clientX / innerWidth - 0.5) * 1.2; if (drag) { yaw += (e.clientX - drag.x) * 0.012; pitch = Math.max(-0.2, Math.min(0.7, pitch + (e.clientY - drag.y) * 0.004)); drag = { x: e.clientX, y: e.clientY }; vyaw = 0.004; } if (calm()) frame(); });
    const end = () => { drag = null; canvas.style.cursor = 'grab'; }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.style.cursor = 'grab';
  }
  resize(); start();
  return { setTraffic, frame, renderer };
}
