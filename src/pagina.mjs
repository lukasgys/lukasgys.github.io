// Schrijft index.html uit de gegevens hieronder.
import { writeFileSync } from 'node:fs';
import { points } from './track.js';

const F = 'https://www.figma.com/design/', L = `${F}humpluMSmWidmJHkqiQh7j?node-id=`, G = 'https://github.com/r1075032/', W = 'https://r1075032.github.io/';
const panels = [
  { id: 'summerbody', name: 'Summer Body', bg: '#ffcf33', on: '#17123b', site: 'Summerbody', figma: `${F}po4GE6iprBtqD2gnZKXT7f`, gsm: 'Summer Body toont dat je level 4 haalde en doet de nieuwe oefening voor',
    text: ['Een app om thuis te trainen zonder materiaal, gebouwd vanuit mijn eigen sport. Je kiest hoeveel tijd je hebt en een figuur doet elke herhaling voor. Word je sterker, dan krijg je een zwaardere oefening.', 'Mijn eerste versie bleef online leeg en vergat je voortgang. Nu werkt de app zonder internet, in drie talen en met 133 automatische tests.'], did: ['UX', 'UI', 'frontend'], tech: 'React, TypeScript, Vite en Capacitor' },
  { id: 'keeting', name: 'De Keeting', bg: '#bf3416', on: '#ffffff', site: 'de-keeting-community-hub', figma: `${L}5-217`, voor: 1,
    text: ['Een voorstel voor de site van een vzw in Mechelen waar iedereen welkom is voor een maaltijd, kledij of een babbel. Het is niet de officiële site.', 'Bezoekers willen weten of er open is. Dat staat nu groot in de tekstballon uit het logo. Medewerkers passen uren en activiteiten zelf aan via een WordPress-thema in PHP.'], did: ['UX', 'UI', 'frontend', 'PHP'], tech: 'React, TypeScript, WordPress en PHP' },
  { id: 'squadzone', name: 'SquadZone', bg: '#17123b', on: '#ffffff', site: 'teachablemachine', figma: `${L}5-189`, voor: 1,
    text: ['Een spel dat je squats telt via je webcam. Een model herkent je houding in de browser zelf, dus je camerabeeld blijft op je toestel.', 'Je squat op twee meter van je scherm. Daarom zijn de letters en de teller zo groot. Je kan ook spelen zonder camera.'], did: ['UX', 'UI', 'frontend'], tech: 'JavaScript, TensorFlow.js en Teachable Machine' },
  { id: 'bmwave', name: 'BMWave', bg: '#0a50c0', on: '#ffffff', site: 'BMWave-Website', figma: `${L}5-113`, voor: 1,
    text: ['Schoolproject over muziek die je rijstijl volgt. Schuif de snelheid op en de muziek in je browser speelt sneller.'], did: ['UX', 'UI', 'frontend'], tech: 'HTML, CSS, JavaScript en Web Audio' },
  { id: 'atlp', name: 'ATLP', bg: '#14663a', on: '#ffffff', site: 'ATLP', figma: `${L}5-141`, voor: 1,
    text: ['Vernieuwing van de site van een ontwerpbureau voor tuin en landschap. De eerste versie zei niet wat het bureau doet. Nu staan de handgetekende plannen centraal.'], did: ['UX', 'UI', 'frontend'], tech: 'HTML en CSS' },
];
const more = [
  { id: 'va', name: 'Vertaaldiensten VA', site: 'VertaaldienstenVA', figma: `${L}5-169`, text: 'Site voor een beëdigd vertaler. Je ziet meteen een documenttitel in het Georgisch, Russisch en Nederlands.' },
  { id: 'fumbleapp', name: 'Fumble app', site: 'Lab1-App', figma: `${L}5-57`, text: 'Groepsproject met Pixel &amp; Code. Een app voor een studentenclub, met shop, winkelwagen en events.' },
  { id: 'fumblesite', name: 'Fumble website', site: 'Lab1-Project', figma: `${L}5-85`, text: 'Groepsproject met Pixel &amp; Code. De website bij de app. Bezoekers stellen zelf een ruil samen.' },
];
const img = (id, alt, extra = '') => `<img src="images/${id}.webp" alt="${alt}" width="1440" height="900" loading="lazy"${extra}>`;
const links = (p) => `<ul class="links"><li><a class="main" href="${W}${p.site}/">Bekijk ${p.name}</a></li><li><a href="${G}${p.site}">Code<span class="sr"> van ${p.name}</span></a></li><li><a href="${p.figma}">Ontwerp in Figma<span class="sr"> van ${p.name}</span></a></li></ul>`;
const panel = (p) => `<article class="panel" id="${p.id}" style="--bg:${p.bg};--on:${p.on}" data-beeld="images/${p.id}-na.webp"><div class="in"><div class="txt"><h3>${p.name}</h3>${p.text.map((t) => `<p>${t}</p>`).join('')}<p class="tech">${p.did.join(', ').replace(/, ([^,]*)$/, ' en $1')}, gemaakt met ${p.tech}.</p>${links(p)}</div>
<div class="show">${p.voor ? `<div class="compare">${img(`${p.id}-na`, `Nieuwe versie van ${p.name}`)}${img(`${p.id}-voor`, `Eerste versie van ${p.name}`, ' class="old"')}<input type="range" min="0" max="100" value="38" aria-label="Vergelijk de eerste met de nieuwe versie van ${p.name}"><span class="bar" aria-hidden="true"><svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19l-9 9 9 9M34 19l9 9-9 9"/></svg></span></div><p class="names"><span>Eerste ronde</span><span>Nu</span></p>` : `<div class="duo">${img(`${p.id}-na`, `Startscherm van ${p.name}`)}<img src="images/${p.id}-gsm.webp" alt="${p.gsm}" width="390" height="844" loading="lazy" class="gsm"></div>`}</div></div></article>`;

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
  ['ux', 'UX', 'Eerst de vraag', 'Wat wil een piloot weten als hij over de streep komt? Of hij sneller was. Die tijd krijgt dus de meeste plaats, en er is maar één knop.'],
  ['ui', 'UI', 'Dan het beeld', 'Kleur, letters en ritme geven het karakter. De cijfers staan groot, zodat je ze ook in één blik leest. Deze stopwatch werkt: probeer hem.'],
  ['frontend', 'Frontend', 'Dan de code', 'Ik bouw mijn ontwerpen zelf, met HTML, CSS en JavaScript of met React en TypeScript. Zo weet ik tijdens het tekenen al wat haalbaar is.'],
  ['backend', 'Backend', 'En wat ik nu oefen', 'Ik leer PHP en databases, zodat ik ook de achterkant begrijp. Dit is een oefening: op deze pagina bewaart je browser de tijd zelf.'],
];

