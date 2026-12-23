import { between, drawBody, painter } from './body.ts';

// Van hangen naar front lever, op een vlak van 200 breed. De stok hangt op (84, 12).
const hang = (patch) => ({ grip: true, hands: [[84, 12]], ...patch });
export const moves = [
  hang({ hip: [84, 83], shoulder: [84, 47], feet: [[84, 137]], toes: [-70] }),
  hang({ hip: [79, 55], shoulder: [80, 19.5], hands: [[84, 12, 1]], feet: [[74, 107]], toes: [-60] }),
  hang({ hip: [106, 62], shoulder: [72, 45], feet: [[99, 58, 1]], toes: [-30] }),
  hang({ hip: [105, 44], shoulder: [69, 44], feet: [[154, 44]], toes: [20] }),
];
const paint = [painter([], ['onderarm']), painter(['rug', 'biceps'], ['bovenrug', 'schouders']), painter(['rug', 'buik'], ['schouders']), painter(['rug', 'buik'], ['schouders', 'billen', 'triceps'])];

/** Tekent het figuur op een plaats tussen 0 (hangen) en 3 (front lever). */
export function pose(svg, value) {
  const v = Math.max(0, Math.min(moves.length - 1, value)), i = Math.min(moves.length - 2, Math.floor(v)), t = v - i, k = t * t * (3 - 2 * t);
  const shapes = drawBody(between(moves[i], moves[i + 1], k), paint[Math.round(v)]);
  let html = '';
  shapes.forEach((s, n) => {
    html += s.plates
      ? `<clipPath id="fk${n}"><path d="${s.d}"/></clipPath><path class="f-${s.color}" d="${s.d}"/><g clip-path="url(#fk${n})">${s.plates.map((p) => `<path class="f-${p.color}" d="${p.d}"/>`).join('')}</g>`
      : `<path class="f-${s.color}" d="${s.d}"/>`;
  });
  svg.innerHTML = html;
}
