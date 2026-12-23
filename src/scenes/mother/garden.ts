/** Three plants on her sill and the can she waters them with. She hums while she does it: everything here keeps her time. */
import { Stuff, type Inst } from '../../contracts';
import type { Paper } from '../../kit/paper';
import { add, clamp, euler, lerp, mix3, quat, rng, smooth, type Vec3 } from '../../math';
import { here, WIN } from './room';
import { curve, type P2 } from './sheet';
import { CAN_DOWN, POUR } from './times';

export const PLANTS = 3, SPOUT: Vec3 = [0.2, 0.085, 0];
/** One plant: a clay pot, leaves on wire, a few blossoms. */
export function plant(p: Paper, k: number): void {
  const r = rng(40 + k * 7), leaf: P2[] = curve([[0, -0.004], [0.026, 0.006], [0.036, 0.034], [0.022, 0.058], [0, 0.05], [-0.022, 0.058], [-0.036, 0.034], [-0.026, 0.006]], 4, true), bloom = ['#f0d9a0', '#e9b8a4', '#f3ead6'][k];
  p.ink('#a9694a', Stuff.Card).turn([[0, 0.004], [0.04, 0.004], [0.043, 0], [0.056, 0.078], [0.063, 0.078], [0.064, 0.1], [0.055, 0.1], [0.05, 0.088], [0, 0.088]], 20);
  for (let i = 0; i < 11; i++) {
    const a = ((i + r() * 0.6) / 11) * Math.PI * 1.1 - 0.17, l = 0.075 + r() * 0.08, tip: Vec3 = [Math.cos(a) * l * 1.05, 0.092 + Math.sin(a) * l * 0.95 + 0.012, (r() - 0.4) * 0.06];
    p.ink('#6c7f56', Stuff.Card).wire([[0, 0.088, 0], mix3([0, 0.1, 0], tip, 0.55), tip], 0.0022, 4); p.ink(r() < 0.5 ? '#8fa577' : '#7e9470', Stuff.Tracing).put(tip, [(r() - 0.5) * 0.7, (r() - 0.5) * 0.9, a - Math.PI / 2 + (r() - 0.5) * 0.6], (q) => q.cut(leaf, 0.0016), 0.8 + r() * 0.45);
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.04 + (r() - 0.5) * 0.02, y = 0.215 + r() * 0.06 - Math.abs(i - 1.5) * 0.02, z = 0.02 + r() * 0.02; p.ink('#6c7f56', Stuff.Card).wire([[x * 0.2, 0.09, 0], [x * 0.7, y * 0.7, z * 0.6], [x, y, z]], 0.0018, 4);
    p.ink(bloom, Stuff.Tracing); for (let j = 0; j < 5; j++) { const a = (j / 5) * 6.283 + i; p.put([x + Math.cos(a) * 0.013, y + Math.sin(a) * 0.013, z + 0.004 + j * 0.0006], [0.2 * (r() - 0.5), 0.3 * (r() - 0.5), a - Math.PI / 2], (q) => q.cut(curve([[0, -0.008], [0.013, 0.004], [0.009, 0.018], [-0.009, 0.018], [-0.013, 0.004]], 4, true), 0.0014)); }
    p.ink('#c99f4e', Stuff.Card).put([x, y, z + 0.009], [Math.PI / 2, 0, 0], (q) => q.turn([[0.006, 0], [0.004, 0.003], [0, 0.004]], 8));
  }
}
/** Enamel, a little chipped. Its handle is at the origin, the spout to the right. */
export function can(p: Paper): void {
  p.ink('#7f97a8', Stuff.Card).turn([[0, -0.15], [0.058, -0.15], [0.061, -0.146], [0.052, -0.04], [0.046, -0.036], [0.046, -0.04], [0.05, -0.05], [0, -0.05]], 26); p.ink('#5f7687', Stuff.Card).turn([[0.0615, -0.15], [0.0625, -0.144], [0.0605, -0.138]], 26);
  p.ink('#7f97a8', Stuff.Card).wire([[0.05, -0.125, 0], [0.105, -0.075, 0], [0.165, -0.005, 0], [SPOUT[0] - 0.006, SPOUT[1] - 0.09 + 0.066, 0]], 0.0085, 8).wire([[-0.046, -0.045, 0], [-0.052, 0.0, 0], [-0.02, 0.022, 0], [0.028, 0.012, 0], [0.046, -0.04, 0]], 0.0062, 7);
  p.put([SPOUT[0], SPOUT[1] - 0.012, 0], [0, 0, -0.95], (q) => q.turn([[0.008, -0.03], [0.02, 0.004], [0.021, 0.009], [0, 0.012]], 14));
}
export const drop = (p: Paper): void => { p.ink('#bcd3dc', Stuff.Tracing).box(0.0055, 0.034, 0.0022, '', [0, 0, 0]); };