writeFileSync('index.html', `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Lukas Gys, elke ronde beter</title>
<meta name="description" content="Portfolio van Lukas Gys, student Digital Experience Design in Mechelen. UX, UI en frontend, en een kartcircuit waar je zelf op rijdt. Op zoek naar een stage in IT.">
<meta name="theme-color" content="#a3adff">
<meta property="og:title" content="Lukas Gys, elke ronde beter">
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
<div class="hero-text"><h1><span>Elke</span> <span>ronde</span> <span>beter.</span></h1><p>Ik ben Lukas Gys. Ik studeer Digital Experience Design in Mechelen en ontwerp en bouw websites en apps. Nu zoek ik een stage in IT.</p><p class="acts"><a class="btn" href="#projecten">Bekijk mijn werk</a><button class="btn second drive" type="button">Rij zelf een ronde</button></p></div>
<div class="map-text"><h2>Mijn circuit is een G, van Gys</h2><p>Een ronde rijd je nooit één keer. Je kijkt waar je tijd verloor en probeert opnieuw. Zo train ik, en zo ontwerp ik. Kies een bocht en je ziet wat eruit kwam.</p></div>
<nav class="pins" aria-label="Projecten langs het circuit">${panels.map((p) => `<a href="#${p.id}"><span>${p.name}</span></a>`).join('')}</nav>
<div class="hud" hidden><div class="lamps" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><div class="clock"><strong class="time">0:00.00</strong><span class="record"></span></div><p class="note" role="status"></p><p class="keys">Rijden met de pijltjes of ZQSD. R is opnieuw, Esc is stoppen.</p><div class="bar2"><button type="button" class="again">Opnieuw</button><button type="button" class="stop">Stoppen</button></div><div class="pad"><button type="button" data-k="left" aria-label="Naar links"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" data-k="brake">Rem</button><button type="button" data-k="right" aria-label="Naar rechts"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div></div>
</div></section>
<div class="rest">
<section class="work" id="projecten"><div class="wrap head"><h2>Projecten met een tweede ronde</h2><p>Bij de meeste zie je nog hoe ik begon. Versleep de lijn om de eerste versie met de nieuwe te vergelijken.</p></div>
<div class="stack">${panels.map(panel).join('\n')}</div>
<div class="wrap more">${more.map((p) => `<article>${img(`${p.id}-na`, `Startscherm van ${p.name}`)}<h3>${p.name}</h3><p>${p.text}</p>${links(p)}</article>`).join('\n')}</div></section>
<section class="layers" id="kunnen"><div class="wrap"><h2>Van vraag tot code</h2><p class="lead">Ik doe niet alleen websites en apps. Kijk hoe één klein onderdeel, een stopwatch voor op de kartbaan, door mijn handen gaat.</p>
<div class="bench"><div class="side"><div role="tablist" aria-label="Lagen van de stopwatch">${what.map(([id, t], i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="uit-${id}" aria-selected="${!i}">${t}</button>`).join('')}</div>${what.map(([id, , h, t], i) => `<div role="tabpanel" id="uit-${id}" aria-labelledby="tab-${id}"${i ? ' hidden' : ''}><h3>${h}</h3><p>${t}</p></div>`).join('')}</div>
<div class="deck">
<div class="layer wire"><div class="b w1"></div><div class="b big">Tijd</div><div class="b w2">Snelste tijd</div><div class="b btnlike">Knop</div><p class="memo">Was ik sneller?</p></div>
<div class="layer watch"><p>Laatste ronde</p><output>0:00.00</output><p class="best">Nog geen tijd</p><button type="button">Start</button></div>
<div class="layer code"><pre><code>${code(frontend)}</code></pre></div>
<div class="layer code php"><pre><code>${code(backend)}</code></pre></div>
</div></div>
<ul class="kit"><li><strong>UX</strong> Wireframes, iteraties en testen op computer en gsm</li><li><strong>UI</strong> Schermen, stijlen en presentaties in Figma</li><li><strong>Frontend</strong> HTML, CSS, JavaScript, TypeScript en React</li><li><strong>Backend, in opleiding</strong> PHP, databases en WordPress</li><li><strong>Verder</strong> Git, GitHub en automatische tests</li></ul></div></section>
<section class="act" id="over"><div class="hold"><div class="wrap two"><div class="say"><h2>Een front lever leer je niet in één keer</h2><p>Ik doe aan calisthenics: trainen met je eigen lichaam. Je begint met hangen en bouwt op. Datzelfde geduld heb ik voor een ontwerp dat nog niet klopt.</p><ol><li>Hangen</li><li>Optrekken</li><li>Knieën ingetrokken</li><li>Front lever</li></ol></div>
<div class="rig"><svg viewBox="26 -6 150 152" role="img" aria-label="Een figuur gaat van hangen aan een stok naar een front lever"><path class="post" d="M84 -200V6M54 12H114"/><circle class="post" cx="84" cy="12" r="3.4"/><g class="figuur"></g></svg></div></div></div></section>
<section class="me"><div class="wrap two"><img src="images/lukas.webp" alt="Lukas Gys" width="720" height="720" loading="lazy"><div><h2>Naast het scherm sta ik niet stil</h2><p>Ik ben calisthenics-atleet, ik volg F1 en ik kart graag. Uit die sport komt mijn app Summer Body. Het figuur hierboven komt uit diezelfde app en is volledig met code getekend, van de spieren tot de vingers.</p><p>Ik volg de bachelor Digital Experience Design aan Thomas More in Mechelen. Ik wil bijleren in een team dat voor echte gebruikers bouwt.</p><button class="btn drive" type="button">Rij een ronde op mijn circuit</button></div></div></section>
<section class="contact" id="contact"><div class="wrap"><h2>Rijden we de volgende ronde samen?</h2><p class="lap"></p><p>Ik zoek een stage in IT, in UX, UI of frontend. Mail me, dan maken we kennis.</p><p class="acts"><a class="btn" href="mailto:lukas.gys@hotmail.com?subject=Stage">lukas.gys@hotmail.com</a><a class="btn second" href="https://github.com/r1075032">Mijn code op GitHub</a></p></div></section>
<footer><div class="wrap">Lukas Gys, 2026. Ontworpen, getekend en gebouwd in Mechelen.</div></footer>
</div>
</main>
</body>
</html>
`);
