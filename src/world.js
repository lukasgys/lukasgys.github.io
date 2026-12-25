import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight, Mesh, Group, BufferGeometry, InstancedBufferGeometry, InstancedBufferAttribute, Float32BufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, CircleGeometry, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, ConeGeometry, PlaneGeometry, InstancedMesh, Object3D, Vector2, Vector3,
  Points, PointsMaterial, AdditiveBlending, CustomBlending, OneFactor, ZeroFactor, BackSide, DoubleSide, CanvasTexture, TextureLoader, SRGBColorSpace, RepeatWrapping, EquirectangularReflectionMapping, PMREMGenerator, ACESFilmicToneMapping, PCFShadowMap, MathUtils,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { points, point, nearest, clear, wrap, N, STEP, WIDTH } from './track.js';

const C = { night: '#0a1128', haze: '#0e1630', red: '#c8102e', yellow: '#f7b500', navy: '#0d1a3a', white: '#e8ebf2', steel: '#8d949f' };
const { lerp, clamp, damp } = MathUtils;
const ease = (t) => t * t * (3 - 2 * t);
const START = 40, PLACES = [90, 150, 330, 500, 640, 800], SIZE = 2.05, half = WIDTH / 2;
const mat = (color, roughness = 0.7, metalness = 0, extra) => new MeshStandardMaterial({ color, roughness, metalness, ...extra });

