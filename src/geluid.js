// Kartgeluid, live gemaakt in de browser. Alles volgt uit snelheid, gas, rem en drift.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const BASE = 90; // ontploffingen per seconde in de motorlus

function rng(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/** Een lus van losse ontploffingen. Elke slag is net anders, anders klinkt het als een orgel. */
function engineLoop(ctx, sharp, uneven, seed) {
  const rate = ctx.sampleRate, beats = 48, len = Math.round((beats / BASE) * rate), buf = ctx.createBuffer(1, len, rate), out = buf.getChannelData(0), r = rng(seed);
  for (let k = 0; k < beats; k++) {
    const at = (k + (r() - 0.5) * 0.05 * uneven) * (len / beats), power = 1 - r() * 0.45 * uneven, ring = 210 + r() * 26;
    for (let i = 0; i < rate * 0.03; i++) {
      const t = i / rate, hit = Math.exp(-t * sharp) * (1 - Math.exp(-t * 9000));
      out[(Math.floor(at) + i + len) % len] += power * (hit * Math.sin(6.283 * ring * t) + 0.55 * hit * Math.sin(6.283 * ring * 2.63 * t + 0.6) + 0.22 * Math.exp(-t * sharp * 1.8) * (r() * 2 - 1));
    }
  }
  return level(buf);
}
/** Piepende banden: een toon die trilt en breekt, met schurend rubber eroverheen. */
function squealLoop(ctx) {
  const rate = ctx.sampleRate, len = rate * 3, buf = ctx.createBuffer(1, len, rate), out = buf.getChannelData(0), r = rng(91); let p1 = 0, p2 = 0, wob = 0, rough = 0, low = 0;
  for (let i = 0; i < len; i++) {
    const n = r() * 2 - 1; wob += (n - wob) * 0.0016; rough += (Math.abs(n) - rough) * 0.004; low += (n - low) * 0.22;
    const f = 820 * (1 + wob * 1.5); p1 += (6.283 * f) / rate; p2 += (6.283 * f * 1.337) / rate;
    const grip = 0.55 + 3.2 * (rough - 0.5);
    out[i] = (Math.sin(p1) + 0.45 * Math.sin(2 * p1) + 0.2 * Math.sin(3 * p1) + 0.5 * Math.sin(p2)) * clamp(grip, 0.1, 1.2) * 0.5 + (n - low) * 0.22;
  }
  return level(seam(buf));
}
function noiseLoop(ctx, brown) {
  const rate = ctx.sampleRate, buf = ctx.createBuffer(1, rate * 2, rate), out = buf.getChannelData(0), r = rng(brown ? 7 : 13); let b = 0;
  for (let i = 0; i < out.length; i++) { const n = r() * 2 - 1; b = (b + n * 0.03) * 0.996; out[i] = brown ? b : n; }
  return level(seam(buf));
}
/** Een doffe tik per ribbel van de kerbstone. */
function bumpLoop(ctx) {
  const rate = ctx.sampleRate, len = rate * 0.4, buf = ctx.createBuffer(1, len, rate), out = buf.getChannelData(0), r = rng(5);
  for (let k = 0; k < 8; k++) for (let i = 0; i < len / 8; i++) { const t = i / rate; out[Math.floor((k * len) / 8) + i] = Math.exp(-t * 95) * (Math.sin(6.283 * 88 * t) + 0.35 * (r() * 2 - 1)) * (0.8 + 0.2 * (k % 2)); }
  return level(buf);
}
/** Laat het einde overlopen in het begin, zodat je de lus niet hoort. */
function seam(buf) {
  const d = buf.getChannelData(0), n = Math.round(buf.sampleRate * 0.12), from = d.length - n; buf.loopFrom = n / buf.sampleRate;
  for (let i = 0; i < n; i++) { const k = i / n; d[from + i] = d[from + i] * Math.sqrt(1 - k) + d[i] * Math.sqrt(k); }
  return buf;
}
function level(buf) { const d = buf.getChannelData(0); let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] /= top; return buf; }

