import { CatmullRomCurve3, Vector3 } from 'three';

// De buitenlijn van een dikke G, van bovenaf gezien (x naar rechts, z naar onder).
const G = [
  [2, -10], [-3.5, -9.7], [-8, -7], [-10, -1.5], [-9.4, 4.2], [-5.5, 8.8], [0.5, 10.2], [6, 9.2], [9.4, 5.6],
  [9.6, 1.2], [7.4, -1.5], [3.6, -1.5], [1.2, 0.4], [2.2, 2.6], [4.8, 3.6], [4.4, 5.6], [0.8, 6.4], [-3.2, 5.4],
  [-5.8, 2.4], [-6, -1.6], [-3.8, -5], [0.2, -6.2], [4.4, -5], [7.8, -4.8], [9, -7.2], [6.6, -9.4],
];
export const SCALE = 6, WIDTH = 8, N = 900;

const curve = new CatmullRomCurve3(G.map(([x, z]) => new Vector3(x * SCALE, 0, z * SCALE)), true, 'centripetal');
curve.arcLengthDivisions = 2000;
export const LENGTH = curve.getLength();
export const STEP = LENGTH / N;

/** Op elke stap: plaats, richting (x, z), normaal naar links en de bocht (+ is naar links). */
export const points = Array.from({ length: N }, (_, i) => {
  const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N);
  return { x: p.x, z: p.z, tx: t.x, tz: t.z, nx: t.z, nz: -t.x, bend: 0, line: 0, speed: 0 };
});
const at = (i) => points[((i % N) + N) % N];
for (let i = 0; i < N; i++) {
  const a = at(i - 4), b = at(i + 4);
  points[i].bend = (a.tz * b.tx - a.tx * b.tz) / (8 * STEP);
}
/** Gladstrijken langs de baan, zodat de kart niet schokt. */
const smooth = (key, radius) => {
  const out = points.map((_, i) => { let sum = 0; for (let k = -radius; k <= radius; k++) sum += at(i + k)[key]; return sum / (2 * radius + 1); });
  points.forEach((p, i) => { p[key] = out[i]; });
};
smooth('bend', 6);
// Binnenkant van de bocht raken, en remmen voor je er bent.
for (const p of points) { p.line = Math.max(-2.5, Math.min(2.5, p.bend * 42)); p.speed = Math.min(30, Math.sqrt(17 / Math.max(0.004, Math.abs(p.bend)))); }
smooth('line', 22);
for (let turn = 0; turn < 2; turn++) for (let i = N - 1; i >= 0; i--) points[i].speed = Math.min(points[i].speed, Math.sqrt(at(i + 1).speed ** 2 + 2 * 15 * STEP));
smooth('speed', 5);

export const wrap = (i) => ((i % N) + N) % N;
export const point = at;

/** Het dichtstbijzijnde punt, alleen in de buurt van het vorige: zo kun je geen stuk overslaan. */
export function nearest(x, z, near) {
  let best = near, dist = Infinity;
  for (let k = -18; k <= 30; k++) {
    const p = at(near + k), d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < dist) { dist = d; best = wrap(near + k); }
  }
  const p = at(best);
  return { i: best, side: (x - p.x) * p.nx + (z - p.z) * p.nz };
}
/** Afstand tot de baan, voor bomen en borden. */
export const clear = (x, z) => Math.sqrt(points.reduce((d, p, i) => (i % 6 ? d : Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2)), Infinity));