function box(w, h, d, material, x = 0, y = 0, z = 0) { const m = new Mesh(new BoxGeometry(w, h, d), material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
function rod(r, h, material, x = 0, y = 0, z = 0) { const m = new Mesh(new CylinderGeometry(r, r, h, 16), material); m.position.set(x, y, z); m.castShadow = true; return m; }
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
function canvas(w, h, draw, color = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new CanvasTexture(c); if (color) t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; }

/** Ruis die naadloos herhaalt, voor asfalt en gras. */
function grain(size, layers, seed) {
  const random = rng(seed), out = new Float32Array(size * size);
  for (const [cells, amount] of layers) {
    const g = Float32Array.from({ length: cells * cells }, random), k = cells / size;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x * k, v = y * k, x0 = Math.floor(u), y0 = Math.floor(v), a = ease(u - x0), b = ease(v - y0), x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
      out[y * size + x] += amount * (lerp(lerp(g[y0 * cells + x0], g[y0 * cells + x1], a), lerp(g[y1 * cells + x0], g[y1 * cells + x1], a), b) - 0.5);
    }
  }
  return out;
}
function texture(size, values, paint, color) {
  const t = canvas(size, size, (g) => { const d = g.createImageData(size, size); for (let i = 0; i < size * size; i++) { const [r, gr, b] = paint(values[i], i % size, Math.floor(i / size)); d.data.set([r, gr, b, 255], i * 4); } g.putImageData(d, 0, 0); }, color);
  t.wrapS = t.wrapT = RepeatWrapping; return t;
}

/** Een strook langs de baan met meerdere kolommen; `cols(p)` geeft de afstanden tot de middellijn. */
function ribbon(cols, y, paint, material, keep = () => true) {
  const pos = [], col = [], uv = [], index = [], n = cols(points[0]).length, c = new Color();
  for (let i = 0; i <= N; i++) {
    const p = point(i), list = cols(p).sort((a, b) => a - b);
    list.forEach((s, k) => { pos.push(p.x + p.nx * s, y, p.z + p.nz * s); c.set(paint(i, s, p)); col.push(c.r, c.g, c.b); uv.push((i * STEP) / 5, s / 5); });
    if (i < N && keep(p, i)) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + n; index.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(index);
  material.vertexColors = true; material.side = DoubleSide; const m = new Mesh(g, material); m.receiveShadow = true; return m;
}

// Lichtmasten langs de baan. Elke mast maakt een plas licht op de grond.
const MASTS = [];
for (let i = 0; i < 16; i++) { const at = Math.round((i + 0.35) * (N / 16)), p = point(at), side = p.bend > 0 ? -1 : 1; for (const s of [side, -side]) { const x = p.x + p.nx * s * (half + 5), z = p.z + p.nz * s * (half + 5); if (clear(x, z) > half + 3.4 && MASTS.length < 14) { MASTS.push({ x, z, tx: p.x, tz: p.z }); break; } } }
const pool = (x, z) => Math.min(1.25, MASTS.reduce((sum, m) => sum + Math.exp(-((x - lerp(m.x, m.tx, 0.7)) ** 2 + (z - lerp(m.z, m.tz, 0.7)) ** 2) / 330), 0));
const spots = MASTS.map((m) => new Vector2(lerp(m.x, m.tx, 0.7), lerp(m.z, m.tz, 0.7)));
/** Grond en asfalt worden enkel helder waar een mast schijnt. */
function lit(material, low = 0.16) {
  material.onBeforeCompile = (s) => {
    s.uniforms.masts = { value: spots };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFloor;').replace('#include <project_vertex>', '#include <project_vertex>\nvFloor = (modelMatrix * vec4(transformed, 1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vFloor; uniform vec2 masts[${spots.length}];`)
      .replace('#include <opaque_fragment>', `float pl = 0.; for (int i = 0; i < ${spots.length}; i++) { vec2 d = vFloor - masts[i]; pl += exp(-dot(d, d) / 330.); } outgoingLight *= mix(vec3(.82, .9, 1.08) * ${low.toFixed(2)}, vec3(1.08, 1., .9), min(pl, 1.25));\n#include <opaque_fragment>`);
  };
  return material;
}

/** Avondlucht met een laatste gloed, wolken en de lichtjes van de stad aan de horizon. */
function buildSky() {
  const W = 2048, H = 1024, random = rng(5), noise = grain(256, [[4, 1], [8, 0.6], [16, 0.35], [32, 0.2], [64, 0.1]], 9);
  const t = canvas(W, H, (g) => {
    const f = g.createLinearGradient(0, 0, 0, H * 0.53); f.addColorStop(0, '#040816'); f.addColorStop(0.55, '#0a1330'); f.addColorStop(0.82, '#142048'); f.addColorStop(0.95, '#202a55'); f.addColorStop(1, '#3a3558'); g.fillStyle = f; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(220,230,255,${random() * 0.55})`; const s = random() < 0.06 ? 2 : 1; g.fillRect(random() * W, random() ** 1.5 * H * 0.4, s, s); }
    for (const [x, r, c] of [[430, 560, '235,110,60'], [430 + W, 560, '235,110,60'], [1500, 380, '225,130,90']]) { const q = g.createRadialGradient(x, H * 0.52, 0, x, H * 0.52, r); q.addColorStop(0, `rgba(${c},.42)`); q.addColorStop(1, `rgba(${c},0)`); g.save(); g.translate(0, H * 0.52 * 0.72); g.scale(1, 0.28); g.fillStyle = q; g.fillRect(0, 0, W, H); g.restore(); }
    const c = document.createElement('canvas'); c.width = c.height = 256; const cg = c.getContext('2d'), d = cg.createImageData(256, 256); noise.forEach((v, i) => d.data.set([70, 74, 118, clamp((v - 0.05) * 330, 0, 120)], i * 4)); cg.putImageData(d, 0, 0); g.imageSmoothingQuality = 'high'; for (let k = 0; k < 2; k++) g.drawImage(c, k * W / 2, H * 0.12, W / 2, H * 0.36);
    // Bomenrij en lichtjes op de horizon
    g.fillStyle = '#070c1c'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 3) g.lineTo(x, H * 0.5 - 5 - Math.abs(noise[(x >> 2) % 256 + 256 * 40]) * 34 - random() * 4); g.lineTo(W, H); g.fill();
    for (let i = 0; i < 190; i++) { g.fillStyle = `rgba(255,${180 + random() * 50},${110 + random() * 60},${0.25 + random() * 0.7})`; g.fillRect(random() * W, H * 0.5 - 3 - random() * 6, 1.6, 1.6); }
  });
  t.mapping = EquirectangularReflectionMapping; return t;
}
/** Wat je in de lak weerspiegeld ziet: de lucht en een rij schijnwerpers. */
function reflections(renderer, sky) {
  const s = new Scene(), dome = new Mesh(new SphereGeometry(50, 32, 16), new MeshBasicMaterial({ map: sky, side: BackSide })), gen = new PMREMGenerator(renderer); s.add(dome);
  const floor = new Mesh(new CircleGeometry(49, 24), new MeshBasicMaterial({ color: '#0c0f16' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1; s.add(floor);
  for (let i = 0; i < 9; i++) { const a = i * 0.698, l = new Mesh(new PlaneGeometry(i % 3 ? 5 : 9, 2.2), new MeshBasicMaterial({ color: new Color(i % 2 ? '#fff0d8' : '#dfe9ff').multiplyScalar(i % 3 ? 11 : 17), side: DoubleSide })); l.position.set(Math.cos(a) * 24, 11 + (i % 3) * 4, Math.sin(a) * 24); l.lookAt(0, 0, 0); s.add(l); }
  const out = gen.fromScene(s, 0.015).texture; gen.dispose(); return out;
}

/** De atleet aan de rekstok, in meter. Schouders en lichaamshoek bepalen alles, de ellebogen volgen vanzelf. */
function buildAthlete(parts) {
  const g = new Group(), steel = mat('#c9ced6', 0.4, 0.6), BAR = 2.45, UPPER = 0.285, FORE = 0.255, REACH = FORE + 0.075;
  for (const x of [-0.85, 0.85]) g.add(rod(0.038, BAR + 0.04, steel, x, BAR / 2, 0));
  const bar = rod(0.017, 1.7, mat('#c9ced6', 0.25, 1), 0, BAR, 0); bar.rotation.z = Math.PI / 2; g.add(bar, box(2.7, 0.05, 2.2, mat('#14161c', 0.95), 0, 0.025, 0.1));
  const body = parts.atleet; g.add(body); const arms = [-1, 1].map((s) => [parts.bovenarm, parts.onderarm].map((m) => { const c = m.clone(); if (s < 0) c.scale.x *= -1; g.add(c); return { m: c, s }; }));
  const up = new Vector3(0, 1, 0), put = (m, a, b, L) => { const d = b.clone().sub(a).normalize(); m.position.copy(a).addScaledVector(d, L / 2); m.quaternion.setFromUnitVectors(up, d); };
  const key = [[0, 0.6, 0], [1.1, 0.17, 0.1], [2.3, 0.6, 0], [3.4, 0.17, 0.1], [4.6, 0.6, 0], [6, 0.44, 1.5], [8.2, 0.44, 1.5], [9.4, 0.6, 0]];
  return { g, move(time) {
    const t = time % 9.4; let i = 0; while (key[i + 1][0] < t) i++;
    const [t0, d0, a0] = key[i], [t1, d1, a1] = key[i + 1], k = ease((t - t0) / (t1 - t0)), lean = lerp(a0, a1, k), back = Math.sin(lean) * 0.42, sy = BAR - (a0 || a1 > 1 ? Math.max(lerp(d0, d1, k), Math.sqrt(Math.max(0, 0.6 ** 2 - back ** 2)) * (a0 > 1 || a1 > 1 ? 1 : 0)) : lerp(d0, d1, k));
    body.position.set(0, sy, -back); body.rotation.x = -lean;
    for (const [upper, fore] of arms) {
      const s = upper.s, hand = new Vector3(s * 0.25, BAR, 0), sh = new Vector3(s * 0.168, sy, -back), v = hand.clone().sub(sh), d = Math.min(UPPER + REACH - 0.001, v.length()), along = (UPPER ** 2 - REACH ** 2 + d * d) / (2 * d), out = Math.sqrt(Math.max(0, UPPER ** 2 - along ** 2));
      v.normalize(); const side = new Vector3(s * 0.8, -0.1, -0.6); side.addScaledVector(v, -side.dot(v)).normalize(); const el = sh.clone().addScaledVector(v, along).addScaledVector(side, out); put(upper.m, sh, el, UPPER); put(fore.m, el, hand, FORE);
    }
  } };
}

/** De Sint-Romboutstoren van Mechelen, 's avonds van onderaan verlicht. */
function buildTower() {
  const glow = canvas(4, 128, (g) => { const f = g.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, '#3a2a1c'); f.addColorStop(0.5, '#8a5f33'); f.addColorStop(1, '#ffc070'); g.fillStyle = f; g.fillRect(0, 0, 4, 128); });
  const g = new Group(), stone = mat('#8f8374', 0.95, 0, { emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 0.55 }), shade = mat('#7d7264', 0.95, 0, { emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 0.38 }), dark = mat('#0c0d14', 0.9), roof = mat('#20242f', 0.8);
  g.add(box(11, 46, 11, stone, 0, 23, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) { g.add(box(2.4, 47.5, 2.4, shade, x * 5.6, 23.7, z * 5.6)); const pin = new Mesh(new ConeGeometry(0.9, 3.8, 6), shade); pin.position.set(x * 5.6, 49.2, z * 5.6); g.add(pin); }
  for (let side = 0; side < 4; side++) {
    const f = new Group(); for (const [y, h] of [[37, 13], [21, 12], [8.5, 8]]) for (const x of [-1.9, 1.9]) { f.add(box(1.7, h, 0.3, dark, x, y, 5.45)); for (let k = -1; k < 2; k++) f.add(box(0.14, h, 0.2, shade, x + k * 0.5, y, 5.66)); const arch = new Mesh(new CircleGeometry(0.85, 16, 0, Math.PI), dark); arch.position.set(x, y + h / 2, 5.61); f.add(arch); }
    for (const x of [-3.6, 0, 3.6]) f.add(box(0.5, 46, 0.7, shade, x, 23, 5.6)); for (const y of [14.4, 29.2, 45.6]) f.add(box(11.6, 0.6, 1, shade, 0, y, 5.5));
    f.rotation.y = side * Math.PI / 2; g.add(f);
  }
  g.add(box(9, 15, 30, shade, 0, 7.5, -20)); const top = new Mesh(new CylinderGeometry(6.6, 6.6, 30, 3), roof); top.rotation.set(Math.PI / 2, Math.PI, 0); top.scale.set(1, 1, 0.9); top.position.set(0, 17.6, -20); g.add(top);
  return g;
}

/** Bomen: gerenderde beelden die naar de camera draaien, van opzij of van boven. */
function buildTrees(map, list) {
  const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), SIZES = [16.5, 19, 16.3]; g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = list.length;
  g.setAttribute('at', new InstancedBufferAttribute(new Float32Array(list.flatMap((t) => [t.x, t.z, SIZES[t.kind] * t.size, t.kind])), 4)); g.setAttribute('shine', new InstancedBufferAttribute(new Float32Array(list.map((t) => t.shine)), 1));
  const m = new ShaderMaterial({ uniforms: { map: { value: map }, top: { value: 0 }, haze: { value: new Color(C.haze) }, far: { value: new Vector2(60, 300) } }, alphaToCoverage: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    vertexShader: `attribute vec4 at; attribute float shine; uniform float top; varying vec2 vA, vB; varying float vS, vD;
void main() { vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); r = normalize(mix(vec3(r.x, 0., r.z), r, top)); u = normalize(mix(vec3(0., 1., 0.), u, top));
 vec3 w = vec3(at.x, mix(at.z * .5 - .1, at.z * .55, top), at.y) + (r * position.x + u * position.y) * at.z; vec4 v = viewMatrix * vec4(w, 1.); vD = -v.z; vS = shine; vA = vec2((uv.x + at.w) / 3., .5 + uv.y * .5); vB = vec2((uv.x + at.w) / 3., uv.y * .5); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D map; uniform float top; uniform vec3 haze; uniform vec2 far; varying vec2 vA, vB; varying float vS, vD;
void main() { vec4 c = mix(texture2D(map, vA), texture2D(map, vB), step(.5, top)); float a = c.a; a = (a - .45) / max(fwidth(a), .0001) + .5; if (a < .01) discard; vec3 k = c.rgb * mix(vec3(.10, .14, .24), vec3(1.25, 1.12, .85), vS); k = mix(k, haze, smoothstep(far.x, far.y, vD)); gl_FragColor = vec4(k, clamp(a, 0., 1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

export async function createWorld(el, { reduced = false, images = [], base = '', onLap = () => {}, onLights = () => {} } = {}) {
  const renderer = new WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' }), small = Math.min(innerWidth, innerHeight) < 600, loader = new TextureLoader(), gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);
  const [model3d, leaves] = await Promise.all([gltf.loadAsync(`${base}assets/kart.glb`), loader.loadAsync(`${base}images/bomen.webp`)]); leaves.colorSpace = SRGBColorSpace; leaves.anisotropy = 4;
  model3d.scene.traverse((o) => { if (o.isMesh && o.material.name === 'uitlaat') o.visible = false; }); // elektrische kart
  const part = {}; model3d.scene.traverse((o) => { if (o.name) part[o.name] = o; if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material.envMapIntensity = 1; if (o.material.map) { o.material.vertexColors = false; o.material.map.anisotropy = 8; o.material.depthWrite = false; o.material.polygonOffset = true; o.material.polygonOffsetFactor = -8; o.material.polygonOffsetUnits = -300; o.castShadow = false; } } });
  // De compressie verschuift het nulpunt van elk onderdeel: hier zet ik de draaipunten weer juist
  const pivot = (name, x, y, z) => { const o = part[name], g = new Group(); g.position.set(x, y, z); o.position.sub(g.position); g.add(o); part[name] = g; };
  for (const n of ['atleet', 'bovenarm', 'onderarm']) pivot(n, 0, 0, 0);
  pivot('hoofd', 0, 0.7, -0.385); pivot('stuur', 0, 0.485, 0.115); pivot('rear', 0, 0.14, -0.525);
  for (const n of ['wiel_vl', 'wiel_vr']) pivot(n, Math.sign(part[n].position.x) * 0.535, 0.128, 0.525);
  for (const n of ['wiel_al', 'wiel_ar']) pivot(n, Math.sign(part[n].position.x) * 0.565, 0.139, -0.525);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.55;
  const scene = new Scene(), camera = new PerspectiveCamera(38, 1, 0.5, 700), sky = buildSky(); scene.fog = new Fog(C.haze, 60, 300); scene.background = sky; scene.backgroundIntensity = 0.9; scene.environment = reflections(renderer, sky); scene.environmentIntensity = 0.55;
  scene.add(new HemisphereLight('#5f78b8', '#1a1a16', 0.5));
  const sun = new DirectionalLight('#fff1dc', 3.4); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.5; scene.add(sun, sun.target);
  const rim = new DirectionalLight('#9db8ff', 0.9); scene.add(rim, rim.target);

  // Gras en asfalt
  const rough = grain(512, [[256, 0.7], [128, 0.5], [32, 0.25], [6, 0.35]], 3), blades = grain(512, [[256, 0.8], [96, 0.5], [24, 0.4], [5, 0.5]], 8);
  const turf = texture(512, blades, (v) => [54 + v * 60, 70 + v * 70, 34 + v * 34], true), turfBump = texture(512, blades, (v) => [128 + v * 120, 128 + v * 120, 128 + v * 120], false), tar = texture(512, rough, (v) => { const k = 118 + v * 105; return [k, k * 1.01, k * 1.04]; }, true), tarBump = texture(512, rough, (v) => [128 + v * 160, 128 + v * 160, 128 + v * 160], false);
  for (const t of [turf, turfBump]) t.repeat.set(110, 110);
  const ground = new Mesh(new CircleGeometry(420, 48), lit(mat('#ffffff', 1, 0, { map: turf, bumpMap: turfBump, bumpScale: 3 }))); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; ground.receiveShadow = true; scene.add(ground);
  const tight = (p) => Math.abs(p.bend) > 0.028, asphalt = () => lit(mat('#ffffff', 0.86, 0, { map: tar, bumpMap: tarBump, bumpScale: 1.2 })), shade = new Color(), flatten = (s) => Math.sign(s) || 1;
  // De rijlijn is donkerder: daar ligt het rubber
  const across = Array.from({ length: 13 }, (_, k) => (k / 12 - 0.5) * WIDTH);
  scene.add(
    ribbon(() => [-half - 1.6, 0, half + 1.6], -0.02, () => '#4d5058', asphalt()),
    ribbon(() => across, 0.02, (i, s, p) => shade.set('#565a63').multiplyScalar(1 - 0.5 * Math.exp(-((s - p.line) ** 2) / 1.7) * (0.75 + Math.min(0.25, Math.abs(p.bend) * 4))), asphalt()),
    ...[-1, 1].map((q) => ribbon(() => [q * (half - 0.34), q * (half - 0.1)], 0.035, () => '#cfd3da', lit(mat('#ffffff', 0.6)))),
    ...[1, -1].map((q) => ribbon((p) => [0, 0.5, 1.15].map((d) => q * flatten(p.bend) * (half - 0.05 + d)), 0.06, (i) => (Math.floor(i / 5) % 2 ? C.red : '#d9dce2'), lit(mat('#ffffff', 0.55, 0, { bumpMap: tarBump })), (p) => (q > 0 ? tight(p) : Math.abs(p.bend) > 0.05))),
  );
  // Vangrail aan de buitenkant
  const rail = [], railAt = half + 4.7;
  for (const q of [-1, 1]) for (let i = 0; i < N; i += 6) { const a = point(i), b = point(i + 6), A = [a.x + a.nx * q * railAt, a.z + a.nz * q * railAt], B = [b.x + b.nx * q * railAt, b.z + b.nz * q * railAt]; if (clear(...A) > railAt - 0.6 && clear(...B) > railAt - 0.6 && !(q * a.bend > 0.05)) rail.push([A, B]); }
  const beam = new InstancedMesh(new BoxGeometry(1, 0.34, 0.07), mat('#9aa1ad', 0.38, 0.85), rail.length * 2), stake = new InstancedMesh(new BoxGeometry(0.1, 1.1, 0.12), mat('#5d636d', 0.5, 0.8), rail.length), dummy = new Object3D();
  rail.forEach(([a, b], i) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); dummy.rotation.set(0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0); for (const [k, y] of [[0, 0.82], [1, 0.42]]) { dummy.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2); dummy.scale.set(L + 0.05, 1, 1); dummy.updateMatrix(); beam.setMatrixAt(i * 2 + k, dummy.matrix); } dummy.scale.set(1, 1, 1); dummy.position.set(a[0], 0.5, a[1]); dummy.updateMatrix(); stake.setMatrixAt(i, dummy.matrix); });
  beam.castShadow = true; beam.receiveShadow = true; scene.add(beam, stake);

  // Start en finish
  const s = point(START), startAngle = Math.atan2(s.tx, s.tz), gate = new Group(), lamps = [], metal = mat('#2a303c', 0.4, 0.85), shell = mat(C.navy, 0.45, 0.3);
  gate.add(new Mesh(new PlaneGeometry(WIDTH - 0.7, 2), lit(mat('#ffffff', 0.7, 0, { map: canvas(480, 128, (g) => { for (let x = 0; x < 15; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#d5d9e0' : '#15171c'; g.fillRect(x * 32, y * 32, 32, 32); } }) })))); gate.children[0].rotation.x = -Math.PI / 2; gate.children[0].position.y = 0.045; gate.children[0].receiveShadow = true;
  for (const x of [-5.9, 5.9]) { for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) gate.add(rod(0.05, 7.2, metal, x + a, 3.6, b)); for (let y = 0.4; y < 7; y += 0.85) for (const z of [-0.3, 0.3]) { const d = rod(0.028, 1.02, metal, x, y + 0.4, z); d.rotation.z = (Math.round(y) % 2 ? 1 : -1) * 0.62; gate.add(d); } }
  gate.add(box(12.6, 1.55, 0.7, shell, 0, 6.5, 0), box(12.6, 0.09, 0.74, mat(C.red, 0.4), 0, 5.72, 0), box(12.6, 0.09, 0.74, mat(C.yellow, 0.4), 0, 7.28, 0));
  for (let i = 0; i < 5; i++) { const m = new MeshBasicMaterial({ color: '#230a0e' }); for (const z of [-0.37, 0.37]) { const l = new Mesh(new CircleGeometry(0.42, 28), m), ring = new Mesh(new TorusGeometry(0.45, 0.05, 8, 28), metal); for (const o of [l, ring]) o.position.set((i - 2) * 1.55, 6.5, z); if (z < 0) l.rotation.y = Math.PI; gate.add(l, ring); } lamps.push(m); }
  gate.position.set(s.x, 0, s.z); gate.rotation.y = startAngle; scene.add(gate);

  // Lichtmasten met een gloed rond de lampen
  const mast = mat('#3a404c', 0.5, 0.8), bulb = new MeshBasicMaterial({ color: new Color('#fff2dc').multiplyScalar(4) }), flare = [];
  for (const m of MASTS) { const g = new Group(), head = new Group(); g.add(rod(0.13, 13, mast, 0, 6.5, 0)); head.add(box(2.6, 1.1, 0.22, mast)); for (let i = 0; i < 6; i++) { const l = new Mesh(new CircleGeometry(0.3, 16), bulb); l.position.set((i % 3 - 1) * 0.8, i < 3 ? 0.27 : -0.27, 0.13); head.add(l); } head.position.y = 13; head.rotation.x = 0.75; g.add(head); g.position.set(m.x, 0, m.z); g.rotation.y = Math.atan2(m.tx - m.x, m.tz - m.z); scene.add(g); flare.push(m.x, 13, m.z); }
  const halo = canvas(128, 128, (g) => { const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, 'rgba(255,244,224,1)'); f.addColorStop(0.12, 'rgba(255,232,196,.5)'); f.addColorStop(0.4, 'rgba(180,196,255,.1)'); f.addColorStop(1, 'rgba(120,150,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); });
  const glows = new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(flare, 3)), new PointsMaterial({ map: halo, size: 11, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false })); scene.add(glows);

  // Projectschermen naast de baan
  const boards = images.map((src, k) => {
    const p = point(PLACES[k]), side = p.bend > 0 ? -1 : 1, g = new Group(), d = side * (half + 7.2);
    const screen = new Mesh(new PlaneGeometry(9.6, 6), new MeshBasicMaterial({ color: '#1b2440', toneMapped: false })); screen.position.set(0, 4.9, 0.17);
    g.add(box(10, 6.4, 0.3, shell, 0, 4.9, 0), rod(0.14, 2, metal, -3.6, 0.9, 0), rod(0.14, 2, metal, 3.6, 0.9, 0), screen);
    g.position.set(p.x + p.nx * d, 0, p.z + p.nz * d); g.rotation.y = Math.atan2(-p.tx, -p.tz) + side * 0.5; scene.add(g);
    return { src, g, screen, at: p, load() { loader.load(src, (t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; screen.material.map = t; screen.material.color.set('#c9cede'); screen.material.needsUpdate = true; }); } };
  });

  // Bomen en banden
  const random = rng(77), forest = [], gym = point(START + 16), gx = gym.x - gym.nx * 9.6, gz = gym.z - gym.nz * 9.6;
  for (let tries = 0; forest.length < (small ? 130 : 260) && tries < 6000; tries++) { const r = 20 + random() * 170, a = random() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r; if (clear(x, z) > 15 && Math.hypot(gx - x, gz - z) > 14 && forest.every((t) => Math.hypot(t.x - x, t.z - z) > 5.5) && boards.every((b) => Math.hypot(b.g.position.x - x, b.g.position.z - z) > 12) && !(x > 62 && Math.abs(z + 60) < 16)) forest.push({ x, z, size: 0.55 + random() * 0.4, kind: Math.floor(random() * 3), shine: Math.min(1, pool(x, z) * 1.5) * 0.8 + random() * 0.06 }); }
  const trees = buildTrees(leaves, forest); scene.add(trees);
  const smudge = new InstancedMesh(new CircleGeometry(1, 20), new MeshBasicMaterial({ map: canvas(64, 64, (g) => { const f = g.createRadialGradient(32, 32, 4, 32, 32, 32); f.addColorStop(0, 'rgba(0,0,0,.75)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false }), forest.length);
  forest.forEach((t, i) => { dummy.position.set(t.x - 1, -0.03, t.z - 0.8); dummy.rotation.set(-Math.PI / 2, 0, 0); dummy.scale.setScalar(t.size * 8.5); dummy.updateMatrix(); smudge.setMatrixAt(i, dummy.matrix); }); scene.add(smudge); dummy.scale.setScalar(1);
  const stacks = points.flatMap((p, i) => { const d = -Math.sign(p.bend) * (half + 3.5); return Math.abs(p.bend) > 0.075 && i % 2 === 0 && clear(p.x + p.nx * d, p.z + p.nz * d) > half + 2.6 ? [[p, d]] : []; }), tyres = new InstancedMesh(new TorusGeometry(0.42, 0.2, 10, 20), mat('#ffffff', 0.85), stacks.length * 3);
  stacks.forEach(([p, d], i) => { for (let y = 0; y < 3; y++) { dummy.position.set(p.x + p.nx * d, 0.2 + y * 0.37, p.z + p.nz * d); dummy.rotation.set(Math.PI / 2, 0, 0); dummy.updateMatrix(); tyres.setMatrixAt(i * 3 + y, dummy.matrix); tyres.setColorAt(i * 3 + y, new Color(y === 2 ? (i % 8 < 4 ? '#8e1526' : '#a9adb6') : '#17181b')); } });
  tyres.castShadow = true; tyres.receiveShadow = true; scene.add(tyres);
  const tower = buildTower(); tower.position.set(118, 0, -72); tower.rotation.y = -1.2; scene.add(tower);
  const athlete = buildAthlete(part); athlete.g.position.set(gx, 0, gz); athlete.g.rotation.y = 0.75; athlete.g.scale.setScalar(SIZE); scene.add(athlete.g);

  // Remsporen
  const MARKS = 260, marks = new InstancedMesh(new PlaneGeometry(0.3, 1), new MeshBasicMaterial({ color: '#050608', transparent: true, opacity: 0.55, depthWrite: false }), MARKS); let mark = 0; dummy.scale.setScalar(0); dummy.updateMatrix(); for (let i = 0; i < MARKS; i++) marks.setMatrixAt(i, dummy.matrix); marks.frustumCulled = false; scene.add(marks);

  const model = { kart: new Group(), body: new Group(), head: part.hoofd, wheel: part.stuur, rear: part.rear, wheels: ['wiel_vl', 'wiel_vr', 'wiel_al', 'wiel_ar'].map((n) => { part[n].rotation.order = 'YXZ'; return part[n]; }) }, column = new Vector3(0, 0.69, -0.72).normalize();
  model.body.add(part.body, part.hoofd, part.stuur); model.kart.add(model.body, part.rear, ...model.wheels); model.kart.scale.setScalar(SIZE); scene.add(model.kart);
  const kart = { x: 0, z: 0, angle: 0, drift: 0, speed: 0, i: START + 27, along: START + 27, steer: 0, side: 0 };
  const place = (along, side) => { const a = Math.floor(along), k = along - a, p = point(a), q = point(a + 1); kart.x = lerp(p.x + p.nx * side, q.x + q.nx * side, k); kart.z = lerp(p.z + p.nz * side, q.z + q.nz * side, k); };
  const turnTo = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
  place(kart.along, 0); kart.angle = Math.atan2(point(kart.i).tx, point(kart.i).tz);

  let green = 0; const dark = () => { green = 0; lamps.forEach((m) => m.color.set('#230a0e')); onLights(-1); };
  let slow = 0, frames = 0, real = 0, mode = 'show', scroll = 0, go = false, lights = -1, clock = 6.1, launch = 0, active = true, bright = 1, raf = 0, last = 0, width = 1, height = 1;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }, input = { left: 0, right: 0, gas: 0, brake: 0 }, lap = { time: 0, done: 0, on: false }, eye = new Vector3(), look = new Vector3(), wantEye = new Vector3(), wantLook = new Vector3(); let snap = true, fov = 38;

  function auto(dt) {
    if (!go) { kart.speed = 0; return; }
    kart.speed = damp(kart.speed, point(Math.floor(kart.along) + 4).speed * 0.62, 1.6, dt);
    kart.along = (kart.along + (kart.speed * dt) / STEP) % N; kart.i = Math.floor(kart.along);
    kart.side = damp(kart.side, point(kart.i + 10).line, 3, dt); place(kart.along, kart.side);
    const p = point(kart.i + 5), old = kart.angle, want = Math.atan2(p.tx, p.tz) + (point(kart.i + 12).line - point(kart.i).line) * 0.035;
    kart.angle = damp(kart.angle, turnTo(kart.angle, want), 9, dt); kart.steer = damp(kart.steer, clamp((kart.angle - old) / Math.max(dt, 0.001) / 1.6, -1, 1), 8, dt); kart.drift = damp(kart.drift, kart.steer * 0.13, 5, dt);
  }
  function race(dt) {
    const off = Math.abs(kart.side) > half + 0.9, want = input.left - input.right, gas = input.gas && go;
    kart.steer = damp(kart.steer, want, 9, dt);
    if (gas) kart.speed += (off ? 7 : 15) * (1 - kart.speed / 33) * dt; if (input.brake) kart.speed -= (kart.speed > 0 ? 30 : 8) * dt;
    kart.speed -= kart.speed * (off ? 1.5 : 0.22) * dt; if (!gas && !input.brake && Math.abs(kart.speed) < 0.3) kart.speed = 0; kart.speed = clamp(kart.speed, -5, 32);
    kart.angle += kart.steer * Math.min(1, Math.abs(kart.speed) / 7) * Math.sign(kart.speed || 1) * (2.15 - Math.abs(kart.speed) * 0.026) * dt;
    kart.drift = damp(kart.drift, kart.steer * clamp((kart.speed - 9) / 26, 0, 1) * 0.62, 4, dt); kart.speed -= Math.abs(kart.drift) * 7 * dt * (kart.speed > 0 ? 1 : 0);
    const a = kart.angle - kart.drift * 0.7; kart.x += Math.sin(a) * kart.speed * dt; kart.z += Math.cos(a) * kart.speed * dt;
    const n = nearest(kart.x, kart.z, kart.i); let step = n.i - kart.i; if (step > N / 2) step -= N; if (step < -N / 2) step += N;
    const before = lap.done; lap.done += step; kart.i = n.i; kart.along = n.i; kart.side = n.side;
    const max = half + 3.1; kart.wall = Math.abs(n.side) > max; if (Math.abs(n.side) > max) { const p = point(n.i), push = Math.abs(n.side) - max; kart.x -= p.nx * Math.sign(n.side) * push; kart.z -= p.nz * Math.sign(n.side) * push; kart.speed *= Math.exp(-3 * dt); const along = Math.atan2(p.tx, p.tz); kart.angle = damp(kart.angle, turnTo(kart.angle, along), 2.5, dt); }
    if (go) lap.time += dt;
    if (before < 0 && lap.done >= 0 && !lap.on) { lap.on = true; lap.time = 0; }
    if (lap.on && lap.done >= N) { onLap(lap.time); lap.done -= N; lap.time = 0; }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame); const passed = Math.max(0, now - last) / 1000 || 0.016, dt = Math.min(0.05, passed); real = Math.min(0.5, passed); last = now; draw(dt);
    // Traag toestel: minder pixels en geen schaduw, zodat het vloeiend blijft
    frames++;
    if (frames > 40 && frames < 160) slow += real;
    if (frames === 160 && slow / 119 > 0.03) { renderer.setPixelRatio(1); renderer.shadowMap.enabled = false; sun.castShadow = false; scene.traverse((m) => { if (m.material) m.material.needsUpdate = true; }); }
  }
  function draw(dt) {
    clock += dt;
    if (lights >= 0 && !go) { launch += real || dt; const n = Math.max(0, Math.min(5, Math.floor(launch / 0.42))); if (n !== lights) { lights = n; onLights(n); } lamps.forEach((m, i) => m.color.set(i < n ? '#ff2a1c' : '#230a0e')); if (launch > 5 * 0.42 + 0.75) { go = true; green = 1.2; lamps.forEach((m) => m.color.set('#2bff66')); onLights(0); } }
    else if (green > 0 && (green -= real || dt) <= 0) dark();
    if (mode === 'drive') race(dt); else auto(dt);
    model.kart.position.set(kart.x, 0.02, kart.z); model.kart.rotation.y = kart.angle + kart.drift * 0.6;
    model.body.rotation.z = damp(model.body.rotation.z, kart.steer * 0.05 * Math.min(1, kart.speed / 12), 8, dt); model.body.position.y = Math.sin(clock * 47) * 0.0016 * (1 + kart.speed / 14); model.head.rotation.set(0, kart.steer * 0.4, -kart.steer * 0.12); model.wheel.quaternion.setFromAxisAngle(column, kart.steer * 0.35);
    model.wheels.forEach((w, k) => { w.rotation.x = (w.rotation.x + (kart.speed * dt) / ((k < 2 ? 0.128 : 0.139) * SIZE)) % 6.2832; if (k < 2) w.rotation.y = kart.steer * 0.36; }); model.rear.rotation.x = model.wheels[2].rotation.x;
    if (Math.abs(kart.drift) > 0.2 && Math.abs(kart.side) < half) for (const x of [-1.1, 1.1]) { dummy.position.set(kart.x + Math.cos(model.kart.rotation.y) * x - Math.sin(model.kart.rotation.y) * 1.3, 0.035, kart.z - Math.sin(model.kart.rotation.y) * x - Math.cos(model.kart.rotation.y) * 1.3); dummy.rotation.set(-Math.PI / 2, 0, kart.angle - kart.drift); dummy.scale.set(1, Math.max(0.6, kart.speed * dt * 1.3), 1); dummy.updateMatrix(); marks.setMatrixAt(mark++ % MARKS, dummy.matrix); marks.instanceMatrix.needsUpdate = true; }
    athlete.move(reduced ? 6.5 : clock);

    // Camera: naast de kart, achter de kart of recht boven het circuit
    pointer.x = damp(pointer.x, pointer.tx, 3, dt); pointer.y = damp(pointer.y, pointer.ty, 3, dt);
    const wide = width / height > 1, up = ease(clamp(scroll, 0, 1)); let speed = 4.5;
    if (mode === 'drive') { const a = kart.angle - kart.drift * 0.3; wantEye.set(kart.x - Math.sin(a) * 10.5, 5.4, kart.z - Math.cos(a) * 10.5); wantLook.set(kart.x + Math.sin(a) * 7, 1.3, kart.z + Math.cos(a) * 7); fov = damp(fov, (wide ? 52 : 68) + kart.speed * 0.45, 4, dt); speed = 7; } else {
      const a = kart.angle + 0.62 + pointer.x * 0.35, d = (wide ? 13 : 15) + up * 20; wantEye.set(kart.x + Math.sin(a) * d, 2.5 + pointer.y * 1.2, kart.z + Math.cos(a) * d); wantLook.set(kart.x, wide ? 1.7 : 1.2, kart.z);
      // De camera loopt achter op de kart; dit houdt de afstand gelijk
      const lead = kart.speed / speed, dx = Math.sin(kart.angle) * lead, dz = Math.cos(kart.angle) * lead; wantEye.x += dx; wantEye.z += dz; wantLook.x += dx; wantLook.z += dz;
      fov = damp(fov, wide ? 38 : 46, 4, dt);
    }
    // Borden staan niet achter de titel: ze komen op als je stijgt
    const grow = mode === 'drive' ? 1 : clamp(up * 5 - 0.4, 0, 1); for (const b of boards) { b.g.visible = grow > 0; b.g.scale.setScalar(Math.max(0.001, grow)); }
    const k = snap ? 1 : 1 - Math.exp(-speed * dt); eye.lerp(wantEye, k); look.lerp(wantLook, k); snap = false;
    camera.fov = fov; camera.near = mode === 'drive' ? 0.5 : lerp(0.5, 60, up * up);
    if (mode !== 'drive' && up > 0) {
      const f = lerp(fov, 30, up); camera.fov = f; const need = Math.max(142 / Math.min(1, wide ? 9 : 9), 0), high = Math.max(need, (146 / (width / height)) * (wide ? 0.8 : 1)) / (2 * Math.tan((f * Math.PI) / 360));
      camera.position.set(lerp(eye.x, 0, up), lerp(eye.y, high, up * up), lerp(eye.z, 2, up)); camera.up.set(0, 1 - up, -up).normalize(); camera.lookAt(lerp(look.x, 0, up), lerp(look.y, 0, up), lerp(look.z, 0, up));
      scene.fog.near = lerp(60, 600, up); scene.fog.far = lerp(300, 1200, up);
    } else { camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(look); scene.fog.near = 60; scene.fog.far = 300; }
    trees.material.uniforms.top.value = mode === 'drive' ? 0 : ease(clamp(up * 2 - 0.3, 0, 1)); trees.material.uniforms.far.value.set(scene.fog.near, scene.fog.far); glows.material.opacity = mode === 'drive' ? 0.85 : lerp(0.85, 0.25, up);
    // De tekst staat links, dus de kart schuift naar rechts
    const shift = mode === 'drive' ? 0 : wide ? lerp(-0.2, -0.2, up) : 0, drop = mode === 'drive' ? 0 : wide ? lerp(-0.03, 0, up) : lerp(-0.2, 0.15, up);
    camera.setViewOffset(width, height, width * shift, height * drop, width, height); camera.updateProjectionMatrix();
    const cx = lerp(kart.x, 0, up), cz = lerp(kart.z, 0, up), reach = lerp(34, 90, up); sun.target.position.set(cx, 0, cz); sun.position.set(cx + 38, 62, cz + 30); bright = damp(bright, pool(kart.x, kart.z), 5, dt); sun.intensity = lerp(1.5, 3.4, Math.min(1, up + bright)); rim.target.position.set(cx, 0, cz); rim.position.set(cx - 30, 22, cz - 40);
    if (Math.abs(sun.shadow.camera.right - reach) > 0.5) { Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 210 }); sun.shadow.camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);
  }

  const tmp = new Vector3(), api = {
    input, pointer, lap,
    get kart() { return kart; }, get mode() { return mode; }, get started() { return go; }, half,
    resize() { width = el.clientWidth || 1; height = el.clientHeight || 1; renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75)); renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); },
    scroll(v) { scroll = v; },
    start() { if (reduced) { go = true; return; } lights = 0; },
    /** Zelf rijden: opnieuw aan de start, met de lichten. */
    drive(on) { mode = on ? 'drive' : 'show'; Object.assign(input, { left: 0, right: 0, gas: 0, brake: 0 }); snap = true; if (on) { api.grid(); } else { kart.along = kart.i; kart.side = clamp(kart.side, -3, 3); go = true; lights = -1; dark(); } },
    grid() { kart.i = START - 7; kart.along = kart.i; kart.side = 0; place(kart.along, 0); const p = point(kart.i); kart.angle = Math.atan2(p.tx, p.tz); kart.speed = kart.steer = kart.drift = 0; go = false; lights = 0; launch = green = 0; Object.assign(lap, { time: 0, done: -7, on: false }); snap = true; },
    /** Waar een project op het scherm staat, voor de knoppen op de kaart. */
    spot(k) { const p = point(PLACES[k]); tmp.set(p.x, 0, p.z).project(camera); return [((tmp.x + 1) / 2) * width, ((1 - tmp.y) / 2) * height]; },
    images() { boards.forEach((b) => b.load()); },
    run(on) { if (on === active && raf) return; active = on; cancelAnimationFrame(raf); raf = 0; if (on) { last = performance.now(); raf = requestAnimationFrame(frame); } },
    draw, step(n, dt = 1 / 60) { for (let i = 0; i < n; i++) draw(dt); },
  };
  api.resize();
  return api;
}
