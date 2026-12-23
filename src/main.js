import { createSound } from './geluid.js';
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const time = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
const store = { get: (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privévenster */ } } };
root.classList.add('js');

// Voor en na: de schuif bepaalt hoeveel je van de eerste versie ziet.
for (const box of $$('.compare')) {
  const range = $('input', box), set = () => { box.style.setProperty('--x', `${range.value}%`); range.setAttribute('aria-valuetext', `${range.value}% van de eerste versie zichtbaar`); };
  range.addEventListener('input', set); set();
}

// Eén onderdeel, vier lagen
const deck = $('.deck'), layers = $$('.layer', deck), tabs = $$('.layers [role=tab]');
function layer(n, focus) {
  layers.forEach((l, i) => { l.style.setProperty('--n', (i - n + layers.length) % layers.length); l.inert = i !== n; });
  tabs.forEach((t, i) => { t.setAttribute('aria-selected', i === n); t.tabIndex = i === n ? 0 : -1; $(`#${t.getAttribute('aria-controls')}`).hidden = i !== n; });
  if (focus) tabs[n].focus();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => layer(i));
  t.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); layer((i + d + tabs.length) % tabs.length, true); } });
});
layers.forEach((l, i) => l.addEventListener('click', () => l.inert || layer(i)));
layer(0);

// De stopwatch in de ontwerplaag werkt echt
const watch = $('.watch'), shown = $('output', watch), best = $('.best', watch), press = $('button', watch); let began = 0, ticking = 0;
const showBest = () => { const b = store.get('stopwatch'); best.textContent = b ? `Snelste: ${time(b)}` : 'Nog geen tijd'; };
press.addEventListener('click', () => {
  if (began) { const t = (performance.now() - began) / 1000, old = store.get('stopwatch'); clearInterval(ticking); began = 0; shown.textContent = time(t); press.textContent = 'Start'; if (!old || t < old) store.set('stopwatch', t); showBest(); return; }
  began = performance.now(); press.textContent = 'Stop'; ticking = setInterval(() => { shown.textContent = time((performance.now() - began) / 1000); }, 47);
});
showBest();

// Het circuit
const stage = $('.stage'), hero = $('.hero'), canvas = $('.stage canvas'), pins = $$('.pins a'), hud = $('.hud'), lamps = $$('.lamps i'), clockEl = $('.hud .time'), bestEl = $('.hud .record'), note = $('.hud .note');
let world = null, onScreen = true;
const showLap = () => { const b = store.get('ronde'); bestEl.textContent = b ? `Snelste ronde ${time(b)}` : 'Nog geen ronde'; };
function driving() { return root.classList.contains('driving'); }

let loading;
const build = () => (loading ??= loadWorld().catch((e) => { loading = null; throw e; }));
async function loadWorld() {
  const { createWorld } = await import('./world.js');
  await document.fonts?.load('italic 900 78px "Archivo Snel"').catch(() => {});
  world = await createWorld(canvas, {
    reduced: calm,
    images: $$('.panel').map((p) => p.dataset.beeld),
    onLights(n) { lamps.forEach((l, i) => { l.classList.toggle('on', i % 5 < n); l.classList.toggle('green', n === 0); }); if (n >= 0 && driving()) sound?.light(n); if (n === 0) { root.classList.add('go'); if (driving()) say('Rijden maar!'); } },
    onLap(t) { const old = store.get('ronde'); sound?.lap(!old || t < old); if (!old || t < old) { store.set('ronde', t); say(old ? `Nieuw record, ${(old - t).toFixed(2)} s sneller!` : `Je eerste ronde: ${time(t)}`); } else say(`${time(t)}. Nog ${(t - old).toFixed(2)} s te traag.`); showLap(); },
  });
  root.classList.add('world');
  return world;
}
let sayTimer = 0;
function say(text) { note.textContent = text; clearTimeout(sayTimer); sayTimer = setTimeout(() => { note.textContent = ''; }, 3500); }

