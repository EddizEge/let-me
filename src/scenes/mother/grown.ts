/**
 * "She will see your kid grow up.": the post of a door with pencil lines on it, one for every year somebody stood there and
 * did not cheat; and the child in front of it, as tall as the next line, and the next. Room metres; done = seconds since the click.
 */
import { Stuff, type Batch, type Frame, type Stage } from '../../contracts';
import { Paper } from '../../kit/paper';
import { add, clamp, lerp, mix3, qmul, quat, rng, smooth, type Vec3 } from '../../math';
import { CHILD, pose, tall as high, troupe, type Body, type Troupe } from '../kitchen/people';
import { at } from '../../story';
import { here } from './room';
import { curve, pencil, type P2 } from './sheet';
import { CUP, GROWS, LAID, MARKS } from './times';

const PALE = { colour: '#b4cc9e', skin: '#d6e8c0' };
/** The child of the kitchen at ten, fourteen and eighteen: the same crown, the same smock (paler paper: here the light stands behind it), longer and longer legs. */
export const AGES: Body[] = [
  { ...CHILD, ...PALE, torso: 0.35, shoulder: 0.116, hem: 0.142, upper: 0.19, fore: 0.162, hand: 0.06, arm: 0.034, thigh: 0.29, shin: 0.265, leg: 0.045, foot: 0.12 },
  { ...CHILD, ...PALE, head: 0.12, torso: 0.42, skirt: 0.11, shoulder: 0.142, hem: 0.145, upper: 0.235, fore: 0.2, hand: 0.068, arm: 0.036, thigh: 0.36, shin: 0.345, leg: 0.047, foot: 0.14 },
  { ...CHILD, ...PALE, head: 0.118, torso: 0.48, skirt: 0.12, shoulder: 0.17, hem: 0.15, upper: 0.268, fore: 0.225, hand: 0.076, arm: 0.039, thigh: 0.42, shin: 0.405, leg: 0.05, foot: 0.155 },
];
/** How tall it is, crown not counted. */
export const HIGH = AGES.map(high);
const OLD: [number, string][] = [[0.86, '3'], [0.985, '5'], [1.105, '8']];
/** Half the width of the post; where it stands: next to her window, or, where the screen is narrow, a little into it. */
const HALF = 0.075, Z = 0.36;
/** On a narrow screen everybody stands a step farther from the lens. */
export const nearer = (wide: number): number => lerp(-0.19, 0, wide);
export const postAt = (wide: number, done: number): number => lerp(0.76, lerp(0.385, 0.76, wide), 1 - (1 - clamp((done - CUP + 0.55) / 0.55, 0, 1)) ** 3);
export const childAt = (wide: number): number => lerp(0.385, 0.76, wide) - lerp(0.232, 0.245, wide);

const DIGIT: Record<string, P2[][]> = {
  '0': [curve([[0, 1], [-0.32, 0.72], [-0.3, 0.25], [0, 0], [0.3, 0.26], [0.3, 0.74]], 5, true)], '1': [[[-0.18, 0.74], [0.04, 1], [0.02, 0]]], '3': [curve([[-0.24, 0.92], [0.12, 0.98], [0.2, 0.74], [-0.04, 0.55], [0.26, 0.32], [0.06, 0], [-0.26, 0.1]], 5)],
  '4': [[[0.1, 1], [-0.28, 0.34], [0.32, 0.36]], [[0.12, 0.66], [0.08, 0]]], '5': [curve([[0.24, 0.98], [-0.18, 0.96, 1], [-0.2, 0.58, 1], [0.14, 0.6], [0.26, 0.28], [0.02, 0], [-0.26, 0.08]], 5)], '8': [curve([[0.02, 0.54], [-0.24, 0.78], [0, 1], [0.24, 0.8], [0.02, 0.54], [-0.28, 0.26], [0, 0], [0.28, 0.24], [0.04, 0.53]], 5)],
};
/** Part 0: the post. 8 + i: the line of the i-th year with its number (0..2 long ago, 3..5 the ones to come). */
function post(p: Paper): void {
  const r = rng(17); p.piece(0).ink('#d5c3a0', Stuff.Card).box(HALF * 2, 2.34, 0.036, '', [0, 0, 0]); p.ink('#b99f78', Stuff.Card); for (const s of [-1, 1]) p.box(0.016, 2.34, 0.05, '', [s * (HALF - 0.004), 0, 0.004]); p.box(HALF * 2 + 0.03, 0.16, 0.052, '', [0, 0, 0.004]);
  const line = (part: number, y: number, name: string, wide: number, dark: number): void => {
    p.piece(part); const o = { r, dark, gap: 0.03, paper: [0.72, 0.65, 0.52] as Vec3, up: 0.0205 }; pencil(p, [[-HALF + 0.012, y], [-0.006, y + 0.0015]], { ...o, wide, ends: 0.05, wander: 0.001 }); let x = 0.02;
    for (const c of name) { for (const l of DIGIT[c]) pencil(p, l.map(([u, v]): P2 => [x + u * 0.033 + (v - 0.5) * 0.005, y - 0.028 + v * 0.06]), { ...o, wide: wide * 0.8, ends: 0.05, wander: 0.0006, cell: 0.003 }); x += 0.032; }
  };
  OLD.forEach(([y, name], i) => line(8 + i, y, name, 0.006, 0.5)); HIGH.forEach((y, i) => line(11 + i, y + 0.004, ['10', '14', '18'][i], 0.0115, 1));
}
const DRAWN = `void act(inout vec3 p, inout vec3 n, inout One i) { // i_own: x how many of the new lines are there, the last one so far
  float k = a_part - 11.0; if (k < -0.5) return; float u = clamp(i.own.x - k, 0.0, 1.0), at = (a_pos.x + ${HALF.toFixed(3)}) / ${(HALF * 2).toFixed(3)}; if (at > u * 1.04 - 0.02) p.z -= 0.012;
}`;
/** A pencil: point at the origin, it leans to the right and up. */
const lead = (p: Paper): void => { p.ink('#3c3830', Stuff.Card).turn([[0, 0], [0.0018, 0.007], [0, 0.007]], 8).ink('#e0c79a', Stuff.Card).turn([[0.0018, 0.007], [0.0058, 0.022], [0, 0.022]], 8).ink('#c9963c', Stuff.Card).turn([[0.0058, 0.022], [0.0058, 0.142], [0, 0.142]], 6).ink('#c89a48', Stuff.Metal).turn([[0.0063, 0.142], [0.0063, 0.152], [0, 0.152]], 8).ink('#b77a6a', Stuff.Card).turn([[0.0056, 0.152], [0.0056, 0.164], [0, 0.166]], 8); };