/** Where the plants stand: closer together on a narrow screen. */
export const stands = (wide: number, k: number): Vec3 => here(lerp(0.075, 0.12, wide) + k * lerp(0.15, 0.185, wide), WIN.y0 + 0.002, 0.155);
/** The can at s seconds: where its handle is and how far it is tipped (0..1). */
export function watering(s: number, wide: number): { at: Vec3; tip: number; done: number[] } {
  const over = (k: number): Vec3 => add(stands(wide, k), [-0.19, 0.335, 0.075]); let at = over(0), tip = 0; const done: number[] = [];
  for (let k = 0; k < PLANTS; k++) { const t = s - POUR[k]; if (k) at = mix3(at, over(k), smooth(-0.42, -0.08, t)); tip = Math.max(tip, smooth(-0.1, 0.12, t) * (1 - smooth(0.92, 1.12, t))); done.push(smooth(0.35, 1.1, t)); }
  const away = smooth(CAN_DOWN - 0.45, CAN_DOWN, s); return { at: add(mix3(at, here(lerp(-0.03, -0.06, wide), WIN.y0 + 0.152, 0.2), away), [0, 0.06 * Math.sin(Math.PI * away) + 0.008 * Math.sin(s * 5.1) * (1 - away), 0]), tip, done };
}
/** The three plants: thirsty ones hang a little, watered ones stand up and nod. */
export const plants = (s: number, tick: number, wide: number, kind: number, done: number[]): Inst[] => [0, 1, 2].map((k): Inst => {
  const d = done[k], up = 0.86 + 0.14 * d + 0.07 * Math.exp(-Math.max(0, s - POUR[k] - 1.05) * 4) * Math.sin(Math.max(0, s - POUR[k] - 1.05) * 15) * (s > POUR[k] + 1.05 ? 1 : 0);
  return { pos: stands(wide, k), rot: euler(0, 0.5 * k, 0.03 * Math.sin(tick * 1.1 + k * 2) + 0.05 * (1 - d)), size: [1.02 - 0.02 * d, up, 1], own: [kind + k, 0, 0, 0], seed: 0.2 + k * 0.23 };
});
/** Water: short strips of thin paper that fall from the rose into the pot. */
export function water(s: number, wide: number, kind: number, from: Vec3, tip: number): Inst[] {
  const out: Inst[] = []; if (tip < 0.7) return out;
  const pot = stands(wide, clamp(POUR.filter((t) => s > t - 0.2).length - 1, 0, 2)), ground = pot[1] + 0.13;
  for (let i = 0; i < 12; i++) { const u = (s * 2.6 + i * 0.618) % 1, x = ((i * 0.37) % 1) - 0.5, y = from[1] - u * u * 0.3 - u * 0.05; if (y < ground) continue; out.push({ pos: [from[0] + x * 0.05 + u * 0.035, y, from[2] + (((i * 0.71) % 1) - 0.5) * 0.02], rot: quat([0, 0, 1], 0.12), size: [1, 0.7 + u * 0.8, 1], own: [kind, 0, 0, 0], seed: (i * 0.37) % 1, glow: 0.12 }); }
  return out;
}
