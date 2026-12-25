// Schrijft index.html uit de gegevens hieronder.
import { writeFileSync } from 'node:fs';
import { points } from './track.js';

const F = 'https://www.figma.com/design/', L = `${F}humpluMSmWidmJHkqiQh7j?node-id=`, G = 'https://github.com/lukasgys/', W = 'https://lukasgys.github.io/';
const panels = [
  { id: 'calicam', name: 'CaliCam', bg: '#1b52c4', on: '#ffffff', site: 'calicam', telefoons: 'Twee schermen van CaliCam: het klassement en het startscherm met een handstand van 14,4 seconden',
    text: ['Een app die je handstand, planche of front lever filmt en de tijd klokt. Je zet je telefoon neer en de app ziet zelf wanneer je begint en stopt.', 'Je volgt je vooruitgang en daagt vrienden uit in een klassement. Het is nog een testversie, voor Android en iPhone.'], did: ['UX', 'UI', 'frontend'], tech: 'Kotlin, JavaScript, MediaPipe en Supabase' },
  { id: 'summerbody', name: 'Summer Body', bg: '#0d2c3d', on: '#ffffff', site: 'Summerbody', figma: `${F}po4GE6iprBtqD2gnZKXT7f`, gsm: 'Summer Body toont dat je level 4 haalde en doet de nieuwe oefening voor',
    text: ['Een app om thuis te trainen zonder materiaal. Je kiest hoeveel tijd je hebt en een figuur doet elke oefening voor. Word je sterker, dan worden de oefeningen zwaarder.', 'Mijn eerste versie werkte niet goed: de pagina bleef leeg en je voortgang was telkens weg. Nu werkt de app ook zonder internet en in drie talen.'], did: ['UX', 'UI', 'frontend'], tech: 'React, TypeScript, Vite en Capacitor' },
  { id: 'keeting', name: 'De Keeting', bg: '#4a120f', on: '#ffffff', site: 'de-keeting-community-hub', figma: `${L}5-217`, voor: 1,
    text: ['Een voorstel voor de site van een vzw in Mechelen waar iedereen welkom is voor een maaltijd, kledij of een babbel. Het is niet de officiële site.', 'Je ziet meteen of er open is. De medewerkers kunnen de uren en activiteiten zelf aanpassen in WordPress.'], did: ['UX', 'UI', 'frontend', 'PHP'], tech: 'React, TypeScript, WordPress en PHP' },
  { id: 'squadzone', name: 'SquadZone', bg: '#14161c', on: '#ffffff', site: 'teachablemachine', figma: `${L}5-189`, voor: 1,
    text: ['Een spel dat je squats telt via je webcam. Je camerabeeld blijft op je eigen toestel.', 'De teller is groot, zodat je hem ook van twee meter ver kan lezen. Je kan ook spelen zonder camera.'], did: ['UX', 'UI', 'frontend'], tech: 'JavaScript, TensorFlow.js en Teachable Machine' },
  { id: 'bmwave', name: 'BMWave', bg: '#0a2255', on: '#ffffff', site: 'BMWave-Website', figma: `${L}5-113`, voor: 1,
    text: ['Een schoolproject over muziek in de auto. Rij je sneller, dan speelt de muziek ook sneller.'], did: ['UX', 'UI', 'frontend'], tech: 'HTML, CSS, JavaScript en Web Audio' },
  { id: 'atlp', name: 'ATLP', bg: '#0d3524', on: '#ffffff', site: 'ATLP', figma: `${L}5-141`, voor: 1,
    text: ['Een nieuwe site voor een ontwerpbureau voor tuinen en landschappen. In mijn eerste versie zag je niet goed wat het bureau doet. Nu staan hun getekende plannen vooraan.'], did: ['UX', 'UI', 'frontend'], tech: 'HTML en CSS' },
];
const more = [
  { id: 'va', name: 'Vertaaldiensten VA', site: 'VertaaldienstenVA', figma: `${L}5-169`, text: 'Een site voor een beëdigd vertaler Georgisch en Russisch.' },
  { id: 'fumbleapp', name: 'Fumble app', site: 'Lab1-App', figma: `${L}5-57`, text: 'Groepsproject met Pixel &amp; Code. Een app voor een studentenclub, met shop, winkelwagen en events.' },
  { id: 'fumblesite', name: 'Fumble website', site: 'Lab1-Project', figma: `${L}5-85`, text: 'Groepsproject met Pixel &amp; Code. De website bij de app. Je kan er zelf een ruil samenstellen.' },
];
const img = (id, alt, extra = '') => `<img src="images/${id}.webp" alt="${alt}" width="1440" height="900" loading="lazy"${extra}>`;
const links = (p) => `<ul class="links"><li><a class="main" href="${W}${p.site}/">Bekijk ${p.name}</a></li>${p.figma ? `<li><a href="${G}${p.site}">Code<span class="sr"> van ${p.name}</span></a></li><li><a href="${p.figma}">Ontwerp in Figma<span class="sr"> van ${p.name}</span></a></li>` : ''}</ul>`;
const panel = (p) => `<article class="panel" id="${p.id}" style="--bg:${p.bg};--on:${p.on}" data-beeld="images/${p.id}-na.webp"><div class="in"><div class="txt"><h3>${p.name}</h3>${p.text.map((t) => `<p>${t}</p>`).join('')}<p class="tech">${p.did.join(', ').replace(/, ([^,]*)$/, ' en $1')}, gemaakt met ${p.tech}.</p>${links(p)}</div>
<div class="show">${p.telefoons ? `<img src="images/${p.id}-telefoons.webp" alt="${p.telefoons}" width="1100" height="1215" loading="lazy" class="los">` : p.voor ? `<div class="compare">${img(`${p.id}-na`, `Nieuwe versie van ${p.name}`)}${img(`${p.id}-voor`, `Eerste versie van ${p.name}`, ' class="old"')}<input type="range" min="0" max="100" value="38" aria-label="Vergelijk de eerste met de nieuwe versie van ${p.name}"><span class="bar" aria-hidden="true"><svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19l-9 9 9 9M34 19l9 9-9 9"/></svg></span></div><p class="names"><span>Eerste versie</span><span>Nu</span></p>` : `<div class="duo">${img(`${p.id}-na`, `Startscherm van ${p.name}`)}<img src="images/${p.id}-gsm.webp" alt="${p.gsm}" width="390" height="844" loading="lazy" class="gsm"></div>`}</div></div></article>`;

