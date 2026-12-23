/** The name of the piece: 'Let' by hand and a little crooked, 'Me' flawless and straight. Used at the end of the film. */
import { compose } from './letters';
import { outline, stand } from './pen';

export interface Logo { d: string; w: number; h: number; /** the middle of the space between the two words */ mid: number }
/** Capitals 100 high, in a frame with `edge` around them. loose = how far the letters stand apart, gap = how far the two words (units of the alphabet: a capital is 700 high). */
export function logo(edge = 8, weight = 55, loose = 300, gap = 1240, seed = 3): Logo {
  const scale = 100 / 700; let x = edge, d = '', mid = 0;
  for (const [text, hand] of [['Let', 1], ['Me', 0]] as const) {
    const set = compose(text, 1e6, 'left', loose), ink = { hand, weight, scale }, pen = { ...ink, hand: hand * 0.7 }; // crooked letters, but a calmer line than in small writing
    set.letters.forEach((l, i) => { const at = stand(l, i + seed, x, edge + 100, ink, 0); if (hand) at.turn += [-0.035, 0.05, -0.045][i]; for (const s of l.g.strokes) d += outline(s, at, pen); });
    if (hand) mid = x + (set.wide + gap / 2) * scale; x += (set.wide + (hand ? gap : 0)) * scale;
  }
  return { d, w: Math.round(x + edge), h: 100 + 2 * edge, mid };
}
