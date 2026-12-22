// Voor-en-na: de schuif bepaalt hoeveel je van de oude iteratie ziet.
const compare = document.querySelector('.compare');
const range = compare.querySelector('input');
const root = document.documentElement;

function slide() {
  compare.style.setProperty('--x', `${range.value}%`);
  range.setAttribute('aria-valuetext', `${range.value}% van de oude versie zichtbaar`);
}
range.addEventListener('input', slide);
slide();

// Een ander project kiezen: andere beelden, en de pagina neemt de kleur over.
function choose(input) {
  for (const pair of compare.querySelectorAll('.pair')) pair.hidden = pair.id !== `pair-${input.value}`;
  root.style.setProperty('--accent', input.dataset.accent);
  root.style.setProperty('--on', input.dataset.on);
  range.value = 50;
  slide();
}
for (const input of document.querySelectorAll('.pick input')) {
  input.addEventListener('change', () => choose(input));
  if (input.checked) choose(input);
}
