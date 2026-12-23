/**
 * The light behind the windows of 2048: over each of the three hangs the lamp of 2026. As long as they talk to each other it only burns. Whoever calls you and does not
 * get you gets it on the line: it turns to that ear and speaks. Yours goes out, and what is left in your room is blue. House metres, painted light.
 */
import { Stuff, type Frame, type Inst } from '../../contracts';
import type { Paper } from '../../kit/paper';
import { add, lerp, mix3, mul, qmul, qrot, quat, smooth, type Vec3 } from '../../math';
import { at } from '../../story';
import { CROWN } from '../kitchen/people';
import { evening, into, type Glow, type Place, type Trio } from './call';
import { voice } from './thread';
import { CALL } from './times';

/** Where the lamp hangs: in the narrow houses, and in hers. */
export const BULB: Vec3 = [0.5, 2.0, -0.55], HERS: Vec3 = [-0.36, 1.86, -0.5];
const L = Stuff.Light, EACH = 64, HANG = 0.62, RIM = 0.38;
const enum Bit { Lamp, Cord, Pull, Spark, Crown }
export function indoors(p: Paper): void {
  // the shade of 2026: dark outside, gold inside; its red cord with the bead
  p.piece(Bit.Cord * EACH).ink([0.16, 0.14, 0.13], L).wire([[0, 0, 0], [0, -HANG, 0]], 0.012, 5); p.piece(Bit.Pull * EACH).ink([0.9, 0.2, 0.12], L).wire([[0, 0, 0], [0, -0.4, 0]], 0.013, 5).ink([0.8, 0.52, 0.28], L).box(0.05, 0.05, 0.03, '', [0, -0.45, 0]);
  p.piece(Bit.Lamp * EACH).ink([0.15, 0.175, 0.17], L).turn([[RIM, -0.3], [0.088, -0.014], [0.05, 0.03], [0, 0.034]], 30); p.piece(Bit.Lamp * EACH + 1).ink([1.0, 0.97, 0.86], L).turn([[0, -0.345], [0.14, -0.33], [0.22, -0.302], [RIM - 0.016, -0.296]], 30);
  // the crown of your child, on a head of radius 1
  p.piece(Bit.Crown * EACH).ink([1, 0.7, 0.12], L).put([0, 0, 0], [0, 0, 0.03], (q) => q.cut(CROWN.shape(1), 0.006));
  // a word on its way through the thread
  p.piece(Bit.Spark * EACH).ink([1.0, 0.86, 0.5], L).cut(Array.from({ length: 18 }, (_, i): [number, number] => [Math.cos((i / 18) * 6.2832), Math.sin((i / 18) * 6.2832)]), 0.2);
}
export const INDOORS = `void act(inout vec3 p, inout vec3 n, inout One i) { if (floor(a_part / ${EACH.toFixed(1)} + 0.001) != i.own.x) { p = vec3(0.0); return; } i.glow = i.own.x == ${Bit.Spark}.0 ? 0.9 : i.own.x < 0.5 && a_part > 0.5 ? 0.17 * i.own.y : 0.17; }`;

const during = (s: number, a: number, b: number): number => smooth(a - 0.1, a + 0.15, s) * (1 - smooth(b - 0.15, b + 0.1, s));
/** How bright the lamp burns that answers for you: it swells with every syllable it says. */
export function answers(f: Frame): number { const s = evening(f); return 0.45 + 0.55 * Math.max(s > 6.4 && f.beat === at('call') ? f.talk : 0, voice(f.t * 0.92 + 7) * 0.8 * (during(s, 7.2, 8.6) + during(s, 10.6, 11.6) + during(s, 13.6, 14.7))); }
/** How much you hope: your child calls, and for a moment some warmth comes back into your room. */
const hope = (s: number): number => smooth(CALL.rings2 + 0.1, CALL.reach2 + 0.7, s) * (1 - smooth(CALL.snap2 + 0.05, CALL.snap2 + 0.8, s));
export function windows(f: Frame): Glow {
  const s = evening(f), gone = smooth(CALL.cold[0], CALL.cold[1], s), last = smooth(CALL.snap2 + 0.1, CALL.snap2 + 1.2, s), speaks = answers(f), a = smooth(CALL.snap, CALL.snap + 0.6, s), b = smooth(CALL.snap2, CALL.snap2 + 0.6, s);
  return { hers: 0.87 + 0.2 * a * (speaks - 0.45) - 0.1 * during(s, 10.5, 15.4), yours: 0.9 - 0.16 * gone - 0.1 * last, kids: 0.8 + 0.24 * b * (speaks - 0.45), cold: gone * (1 - 0.8 * hope(s)) };
}
/** The three lamps. */
export function within(f: Frame, now: Trio): Inst[] {
  const s = evening(f) - (f.t - f.tick), T = f.tick, g = windows(f), speaks = answers(f), out: Inst[] = [];
  const part = (h: Place, bit: number, p: Vec3, z: number, x: number, big: number): Inst => ({ pos: into(h, p), rot: qmul(h.rot, qmul(quat([1, 0, 0], x), quat([0, 0, 1], z))), size: [h.k * big, h.k * big, h.k * big], own: [bit, 1, 0, 0], seed: 0.2 + bit * 0.17 });
  /** A hinge of brass: from u = 0 on it swings from one place to another, a little too far first. */
  const swing = (u: number, from: number, to: number): number => (u < 0 ? from : lerp(from, to, 1 - Math.exp(-u * 6) * Math.cos(u * 9)));
  const hang = (h: Place, at0: Vec3, big: number, lean: number, z: number, x: number, bright: number, pull: number, dim = 0): void => {
    const up: Vec3 = [at0[0], at0[1] + HANG * big, at0[2]], top = add(up, qrot(quat([0, 0, 1], lean), [0, -HANG * big, 0])), shade = part(h, Bit.Lamp, top, z, x, big), all = [shade, part(h, Bit.Cord, up, lean, 0, big), part(h, Bit.Pull, add(top, mul(qrot(qmul(quat([1, 0, 0], x), quat([0, 0, 1], z)), [pull * (RIM - 0.02), -0.29, 0.06]), big)), 0.05 * Math.sin(T * 1.2), 0, big)];
    shade.own = [Bit.Lamp, dim ? lerp(1.5 + 2.0 * bright, 0.22, dim) : 1.5 + 2.0 * bright, 0, 0]; for (const i of all) i.tint = mix3([1, 1, 1], [0.5, 0.72, 1.2], dim); out.push(...all);
  };
  const a = s - CALL.snap - 0.45, b = s - CALL.snap2 - 0.45, cold = smooth(CALL.cold[0] - 0.1, CALL.cold[0] + 0.3, s);
  hang(now.hers, HERS, 0.62, swing(a, 0, 0.16), swing(a, 0, 0.42), swing(a, -0.12, -0.72), a > 0 ? speaks : 0.4, -1);
  hang(now.kids, BULB, 0.62, swing(b, 0, -0.1), swing(b, 0, -0.55), swing(b, -0.12, -0.6), b > 0 ? speaks : 0.4, 1);
  hang(now.yours, BULB, 0.62, 0.02 * Math.sin(T * 0.7), 0, -0.12, 0.4, 1, cold);
  return out.filter(() => g.hers > 0);
}
export const crown = (head: Inst): Inst => ({ ...head, own: [Bit.Crown, 1, 0, 0], seed: 0.4 });
/** A bead of light at the place p. */
export const spark = (now: Trio, p: Vec3, size: number): Inst => ({ pos: p, rot: now.yours.rot, size: [size, size, size], own: [Bit.Spark, 1, 0, 0], seed: 0.9 });
