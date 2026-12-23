import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight, Mesh, Group, BufferGeometry, Float32BufferAttribute,
  MeshLambertMaterial, MeshStandardMaterial, MeshBasicMaterial, CircleGeometry, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, ConeGeometry,
  CapsuleGeometry, PlaneGeometry, InstancedMesh, Object3D, Vector3, CanvasTexture, TextureLoader, SRGBColorSpace, RepeatWrapping, PCFShadowMap, DoubleSide, MathUtils,
} from 'three';
import { points, point, nearest, clear, wrap, N, STEP, WIDTH } from './track.js';

const C = { sky: '#bcc4ff', haze: '#dfe2ff', grass: '#63d49a', stripe: '#5bcb91', road: '#a49eec', edge: '#f6f5ff', coral: '#ff4f36', yellow: '#ffcf33', ink: '#17123b', stone: '#efe6da', leaf: '#4fc795', wood: '#7a5bd6' };
const flat = (color, extra) => new MeshLambertMaterial({ color, ...extra });
const { lerp, clamp, damp } = MathUtils;
const ease = (t) => t * t * (3 - 2 * t);
const START = 40, PLACES = [150, 330, 500, 640, 800];

function box(w, h, d, material, x = 0, y = 0, z = 0) { const m = new Mesh(new BoxGeometry(w, h, d), material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
function rod(r, h, material, x = 0, y = 0, z = 0) { const m = new Mesh(new CylinderGeometry(r, r, h, 14), material); m.position.set(x, y, z); m.castShadow = true; return m; }

/** Een lint langs de baan, van `from` tot `to` naast de middellijn. */
function ribbon(from, to, y, color, keep = () => true, paint) {
  const pos = [], col = [], c = new Color();
  for (let i = 0; i < N; i++) {
    if (!keep(points[i], i)) continue;
    const a = point(i), b = point(i + 1), q = (p, s) => [p.x + p.nx * s, y, p.z + p.nz * s];
    const [f, t] = typeof from === 'function' ? [from(a), to(a)] : [from, to];
    const v = [q(a, f), q(b, f), q(b, t), q(a, f), q(b, t), q(a, t)];
    if (f < t) v.reverse();
    pos.push(...v.flat());
    c.set(paint ? paint(i) : color);
    for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new Mesh(g, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  m.receiveShadow = true;
  return m;
}

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; }

function buildKart() {
  const kart = new Group(), body = new Group(), coral = new MeshStandardMaterial({ color: C.coral, roughness: 0.35 }), dark = flat(C.ink), white = new MeshStandardMaterial({ color: '#fff', roughness: 0.4 });
  const yellow = new MeshStandardMaterial({ color: C.yellow, roughness: 0.3 }), rubber = flat('#1b1636');
  body.add(box(1.15, 0.12, 2.5, dark, 0, 0.28, 0));
  for (const x of [-0.82, 0.82]) { const pod = new Mesh(new CapsuleGeometry(0.2, 0.85, 6, 14), coral); pod.rotation.x = Math.PI / 2; pod.position.set(x, 0.36, 0.05); pod.castShadow = true; body.add(pod); }
  const nose = new Mesh(new CapsuleGeometry(0.2, 1.15, 6, 14), coral); nose.rotation.z = Math.PI / 2; nose.position.set(0, 0.34, 1.52); nose.castShadow = true; body.add(nose);
  const shield = box(0.62, 0.46, 0.07, white, 0, 0.66, 1.12); shield.rotation.x = -0.5; body.add(shield);
  const label = new Mesh(new PlaneGeometry(0.6, 0.44), new MeshBasicMaterial({ transparent: true, map: canvas(128, 96, (g, w, h) => { g.fillStyle = C.ink; g.font = 'italic 900 78px Archivo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LG', w / 2 - 4, h / 2 + 4); }) }));
  label.position.set(0, 0.68, 1.165); label.rotation.x = -0.5; body.add(label);
  body.add(box(0.7, 0.62, 0.12, dark, 0, 0.66, -0.62), box(0.42, 0.4, 0.5, flat('#8d87c9'), 0.62, 0.55, -0.72), box(1.5, 0.12, 0.1, coral, 0, 0.42, -1.42));
  const wheel = new Mesh(new TorusGeometry(0.2, 0.035, 8, 20), dark); wheel.position.set(0, 0.92, 0.52); wheel.rotation.x = -0.95; body.add(wheel);
  // De piloot
  const driver = new Group(), torso = new Mesh(new CapsuleGeometry(0.27, 0.42, 6, 16), coral); torso.position.set(0, 0.86, -0.25); torso.castShadow = true;
  const stripe = new Mesh(new CapsuleGeometry(0.275, 0.4, 6, 16, ), white); stripe.scale.set(0.32, 1, 1.01); stripe.position.copy(torso.position); driver.add(torso, stripe);
  const limb = (a, b, r, m) => { const s = new Mesh(new CapsuleGeometry(r, a.distanceTo(b), 4, 10), m); s.position.copy(a).lerp(b, 0.5); s.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()); s.castShadow = true; return s; };
  for (const x of [-1, 1]) {
    driver.add(limb(new Vector3(x * 0.3, 1.06, -0.2), new Vector3(x * 0.38, 0.84, 0.12), 0.085, coral), limb(new Vector3(x * 0.38, 0.84, 0.12), new Vector3(x * 0.18, 0.94, 0.48), 0.075, coral));
    driver.add(limb(new Vector3(x * 0.16, 0.5, -0.2), new Vector3(x * 0.3, 0.68, 0.45), 0.12, coral), limb(new Vector3(x * 0.3, 0.68, 0.45), new Vector3(x * 0.26, 0.42, 1), 0.1, coral));
  }
  const head = new Group(), helmet = new Mesh(new SphereGeometry(0.31, 28, 20), yellow); helmet.scale.set(0.94, 1, 1.08); helmet.castShadow = true;
  const visor = new Mesh(new SphereGeometry(0.318, 24, 12, Math.PI / 2 - 1.05, 2.1, 1.2, 0.62), new MeshStandardMaterial({ color: '#241c56', roughness: 0.08, metalness: 0.4 })); visor.scale.copy(helmet.scale);
  const band = new Mesh(new TorusGeometry(0.312, 0.022, 6, 30), new MeshStandardMaterial({ color: C.coral })); band.rotation.y = Math.PI / 2; band.scale.set(1.08, 1, 1);
  head.add(helmet, visor, band); head.position.set(0, 1.5, -0.2); driver.add(head); body.add(driver);
  const wheels = [[-0.78, 1.02, 0.27, 0.26], [0.78, 1.02, 0.27, 0.26], [-0.86, -1.02, 0.31, 0.42], [0.86, -1.02, 0.31, 0.42]].map(([x, z, r, w]) => {
    const turn = new Group(), roll = new Group(), tyre = new Mesh(new CylinderGeometry(r, r, w, 22), rubber); tyre.rotation.z = Math.PI / 2; tyre.castShadow = true;
    const rim = new Mesh(new CylinderGeometry(r * 0.52, r * 0.52, w + 0.03, 6), yellow); rim.rotation.z = Math.PI / 2; const ring = new Mesh(new TorusGeometry(r * 0.78, 0.018, 6, 22), new MeshBasicMaterial({ color: C.coral })); ring.rotation.y = Math.PI / 2; ring.position.x = Math.sign(x) * (w / 2 + 0.005);
    roll.add(tyre, rim, ring); turn.add(roll); turn.position.set(x, r, z); kart.add(turn); return { turn, roll, r };
  });
  kart.add(body); kart.scale.setScalar(1.35);
  return { kart, body, head, wheel, wheels };
}

/** Een atleet aan de rekstok. Schouders en lichaamshoek bepalen alles, de ellebogen volgen vanzelf. */
function buildAthlete() {
  const g = new Group(), skin = flat('#e9b48f'), short = flat(C.coral), hair = flat('#2b1a18'), steel = flat(C.coral), BAR = 4.6;
  for (const x of [-1.9, 1.9]) g.add(rod(0.09, BAR + 0.3, steel, x, (BAR + 0.3) / 2, 0));
  const bar = rod(0.06, 4, steel, 0, BAR, 0); bar.rotation.z = Math.PI / 2; g.add(bar);
  g.add(box(6, 0.12, 5, flat(C.yellow), 0, 0.06, 0));
  const body = new Group(), chest = new Mesh(new CapsuleGeometry(0.34, 0.42, 6, 16), skin); chest.scale.set(1.28, 1, 0.78); chest.position.y = -0.36;
  const waist = new Mesh(new CapsuleGeometry(0.26, 0.4, 6, 14), skin); waist.scale.set(1.1, 1, 0.8); waist.position.y = -0.92;
  const hips = new Mesh(new CapsuleGeometry(0.29, 0.22, 6, 14), short); hips.scale.set(1.12, 1, 0.9); hips.position.y = -1.32; body.add(chest, waist, hips);
  for (const x of [-0.17, 0.17]) { const thigh = new Mesh(new CapsuleGeometry(0.18, 0.62, 6, 12), skin), trunk = new Mesh(new CapsuleGeometry(0.2, 0.3, 6, 12), short), calf = new Mesh(new CapsuleGeometry(0.125, 0.72, 6, 12), skin), shoe = box(0.2, 0.16, 0.44, flat('#fff'), x, -3.06, 0.08); thigh.position.set(x, -1.82, 0); trunk.position.set(x, -1.6, 0); calf.position.set(x, -2.6, -0.02); body.add(thigh, trunk, calf, shoe); }
  const head = new Mesh(new SphereGeometry(0.27, 20, 16), skin), top = new Mesh(new SphereGeometry(0.292, 20, 14, 0, 7, 0, 1.5), hair); head.position.set(0, 0.34, 0.06); top.position.set(0, 0.38, 0.02); top.rotation.x = -0.3; body.add(head, top);
  body.traverse((m) => { if (m.isMesh) m.castShadow = true; }); g.add(body);
  const arms = [-1, 1].map((s) => [0, 1].map((k) => { const m = new Mesh(new CapsuleGeometry(k ? 0.095 : 0.125, 0.68, 6, 12), skin); m.castShadow = true; g.add(m); return { m, s }; }));
  const up = new Vector3(0, 1, 0), put = (m, a, b) => { m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); };
  const key = [[0, 1.5, 0], [1, 0.42, 0.06], [2, 1.5, 0], [3, 0.42, 0.06], [4, 1.5, 0], [5.3, 1.42, 1.5], [7.6, 1.42, 1.5], [9, 1.5, 0]];
  return {
    g, move(time) {
      const t = time % 9; let i = 0; while (key[i + 1][0] < t) i++;
      const [t0, d0, a0] = key[i], [t1, d1, a1] = key[i + 1], k = ease((t - t0) / (t1 - t0)), drop = lerp(d0, d1, k), lean = lerp(a0, a1, k);
      const back = Math.sin(lean) * 0.35, sy = BAR - drop;
      body.position.set(0, sy + 0.05, -back); body.rotation.x = -lean;
      for (const [upper, fore] of arms) {
        const s = upper.s, hand = new Vector3(s * 0.62, BAR, 0), shoulder = new Vector3(s * 0.46, sy, -back), d = Math.min(1.55, hand.distanceTo(shoulder)), out = Math.sqrt(Math.max(0, 0.78 ** 2 - (d / 2) ** 2));
        const elbow = hand.clone().lerp(shoulder, 0.5).add(new Vector3(s * out * 0.75, -out * 0.2, -out * 0.62));
        put(upper.m, shoulder, elbow); put(fore.m, elbow, hand);
      }
    },
  };
}