const pick = points.filter((_, i) => i % 9 === 0).map((p) => `${(p.x / 2 + 32).toFixed(1)} ${(p.z / 2 + 32).toFixed(1)}`), track = `M${pick.slice(4).concat(pick.slice(0, 4)).join('L')}Z`;
const code = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const frontend = `knop.addEventListener('click', () => {
  if (!start) {
    start = performance.now();
    knop.textContent = 'Stop';
    return;
  }
  const tijd = performance.now() - start;
  if (tijd < snelste) bewaar(tijd);
  start = 0;
});`;
const backend = `$vraag = $db->prepare(
  'INSERT INTO rondes (piloot, tijd)
   VALUES (?, ?)'
);
$vraag->execute([$piloot, $tijd]);

$top = $db->query(
  'SELECT piloot, MIN(tijd) AS snelste
   FROM rondes GROUP BY piloot
   ORDER BY snelste LIMIT 3'
)->fetchAll();`;
const what = [
  ['ux', 'UX', 'Eerst het idee', 'Ik begin met een schets. Bij een stopwatch wil je vooral de tijd zien, dus die maak ik het grootst.'],
  ['ui', 'UI', 'Dan het ontwerp', 'In Figma kies ik de kleuren en de letters. Deze stopwatch werkt echt, probeer hem maar.'],
  ['frontend', 'Frontend', 'Dan de code', 'Ik bouw mijn ontwerpen zelf, met HTML, CSS en JavaScript of met React en TypeScript.'],
  ['backend', 'Backend', 'Dit leer ik nu', 'Ik ben bezig met PHP en databases. Deze code is een oefening. Op deze pagina bewaart je browser de tijd.'],
];