const canDraw = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
async function open() {
  if (!canDraw) { root.classList.add('go', 'flat'); return; }
  try {
    await build(); measure();
    if (calm) { world.start(); world.step(1); root.classList.add('go'); world.images(); return; }
    world.run(onScreen); world.start(); setTimeout(() => world.images(), 3200);
  } catch (e) { root.classList.add('go', 'flat'); console.warn(e); }
}
if (document.readyState === 'complete') open(); else addEventListener('load', open);

// Scrollen: eerst stijgt de camera op, daarna volgen het figuur en het rondje bovenaan
const act = $('.act'), film = $('.rig canvas'), steps = $$('.act li'), dot = $('.mini circle'), mini = $('.mini .done'), whole = mini.getTotalLength(); let shownPose = -1;
mini.style.strokeDasharray = whole;

// De front lever: 61 beelden, geladen net voor je er bent
const SHOTS = 61, shots = [], pen = film.getContext('2d'); let wanted = 0, drawn = -1;
function show(v) {
  wanted = Math.round((v / 3) * (SHOTS - 1)); let best = -1; film.style.transform = `scale(${1 + 0.32 * Math.min(1, v)})`;
  shots.forEach((s, i) => { if (s.ready && (best < 0 || Math.abs(i - wanted) < Math.abs(best - wanted))) best = i; });
  if (best >= 0 && best !== drawn) { drawn = best; pen.clearRect(0, 0, film.width, film.height); pen.drawImage(shots[best], 0, 0); }
}
function fetchShots() {
  // Eerst een paar houdingen verspreid over de beweging, dan de rest ertussen
  const order = [...Array(SHOTS).keys()].sort((a, b) => (a % 10 !== 0) - (b % 10 !== 0) || a - b);
  for (const i of calm ? [SHOTS - 1] : order) { const s = new Image(); shots[i] = s; s.src = `images/lever/${String(i).padStart(2, '0')}.webp`; s.decode().then(() => { s.ready = true; show(Math.max(0, shownPose)); }).catch(() => {}); }
}
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); fetchShots(); } }, { rootMargin: '250% 0px' }).observe(act);
function measure() { world?.resize(); }
function paint() {
  const y = scrollY, h = innerHeight, max = root.scrollHeight - h, part = clamp(y / max), at = mini.getPointAtLength(part * whole);
  mini.style.strokeDashoffset = whole * (1 - part); dot.setAttribute('cx', at.x); dot.setAttribute('cy', at.y);
  const rise = clamp((y - h * 0.12) / (hero.offsetHeight - h * 1.35)); root.style.setProperty('--rise', rise.toFixed(3)); root.classList.toggle('above', rise > 0.82);
  if (world && !driving()) { world.scroll(rise); if (calm) world.draw(0.001); }
  const box = act.getBoundingClientRect(), p = clamp(-box.top / (box.height - h)), v = calm ? 3 : clamp((p - 0.06) / 0.8) * 3;
  if (Math.abs(v - shownPose) > 0.004) { shownPose = v; show(v); steps.forEach((s, i) => s.classList.toggle('now', i === Math.round(v))); }
}
function pinned() {
  if (world && root.classList.contains('above') && !driving()) pins.forEach((a, i) => { const [x, y] = world.spot(i); a.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; a.classList.toggle('left', x > innerWidth - 150); });
  if (driving()) { const { lap } = world; clockEl.textContent = lap.on ? time(lap.time) : '0:00.00'; hear(); }
}
let queued = false; const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); if (calm) pinned(); }); } };
addEventListener('scroll', later, { passive: true });
addEventListener('resize', () => { measure(); later(); });
(function loop() { if (onScreen && !calm || driving()) pinned(); requestAnimationFrame(loop); })();
paint();
new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (!calm) world?.run(onScreen); }).observe(hero);
document.addEventListener('visibilitychange', () => { if (driving()) wake(!document.hidden); if (!calm || driving()) world?.run(!document.hidden && onScreen); });
if (matchMedia('(hover: hover)').matches && !calm) hero.addEventListener('pointermove', (e) => { if (world) { world.pointer.tx = (e.clientX / innerWidth) * 2 - 1; world.pointer.ty = (e.clientY / innerHeight) * 2 - 1; } });

