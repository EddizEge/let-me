/** The sun over the house in 'three' (used by the light plan). All times are seconds after the gate: before it, it is late at night. */
import { type Frame } from '../../contracts';
import { clamp, lerp, smooth, type Vec3 } from '../../math';

/** The button has been pressed: the night opens from the left, and it is three in the afternoon. */
export const DAWN = { from: 0.2, takes: 1.4 };
/** When the first evening, night and morning cross the house and how long each takes. */
export const SWEEP = { from: 6.2, each: 0.8, times: 3 };

/** dir = towards the sun, day = 1 full afternoon .. 0 night. It goes down on the left, comes up on the right and shines straight into all fifty rooms on its way back. */
export function houseSun(f: Frame): { dir: Vec3; day: number } {
  const s = f.beat === 4 ? (f.done < 0 ? -1 : Math.floor(f.done * 15 + 0.01) / 15) : f.beat > 4 ? 1e3 : -1, n = (s - SWEEP.from) / SWEEP.each, p = n >= 0 && n < SWEEP.times ? n % 1 : -1; // moved by hand, picture by picture
  const at = (turn: number, high: number): Vec3 => { const a = (turn * Math.PI) / 180, e = (high * Math.PI) / 180; return [-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };
  if (s < DAWN.from + DAWN.takes) { const k = clamp((s - DAWN.from) / DAWN.takes, 0, 1), e = 1 - (1 - k) ** 2.4; return { dir: at(lerp(88, 52, e), lerp(3, 25, e)), day: smooth(0, 0.62, k) }; }
  const morning = p > 0.44, k = morning ? (p - 0.44) / 0.56 : clamp(p / 0.34, 0, 1), turn = p < 0 ? 52 : morning ? lerp(-82, 52, k) : lerp(52, 86, k * k), high = p < 0 ? 25 : morning ? 4 + 21 * Math.sin(Math.min(k * 1.25, 1) * 1.5708) : lerp(25, 2, k);
  return { dir: at(turn, high), day: p < 0 ? 1 : morning ? smooth(0.05, 0.4, k) : 1 - smooth(0.35, 1, k) };
}