writeFileSync('index.html', `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Lukas Gys, portfolio</title>
<meta name="description" content="Portfolio van Lukas Gys, student Digital Experience Design in Mechelen. Websites en apps, UX, UI en frontend, en een kartcircuit waar je zelf op rijdt.">
<meta name="theme-color" content="#0a1128">
<meta property="og:title" content="Portfolio van Lukas Gys">
<meta property="og:description" content="UX, UI en frontend, en een kartcircuit waar je zelf op rijdt.">
<meta property="og:image" content="${W}share/portfolio.jpg">
<meta property="og:url" content="${W}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/archivo-latin-wdth-italic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
<script type="module" src="assets/main.js"></script>
</head>
<body>
<a class="skip" href="#projecten">Naar de projecten</a>
<header class="top"><a class="name" href="#start"><svg class="mini" viewBox="0 0 64 64" aria-hidden="true"><path d="${track}"/><path class="done" d="${track}"/><circle r="5"/></svg>Lukas Gys</a><nav aria-label="Hoofdmenu"><a href="#projecten">Projecten</a><a href="#kunnen">Wat ik kan</a><a href="#over">Over mij</a><a class="cta" href="#contact">Contact</a></nav></header>
<main>
<section class="hero" id="start">
<div class="stage"><img class="poster" src="images/circuit.webp" alt="" width="1600" height="900"><canvas aria-hidden="true"></canvas>
<div class="lamps startlamps" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
<div class="hero-text"><h1><span>Lukas</span> <span>Gys</span></h1><p>Ik studeer Digital Experience Design in Mechelen. Ik ontwerp en bouw websites en apps.</p><p class="acts"><a class="btn" href="#projecten">Bekijk mijn werk</a><button class="btn second drive" type="button">Rij zelf een ronde</button></p></div>
<div class="map-text"><h2>Kies een project</h2><p>Klik op een project om het te bekijken.</p></div>
<nav class="pins" aria-label="Projecten langs het circuit">${panels.map((p) => `<a href="#${p.id}"><span>${p.name}</span></a>`).join('')}</nav>
<div class="hud" hidden><div class="lamps" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><div class="clock"><strong class="time">0:00.00</strong><span class="record"></span></div><p class="note" role="status"></p><p class="keys">Rijden met de pijltjes of ZQSD. R is opnieuw, M is geluid, Esc is stoppen.</p><div class="bar2"><button type="button" class="sound" aria-label="Geluid" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="box" d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path class="on" d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/><path class="off" d="M16 9.500l5 5M21 9.500l-5 5"/></svg></button><button type="button" class="again">Opnieuw</button><button type="button" class="stop">Stoppen</button></div><div class="pad"><button type="button" data-k="left" aria-label="Naar links"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" data-k="brake">Rem</button><button type="button" data-k="right" aria-label="Naar rechts"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div></div>
</div></section>
<div class="rest">
<section class="work" id="projecten"><div class="wrap head"><h2>Projecten</h2><p>Bij de meeste zie je ook mijn eerste versie. Versleep de lijn om ze te vergelijken.</p></div>
<div class="stack">${panels.map(panel).join('\n')}</div>
<div class="wrap more">${more.map((p) => `<article>${img(`${p.id}-na`, `Startscherm van ${p.name}`)}<h3>${p.name}</h3><p>${p.text}</p>${links(p)}</article>`).join('\n')}</div></section>
<section class="layers" id="kunnen"><div class="wrap"><h2>Wat ik kan</h2><p class="lead">Ik doe ook UX, UI en frontend. Hier zie je hoe ik een stopwatch maak, van schets tot code.</p>
<div class="bench"><div class="side"><div role="tablist" aria-label="Lagen van de stopwatch">${what.map(([id, t], i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="uit-${id}" aria-selected="${!i}">${t}</button>`).join('')}</div>${what.map(([id, , h, t], i) => `<div role="tabpanel" id="uit-${id}" aria-labelledby="tab-${id}"${i ? ' hidden' : ''}><h3>${h}</h3><p>${t}</p></div>`).join('')}</div>
<div class="deck">
<div class="layer wire"><div class="b w1"></div><div class="b big">Tijd</div><div class="b w2">Snelste tijd</div><div class="b btnlike">Knop</div><p class="memo">Tijd het grootst</p></div>
<div class="layer watch"><p>Laatste ronde</p><output>0:00.00</output><p class="best">Nog geen tijd</p><button type="button">Start</button></div>
<div class="layer code"><pre><code>${code(frontend)}</code></pre></div>
<div class="layer code php"><pre><code>${code(backend)}</code></pre></div>
</div></div>
<ul class="kit"><li><strong>UX</strong> Wireframes, iteraties en testen op computer en gsm</li><li><strong>UI</strong> Schermen, stijlen en presentaties in Figma</li><li><strong>Frontend</strong> HTML, CSS, JavaScript, TypeScript en React</li><li><strong>Backend, in opleiding</strong> PHP, databases en WordPress</li><li><strong>Verder</strong> Git, GitHub en automatische tests</li></ul></div></section>
<section class="act" id="over"><div class="hold"><div class="wrap two"><div class="say"><h2>Front lever</h2><p>In mijn vrije tijd doe ik aan calisthenics. Dat is trainen met je eigen lichaamsgewicht. Zo bouw je een front lever op:</p><ol><li>Hangen</li><li>Knieën ingetrokken</li><li>Eén been gestrekt</li><li>Front lever</li></ol></div>
<div class="rig"><canvas width="900" height="810" role="img" aria-label="Een atleet gaat van hangen aan een stang naar een front lever"></canvas><noscript><img src="images/lever/60.webp" alt="Een atleet houdt een front lever" width="900" height="810"></noscript></div></div></div></section>
<section class="me"><div class="wrap two"><img src="images/lukas.webp" alt="Lukas Gys" width="720" height="720" loading="lazy"><div><h2>Over mij</h2><p>Ik ben Lukas. Ik studeer Digital Experience Design aan Thomas More in Mechelen.</p><p>In mijn vrije tijd doe ik aan calisthenics. Af en toe ga ik karten en ik kijk graag naar F1.</p><p>Omdat ik zelf veel train, heb ik ook een app gemaakt om thuis te trainen: Summer Body.</p><button class="btn drive" type="button">Rij een ronde</button></div></div></section>
<section class="contact" id="contact"><img class="photo" src="images/kart.webp" alt="" width="1920" height="1080" loading="lazy"><div class="wrap"><h2>Contact</h2><p>Heb je een vraag of wil je samenwerken? Stuur me een mail.</p><p class="acts"><a class="btn" href="mailto:lukas.gys@hotmail.com">lukas.gys@hotmail.com</a><a class="btn second" href="https://github.com/lukasgys">Mijn code op GitHub</a></p></div></section>
<footer><div class="wrap">Lukas Gys, 2026</div></footer>
</div>
</main>
</body>
</html>
`);
