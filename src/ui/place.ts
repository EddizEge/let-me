/** Where words, button and year stand. Upright: one column in the middle; under the table in the kitchen, at the top everywhere else. Wide: the left third. */
import { clamp, lerp, smooth } from '../math';

export interface Place {
  tall: boolean; w: number; h: number;
  /** Size of the letters, px. */
  size: number;
  /** The column of words: left edge, width; the block hangs from top or stands centred on it. */
  x: number; wide: number; y: number; hang: 'top' | 'middle'; align: 'left' | 'center';
  /** The card: its middle and its size. */
  button: { x: number; y: number; w: number; h: number };
  /** The year above the words, where it does not lie on the table. */
  year: { x: number; y: number; size: number };
}
/** The beats told in the kitchen: the cord hangs down the middle there, so the words stay below the table. */
export const KITCHEN = new Set(['lamp', 'work', 'kid', 'room', 'keep', 'end']);

/** film = the words are read in a feed, on a phone, while something else is going on: larger. */
export function place(w: number, h: number, id: string, film = false): Place {
  const tall = w < h, home = KITCHEN.has(id);
  if (tall) {
    // the squarer the screen, the closer the roofs and chimneys come to the upper edge: the words move up a little, and 'call' stands in one row above them
    const square = smooth(0.6, 0.78, w / h), size = Math.max(clamp(Math.min(w * 0.066, h * 0.034), 19, 54), film ? w * 0.0475 : 0) * (id === 'planet' ? 0.92 : 1), wide = Math.min(w - (id === 'planet' ? 28 : 40), size * (id === 'planet' ? 16 : id === 'call' && square > 0.5 ? 20 : id === 'room' && square > 0 ? 24 : 14.2)), bw = clamp(Math.min(w * 0.513, h * 0.27), 160, 330), by = Math.min(h * 0.915, h - 26 - bw * 0.19), top = Math.max(h * lerp(0.087, 0.078, square), size * lerp(2.5, 2.1, square));
    return { tall, w, h, size, x: (w - wide) / 2, wide, y: home ? h * (id === 'work' || id === 'kid' ? 0.765 : 0.785) : top, hang: home ? 'middle' : 'top', align: 'center', button: { x: w / 2, y: by, w: bw, h: bw * 0.38 }, year: { x: w / 2, y: top - size * (id === 'room' ? 0.81 : 0.88), size: size * (id === 'room' ? 0.754 : 0.82) } }; // (2076 takes over the year of 2060 where it stands)
  }
  // a phone on its side has no height to give away: the words begin higher there. A squarish screen has less room beside the picture, a very wide one has too much. In 2048 the dark sky is up there, and below it a pale city; in 2038 the lit trains pass right under the words, in 2060 the taut cord
  const low = h < 520, open = smooth(1.3, 1.65, w / h), sky = id === 'call', size = Math.max(clamp(Math.min(w * lerp(0.024, 0.0266, open), h * 0.0458), 19, 98), film ? w * 0.0265 : 0), x = Math.max(w * 0.055, 24, sky ? 0 : w / 2 - h * 0.83), room = sky ? 0.2 : id === 'mother' ? lerp(0.225, 0.2, open) : id === 'three' ? lerp(0.25, 0.268, open) : lerp(0.284, id === 'room' ? 0.3 : 0.32, open), wide = Math.min(w * room, size * 13.2), bw = clamp(size * 6.5, 150, 620), y = sky ? Math.max(h * 0.155, size * 2.2) : h * (low ? 0.2 : id === 'shout' || id === 'planet' ? 0.28 : 0.35);
  return { tall, w, h, size, x, wide, y, hang: 'top', align: 'left', button: { x: x + bw / 2 - bw * 0.03, y: h * (low ? 0.78 : 0.7), w: bw, h: bw * 0.38 }, year: { x, y: y - size * 1.2, size: size * 0.82 } };
}