// Geluid tijdens het rijden
const mute = $('.sound'); let audio = null, sound = null, heard = 0;
const wake = (on) => { if (audio) (on && !store.get('stil') ? audio.resume() : audio.suspend()).catch(() => {}); };
/** Een browser laat pas geluid toe na een klik, dus dit gebeurt rechtstreeks in de klik op de knop. */
function ears() {
  const quiet = store.get('stil'); mute.setAttribute('aria-pressed', !quiet); mute.title = quiet ? 'Geluid aanzetten (M)' : 'Geluid uitzetten (M)';
  if (quiet) { sound?.volume(0); setTimeout(() => { if (store.get('stil')) wake(false); }, 250); return; }
  try { audio ??= new AudioContext({ latencyHint: 'interactive' }); wake(true); sound ??= createSound(audio); sound.volume(1); } catch (e) { console.warn(e); }
}
function hear() {
  const now = performance.now(), dt = Math.min(0.1, (now - heard) / 1000); heard = now; if (!sound || audio.state !== 'running') return;
  const { kart, input, half } = world; sound.set({ speed: kart.speed, drift: kart.drift, side: kart.side, wall: kart.wall, gas: input.gas && !input.brake, brake: input.brake, half }, dt);
}
const swap = () => { store.set('stil', store.get('stil') ? 0 : 1); ears(); };
mute.addEventListener('click', swap);

// Zelf rijden
const keys = { ArrowUp: 'gas', ArrowDown: 'brake', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'gas', KeyS: 'brake', KeyA: 'left', KeyD: 'right' }, rest = $$('.top, .hero-text, .map-text, .pins, .rest, .skip');
let back = null;
async function drive() {
  ears(); sound?.idle();
  back = document.activeElement; try { await build(); } catch { return; }
  scrollTo({ top: 0, behavior: 'instant' }); root.classList.add('driving', 'go'); rest.forEach((el) => { el.inert = true; }); hud.hidden = false; showLap(); measure(); world.images(); world.drive(true); world.run(true);
  say(matchMedia('(pointer: coarse)').matches ? 'Gas geven gaat vanzelf. Stuur met de knoppen.' : 'Wacht op groen licht'); $('.stop').focus();
}
function stop() {
  sound?.volume(0); setTimeout(() => { if (!driving()) wake(false); }, 250);
  root.classList.remove('driving'); rest.forEach((el) => { el.inert = false; }); hud.hidden = true; world.drive(false); measure(); if (calm) { world.run(false); world.step(1); } paint(); back?.focus({ preventScroll: true });
}
for (const b of $$('.drive')) b.addEventListener('click', drive);
$('.stop').addEventListener('click', stop);
$('.again').addEventListener('click', () => world.grid());
addEventListener('keydown', (e) => { if (!driving()) return; if (e.key === 'Escape') return stop(); if (e.code === 'KeyR') return world.grid(); if (e.key.toLowerCase() === 'm') return e.repeat || swap(); const k = keys[e.code]; if (k) { e.preventDefault(); world.input[k] = 1; } });
addEventListener('keyup', (e) => { const k = keys[e.code]; if (k && world) world.input[k] = 0; });
addEventListener('blur', () => { if (world) Object.assign(world.input, { left: 0, right: 0, gas: 0, brake: 0 }); });
for (const b of $$('.pad button')) {
  const k = b.dataset.k, on = (v) => (e) => { e.preventDefault(); if (world) { world.input[k] = v; world.input.gas = world.input.brake ? 0 : 1; } };
  b.addEventListener('pointerdown', on(1)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, on(0)); b.addEventListener('contextmenu', (e) => e.preventDefault());
}