export function createSound(ctx) {
  const master = ctx.createGain(), limit = ctx.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 9; limit.attack.value = 0.004; limit.release.value = 0.16; master.gain.value = 0; master.connect(limit).connect(ctx.destination);
  const gain = (to, v = 0) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (to, type, f, q = 0.7, db = 0) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = db; n.connect(to); return n; };
  const loop = (buf, to) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = buf.loopFrom || 0; s.connect(to); s.start(); return s; };

  // Motor: met gas scherp, zonder gas dof en pruttelend, door dezelfde uitlaat
  const engine = gain(master, 0), pipe = filter(filter(filter(engine, 'peaking', 2300, 1.6, 5), 'peaking', 980, 1.8, 7), 'peaking', 330, 1.2, 4), tone = filter(pipe, 'lowpass', 900, 0.6);
  const bite = ctx.createWaveShaper(); bite.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh(((i / 511.5) - 1) * 2.6)); bite.connect(tone);
  const pull = gain(bite), coast = gain(bite), a = loop(engineLoop(ctx, 150, 0.7, 3), pull), b = loop(engineLoop(ctx, 95, 1.6, 17), coast);
  // Banden, gras, kerbstones en wind
  const noise = noiseLoop(ctx, false), dull = noiseLoop(ctx, true);
  const squeal = gain(master), cry = loop(squealLoop(ctx), filter(squeal, 'bandpass', 1250, 0.5));
  const scrub = gain(master), scrape = filter(scrub, 'bandpass', 1500, 0.9); loop(noise, scrape);
  const grass = gain(master); loop(dull, filter(grass, 'lowpass', 620)); const pebbles = gain(master); loop(noise, filter(pebbles, 'bandpass', 2600, 0.6));
  const kerb = gain(master), ribs = loop(bumpLoop(ctx), kerb);
  const wind = gain(master); loop(noise, filter(filter(wind, 'lowpass', 1500), 'highpass', 380));

  let revs = 34, hit = 0, volume = 1;
  const to = (param, v, t, speed = 0.05) => param.setTargetAtTime(v, t, speed);
  function ping(f, t, long, loud = 0.16) { const o = ctx.createOscillator(), g = gain(master); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.008); g.gain.setValueAtTime(loud, t + long); g.gain.exponentialRampToValueAtTime(0.0001, t + long + 0.12); o.connect(g); o.start(t); o.stop(t + long + 0.15); }
  function thud(force, t) { const s = ctx.createBufferSource(), g = gain(master), f = filter(g, 'lowpass', 240 + force * 500); s.buffer = dull; g.gain.setValueAtTime(0.9 * force, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28); s.connect(f); s.start(t, 0.2, 0.3); }
  return {
    /** speed in m/s, side is de afstand tot het midden van de baan, half de halve baanbreedte */
    set({ speed, drift, gas, brake, side, half, wall }, dt, t = ctx.currentTime) {
      const v = Math.abs(speed), off = Math.abs(side) > half + 0.9, onKerb = !off && Math.abs(side) > half - 0.4, slide = off ? 0 : smooth(0.07, 0.22, Math.abs(drift)) * smooth(8, 13, v), lock = off || !brake ? 0 : smooth(7, 17, speed);
      // Een kart heeft geen versnellingen: de koppeling slipt tot de wielen de motor bijhouden
      const wanted = Math.max(gas ? 98 : 34, 40 + v * 7.8) * (1 + slide * 0.07) + (off && gas ? 14 : 0); revs += (wanted - revs) * (1 - Math.exp(-dt * (wanted > revs ? 7 : 4.5)));
      const load = gas ? 1 : 0, high = clamp((revs - 34) / 190);
      to(a.playbackRate, revs / BASE, t, 0.03); to(b.playbackRate, revs / BASE, t, 0.03); to(pull.gain, load * 0.95 + 0.05, t); to(coast.gain, (1 - load) * 0.8, t, 0.07);
      to(tone.frequency, 650 + high * 2600 + load * (900 + high * 2600), t); to(engine.gain, 0.12 - slide * 0.03 + load * 0.07 + high * 0.05, t);
      to(squeal.gain, slide * 0.44 + lock * 0.1, t, slide > 0.05 ? 0.05 : 0.09); to(cry.playbackRate, 0.84 + 0.3 * smooth(8, 22, v) - slide * 0.1 + lock * 0.08, t, 0.08);
      to(scrub.gain, slide * 0.14 + lock * 0.2, t); to(scrape.frequency, 900 + v * 38, t, 0.1);
      to(grass.gain, off ? 0.8 * clamp(v / 10) : 0, t); to(pebbles.gain, off ? 0.09 * clamp(v / 16) : 0, t); to(kerb.gain, onKerb ? 0.42 * clamp(v / 8) : 0, t, 0.02); to(ribs.playbackRate, Math.max(0.15, v / 20), t);
      to(wind.gain, 0.05 * clamp(v / 22) ** 2, t, 0.2);
      hit -= dt; if (wall && hit <= 0 && v > 4) thud(clamp(v / 18, 0.3, 1), t); if (wall) hit = 0.5;
    },
    light(n, t = ctx.currentTime) { ping(n ? 520 : 1040, t, n ? 0.12 : 0.45, 0.24); },
    lap(record, t = ctx.currentTime) { ping(1320, t, 0.07, 0.1); if (record) ping(1760, t + 0.13, 0.16, 0.1); },
    idle() { revs = 34; },
    volume(v, t = ctx.currentTime) { volume = v; to(master.gain, v * 0.8, t, 0.06); },
    get revs() { return revs; }, get level() { return volume; },
  };
}