export interface Grown { batches: Batch[]; /** child = it still stands there. */ show(f: Frame, d: number, wide: number, child: boolean): void }
/** How tall the child is, done seconds after the click, and the little jump that takes it there. */
export function stature(d: number): { age: number; top: number; hop: number } {
  let age = 0; for (let i = 1; i < GROWS.length; i++) if (d >= GROWS[i]) age = i;
  let hop = 0; for (let i = 0; i < GROWS.length; i++) { const t = d - GROWS[i]; if (i && t > -0.17 && t < 0) hop = -0.045; else if (t >= 0 && t < 0.34) hop = (i ? 0.1 : 0.05) * Math.sin((Math.PI * t) / 0.34); }
  return { age, top: HIGH[age], hop };
}
export function createGrown(stage: Stage, when: (f: Frame) => boolean): Grown {
  let now = -1; const kids: Troupe[] = AGES.map((b, i) => troupe(stage, `grandchild ${i}`, [b], 1, { when: (f) => when(f) && now === i })), P = new Paper(); post(P); const door = stage.batch('door post', P.mesh(stage.gl), [], { rise: 'none', crooked: 0.002, boil: 0.2, act: DRAWN, when, room: 1 }), Q = new Paper(); lead(Q);
  const pen = stage.batch('pencil', Q.mesh(stage.gl), [], { rise: 'none', crooked: 0.0006, boil: 1.4, when: (f) => when(f) && (f.done > CUP || f.beat > at('mother')), room: 1 });
  return {
    batches: [...kids.map((k) => k.batch), door, pen],
    show(f, d, wide, child) {
      const x = postAt(wide, d); let drawn = 0; for (const t of MARKS) drawn += smooth(0, 0.3, d - t); const far = nearer(wide), pz = Z + far; door.set([{ pos: here(x, 0.012, pz), seed: 0.4, own: [drawn, 0, 0, 0] }]); door.count = 1;
      const s = stature(d), c = childAt(wide), come = 1 - (1 - clamp((d - GROWS[0] + 0.12) / 0.3, 0, 1)) ** 3, proud = smooth(MARKS[2] + 0.35, MARKS[2] + 0.8, d), T = f.tick, turned = quat([0, 1, 0], (1 - come) * 1.35 + (f.beat > at('mother') ? 1.4 * smooth(LAID.from - 0.17, LAID.from, f.since) : 0)), jump = s.hop > 0.02 ? 1 : 0;
      const how = pose({ lean: -0.012 + 0.012 * Math.sin(T * 1.3) + 0.05 * proud, nod: 0.02 + 0.03 * Math.sin(T * 1.1 + 1) + 0.24 * proud, at: [0, Math.min(0, s.hop), 0], armL: [-0.16 - 0.5 * jump, 0.12], armR: [0.16 + 0.5 * jump, -0.12], legL: [-0.04, 0], legR: [0.04, 0] });
      now = child && d > GROWS[0] - 0.12 ? s.age : -1; if (now >= 0) kids[now].show(f, [{ body: 0, pose: how, pos: here(c, Math.max(0, s.hop), 0.56 + far), rot: turned, seed: 0.23 }]);
      // the pencil waits next to the post, comes to every line, draws it, waits again
      const wait = add(here(x + lerp(0.02, 0.1, wide), 1.06, pz + 0.09), [0, 0.012 * Math.sin(T * 2.1), 0]); let tip = wait, k = 0; MARKS.forEach((t, i) => { const near = smooth(-0.32, -0.05, d - t) * (1 - smooth(0.42, 0.75, d - t)); if (near > k) { k = near; const y = HIGH[i] + 0.016, u = smooth(0, 0.3, d - t); tip = mix3(wait, here(x - HALF + 0.012 + u * (HALF * 2 - 0.03), y, pz + 0.04), near); } });
      const come2 = smooth(CUP, CUP + 0.4, d); pen.set([{ pos: mix3(here(x + 0.5, 1.6, pz + 0.2), tip, come2), rot: qmul(quat([0, 0, 1], -0.2 - 0.42 * k + 0.1 * k * Math.sin(T * 26)), quat([1, 0, 0], 0.3)), size: [2, 1.5, 2], seed: 0.3, glow: 0.05 }]); pen.count = 1;
    },
  };
}
/** Where her hand goes: on top of the child's head, and when that is too high, to its cheek. */
export const topOf = (d: number, wide: number): Vec3 => { const s = stature(d), c = childAt(wide), z = 0.56 + nearer(wide); return s.age < 2 ? here(c - 0.078, s.top + s.hop - 0.022, z) : here(c - 0.122, s.top + s.hop - 0.19, z); };