/** De Sint-Romboutstoren van Mechelen, met zijn platte top. */
function buildTower() {
  const g = new Group(), stone = flat(C.stone), shade = flat('#cfc3d8'), dark = flat('#6d5f96'), roof = flat('#5f55a8');
  g.add(box(11, 46, 11, stone, 0, 23, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) { g.add(box(2.4, 47.5, 2.4, shade, x * 5.6, 23.7, z * 5.6)); const pin = new Mesh(new ConeGeometry(1, 3.4, 4), stone); pin.position.set(x * 5.6, 49, z * 5.6); g.add(pin); }
  for (let side = 0; side < 4; side++) { const f = new Group(); for (const [y, h] of [[37, 13], [21, 12], [8.5, 8]]) for (const x of [-1.9, 1.9]) f.add(box(1.7, h, 0.3, dark, x, y, 5.55)); f.add(box(11.4, 0.7, 0.8, shade, 0, 29, 5.5), box(11.4, 0.7, 0.8, shade, 0, 14, 5.5)); const clock = new Mesh(new CylinderGeometry(1.7, 1.7, 0.4, 24), flat(C.yellow)); clock.rotation.x = Math.PI / 2; clock.position.set(0, 45, 5.6); f.add(clock); f.rotation.y = side * Math.PI / 2; g.add(f); }
  g.add(box(9, 15, 30, stone, 0, 7.5, -20)); const top = new Mesh(new CylinderGeometry(6.6, 6.6, 30, 3), roof); top.rotation.set(Math.PI / 2, Math.PI, 0); top.scale.set(1, 1, 0.9); top.position.set(0, 17.6, -20); g.add(top);
  return g;
}

function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

export function createWorld(el, { reduced = false, images = [], onLap = () => {}, onLights = () => {} } = {}) {
  const renderer = new WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' }), small = Math.min(innerWidth, innerHeight) < 600;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(38, 1, 0.5, 700); scene.fog = new Fog(C.haze, 90, 330);
  scene.background = canvas(4, 256, (g, w, h) => { const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#8e9bff'); f.addColorStop(0.42, C.sky); f.addColorStop(0.62, '#ffe3dc'); f.addColorStop(1, C.haze); g.fillStyle = f; g.fillRect(0, 0, w, h); });
  scene.add(new HemisphereLight('#f3f0ff', '#a8e6cb', 2.7));
  const sun = new DirectionalLight('#fff0d8', 2.2); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);

  const turf = canvas(128, 8, (g) => { g.fillStyle = C.grass; g.fillRect(0, 0, 128, 8); g.fillStyle = C.stripe; g.fillRect(0, 0, 64, 8); }); turf.wrapS = turf.wrapT = RepeatWrapping; turf.repeat.set(42, 42); turf.rotation = 0.5;
  const ground = new Mesh(new CircleGeometry(420, 48), new MeshLambertMaterial({ map: turf })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; ground.receiveShadow = true; scene.add(ground);
  const half = WIDTH / 2, tight = (p) => Math.abs(p.bend) > 0.028, kerb = (i) => (Math.floor(i / 5) % 2 ? C.coral : '#fff');
  scene.add(
    ribbon(-half - 0.35, half + 0.35, 0, C.edge), ribbon(-half, half, 0.02, C.road),
    ribbon((p) => Math.sign(p.bend) * (half - 0.1), (p) => Math.sign(p.bend) * (half + 1.15), 0.07, '', tight, kerb),
    ribbon((p) => -Math.sign(p.bend) * (half - 0.1), (p) => -Math.sign(p.bend) * (half + 0.8), 0.06, '', (p) => Math.abs(p.bend) > 0.05, kerb),
  );

  // Start en finish
  const s = point(START), startAngle = Math.atan2(s.tx, s.tz), gate = new Group(), lamps = [];
  gate.add(new Mesh(new PlaneGeometry(WIDTH, 2), new MeshBasicMaterial({ map: canvas(256, 64, (g) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#fff' : C.ink; g.fillRect(x * 16, y * 16, 16, 16); } }) }))); gate.children[0].rotation.x = -Math.PI / 2; gate.children[0].position.y = 0.04;
  const post = flat(C.ink), pole = flat(C.coral); for (const x of [-5.6, 5.6]) gate.add(rod(0.2, 6.4, pole, x, 3.2, 0)); gate.add(box(12, 1.7, 0.5, post, 0, 6.3, 0));
  for (let i = 0; i < 5; i++) { const m = new MeshBasicMaterial({ color: '#3b3272' }); for (const z of [-0.27, 0.27]) { const l = new Mesh(new CircleGeometry(0.52, 24), m); l.position.set((i - 2) * 1.7, 6.3, z); if (z < 0) l.rotation.y = Math.PI; gate.add(l); } lamps.push(m); }
  gate.position.set(s.x, 0, s.z); gate.rotation.y = startAngle; scene.add(gate);

  // Projectborden naast de baan
  const loader = new TextureLoader(), boards = images.map((src, k) => {
    const p = point(PLACES[k]), side = p.bend > 0 ? -1 : 1, g = new Group(), d = side * (half + 6.4);
    const screen = new Mesh(new PlaneGeometry(9.6, 6), new MeshBasicMaterial({ color: '#d9d6ff' })); screen.position.set(0, 4.9, 0.17);
    g.add(box(10.1, 6.5, 0.3, post, 0, 4.9, 0), rod(0.16, 2, post, -3.6, 0.9, 0), rod(0.16, 2, post, 3.6, 0.9, 0), screen);
    g.position.set(p.x + p.nx * d, 0, p.z + p.nz * d); g.rotation.y = Math.atan2(-p.tx, -p.tz) + side * 0.5; scene.add(g);
    return { src, g, screen, at: p, load() { loader.load(src, (t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; screen.material.map = t; screen.material.color.set('#fff'); screen.material.needsUpdate = true; }); } };
  });

  // Bomen, banden en vlaggen
  const random = rng(77), dummy = new Object3D(), spots = [];
  while (spots.length < (small ? 90 : 170)) { const r = 26 + random() * 150, a = random() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r; if (clear(x, z) > 13 && boards.every((b) => Math.hypot(b.at.x - x, b.at.z - z) > 17) && !(x > 62 && Math.abs(z + 60) < 16)) spots.push([x, z, 0.8 + random() * 1.1]); }
  const trunk = new InstancedMesh(new CylinderGeometry(0.22, 0.3, 2.2, 7), flat(C.wood), spots.length), crown = new InstancedMesh(new SphereGeometry(1.7, 12, 9), flat('#fff'), spots.length), tip = new InstancedMesh(new SphereGeometry(1.15, 10, 8), flat('#fff'), spots.length), tones = [C.leaf, '#5ad3a4', '#3fb58c', '#ff8c75', '#7f8cff'];
  spots.forEach(([x, z, k], i) => { const tone = new Color(tones[random() < 0.8 ? i % 3 : 3 + (i % 2)]); dummy.scale.setScalar(k); for (const [m, y, dx] of [[trunk, 1.1, 0], [crown, 3.1, 0], [tip, 4.7, 0.25]]) { dummy.position.set(x + dx * k, y * k, z); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (m !== trunk) m.setColorAt(i, tone); } });
  for (const m of [trunk, crown, tip]) { m.castShadow = true; scene.add(m); }
  dummy.scale.setScalar(1);
  const stacks = points.flatMap((p, i) => (Math.abs(p.bend) > 0.075 && i % 2 === 0 ? [[p, -Math.sign(p.bend) * (half + 3.2)]] : [])), tyres = new InstancedMesh(new TorusGeometry(0.5, 0.24, 8, 14), flat('#fff'), stacks.length * 3);
  stacks.forEach(([p, d], i) => { for (let y = 0; y < 3; y++) { dummy.position.set(p.x + p.nx * d, 0.24 + y * 0.46, p.z + p.nz * d); dummy.rotation.set(Math.PI / 2, 0, 0); dummy.updateMatrix(); tyres.setMatrixAt(i * 3 + y, dummy.matrix); tyres.setColorAt(i * 3 + y, new Color(y === 1 ? '#fff' : i % 4 < 2 ? C.coral : C.ink)); } });
  tyres.castShadow = true; scene.add(tyres);
  const tower = buildTower(); tower.position.set(118, 0, -72); tower.rotation.y = -1.2; scene.add(tower);
  const athlete = buildAthlete(), gym = point(START + 16); athlete.g.position.set(gym.x + gym.nx * -9.6, 0, gym.z + gym.nz * -9.6); athlete.g.rotation.y = 1.15; athlete.g.scale.setScalar(1.15); scene.add(athlete.g);

  // Remsporen
  const MARKS = 260, marks = new InstancedMesh(new PlaneGeometry(0.42, 1), new MeshBasicMaterial({ color: '#17123b', transparent: true, opacity: 0.4, depthWrite: false }), MARKS); let mark = 0; dummy.scale.setScalar(0); dummy.updateMatrix(); for (let i = 0; i < MARKS; i++) marks.setMatrixAt(i, dummy.matrix); marks.frustumCulled = false; scene.add(marks);

  const model = buildKart(); scene.add(model.kart);
  const kart = { x: 0, z: 0, angle: 0, drift: 0, speed: 0, i: START + 27, along: START + 27, steer: 0, side: 0 };
  const place = (along, side) => { const a = Math.floor(along), k = along - a, p = point(a), q = point(a + 1); kart.x = lerp(p.x + p.nx * side, q.x + q.nx * side, k); kart.z = lerp(p.z + p.nz * side, q.z + q.nz * side, k); };
  const turnTo = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
  place(kart.along, 0); kart.angle = Math.atan2(point(kart.i).tx, point(kart.i).tz);

  let slow = 0, frames = 0, real = 0, mode = 'show', scroll = 0, go = false, lights = -1, clock = 5.4, launch = 0, active = true, raf = 0, last = 0, width = 1, height = 1;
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
    const max = half + 4.4; if (Math.abs(n.side) > max) { const p = point(n.i), push = Math.abs(n.side) - max; kart.x -= p.nx * Math.sign(n.side) * push; kart.z -= p.nz * Math.sign(n.side) * push; kart.speed *= Math.exp(-3 * dt); const along = Math.atan2(p.tx, p.tz); kart.angle = damp(kart.angle, turnTo(kart.angle, along), 2.5, dt); }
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
    if (lights >= 0 && !go) { launch += real || dt; const n = Math.max(0, Math.min(5, Math.floor(launch / 0.42))); if (n !== lights) { lights = n; onLights(n); } lamps.forEach((m, i) => m.color.set(i < n ? '#ff3a20' : '#3b3272')); if (launch > 5 * 0.42 + 0.75) { go = true; lamps.forEach((m) => m.color.set('#3b3272')); onLights(0); } }
    if (mode === 'drive') race(dt); else auto(dt);
    model.kart.position.set(kart.x, 0.03, kart.z); model.kart.rotation.y = kart.angle + kart.drift * 0.6;
    model.body.rotation.z = damp(model.body.rotation.z, kart.steer * 0.05 * Math.min(1, kart.speed / 12), 8, dt); model.body.position.y = Math.sin(clock * 47) * 0.006 * (1 + kart.speed / 14); model.head.rotation.set(0, kart.steer * 0.4, -kart.steer * 0.12); model.wheel.rotation.z = kart.steer * 0.9;
    model.wheels.forEach((w, k) => { w.roll.rotation.x += (kart.speed * dt) / (w.r * 1.35); if (k < 2) w.turn.rotation.y = kart.steer * 0.42; });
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
      scene.fog.near = lerp(90, 600, up); scene.fog.far = lerp(330, 1200, up);
    } else { camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(look); scene.fog.near = 90; scene.fog.far = 330; }
    // De tekst staat links, dus de kart schuift naar rechts
    const shift = mode === 'drive' ? 0 : wide ? lerp(-0.2, -0.2, up) : 0, drop = mode === 'drive' ? 0 : wide ? lerp(-0.03, 0, up) : lerp(-0.2, 0.15, up);
    camera.setViewOffset(width, height, width * shift, height * drop, width, height); camera.updateProjectionMatrix();
    const cx = lerp(kart.x, 0, up), cz = lerp(kart.z, 0, up), reach = lerp(34, 90, up); sun.target.position.set(cx, 0, cz); sun.position.set(cx + 38, 62, cz + 30);
    if (Math.abs(sun.shadow.camera.right - reach) > 0.5) { Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 210 }); sun.shadow.camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);
  }

  const tmp = new Vector3(), api = {
    input, pointer, lap,
    get kart() { return kart; }, get mode() { return mode; }, get started() { return go; },
    resize() { width = el.clientWidth || 1; height = el.clientHeight || 1; renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75)); renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); },
    scroll(v) { scroll = v; },
    start() { if (reduced) { go = true; return; } lights = 0; },
    /** Zelf rijden: opnieuw aan de start, met de lichten. */
    drive(on) { mode = on ? 'drive' : 'show'; Object.assign(input, { left: 0, right: 0, gas: 0, brake: 0 }); snap = true; if (on) { api.grid(); } else { kart.along = kart.i; kart.side = clamp(kart.side, -3, 3); go = true; lights = -1; } },
    grid() { kart.i = START - 7; kart.along = kart.i; kart.side = 0; place(kart.along, 0); const p = point(kart.i); kart.angle = Math.atan2(p.tx, p.tz); kart.speed = kart.steer = kart.drift = 0; go = false; lights = 0; launch = 0; Object.assign(lap, { time: 0, done: -7, on: false }); snap = true; },
    /** Waar een project op het scherm staat, voor de knoppen op de kaart. */
    spot(k) { const p = point(PLACES[k]); tmp.set(p.x, 0, p.z).project(camera); return [((tmp.x + 1) / 2) * width, ((1 - tmp.y) / 2) * height]; },
    images() { boards.forEach((b) => b.load()); },
    run(on) { if (on === active && raf) return; active = on; cancelAnimationFrame(raf); raf = 0; if (on) { last = performance.now(); raf = requestAnimationFrame(frame); } },
    draw, step(n, dt = 1 / 60) { for (let i = 0; i < n; i++) draw(dt); },
  };
  api.resize();
  return api;
}
