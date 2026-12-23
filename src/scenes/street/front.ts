/** Close to the lens: seven backs whose hands reach into the middle of the picture; then the white sheet, and the mayor, who signs it without turning the head. */
import { Stuff, type Frame, type Inst, type Lang } from '../../contracts';
import { Paper } from '../../kit/paper';
import { add, clamp, cross, dot, lerp, mad, mix3, mul, rng, smooth, sub, type Vec3 } from '../../math';
import { compose, type Letter } from '../../ui/letters';
import { NAMES } from '../../ui/text';
import { LIMBS, leaf } from '../house/puppet';
import { CROWN } from '../kitchen/people';
import { CLOCK } from './clock';
import { COST } from './times';
import { LANDS, LINES, NOTE, redHand, WHITE } from './signs';

export interface Sheet { at: Vec3; w: number; h: number; seed: number; yaw: number }
const UP = 0.27, WIDE = 1.3, SH = 0.135 * WIDE, REACH = 1.88, HANG = 1.18, rgb = (c: string): Vec3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3;
/** Shoulder and elbow (radians, 0 = hangs down, + = to the right of the picture) for a wrist at (x, y) seen from the shoulder, and where it really gets to; bend: which way the elbow points. */
function arm(x: number, y: number, l: number, bend: number): { sh: number; el: number; x: number; y: number } {
  const w = Math.hypot(x, y), d = Math.min(w, 2 * l * 0.985), b = Math.acos(clamp(d / (2 * l), 0, 1)); return { sh: Math.atan2(x, -y) - bend * b, el: bend * 2 * b, x: (x / w) * d, y: (y / w) * d };
}

/** In front of them all the two from the kitchen: you, orange card, a bare round head; and your child, green paper, with the crown it has cut itself, on a box. */
const BOX = 0.74, KID = 0.9, YOU = 9;
/** x, z, size, coat, what is on the head (0 the crown, 1 cap, 2 bun, 3 hood, 4 plait, 9 nothing: you), where the two hands go (x, y), order in which they give up: those in front of the signature first, the child last. */
const SEVEN: [number, number, number, string, number, [number, number], [number, number], number][] = [
  [-2.02, 85.1, 1.08, '#1d2029', 1, [-1.8, 2.56], [-1.26, 2.62], 4], [-1.37, 85.9, 0.97, '#211d1f', 2, [-1.24, 2.3], [-0.78, 2.42], 2], [-0.94, 86.35, 1, '#df8c20', YOU, [-1.19, 2.50], [-0.74, 2.58], 0], [-0.04, 86.7, KID, '#4f9343', 0, [-0.27, 2.72], [0.19, 2.78], 6],
  [0.60, 85.1, 1.0, '#1c211f', 3, [0.24, 2.46], [0.70, 2.42], 1], [1.28, 85.9, 1.02, '#231e24', 1, [0.76, 2.42], [1.22, 2.36], 3], [1.98, 85.1, 1.1, '#1b1e28', 2, [1.34, 2.64], [1.86, 2.54], 5],
];
const lift = (k: number): number => 0.03 + (k === KID ? BOX : 0), wrists = ([x, z, k, , , l, r]: (typeof SEVEN)[number]): { L: ReturnType<typeof arm>; R: ReturnType<typeof arm>; at: (side: -1 | 1, a: ReturnType<typeof arm>) => Vec3 } => ({ L: arm((l[0] - x) / k + SH, (l[1] - lift(k)) / k - 1.37, UP * REACH, -1), R: arm((r[0] - x) / k - SH, (r[1] - lift(k)) / k - 1.37, UP * REACH, 1), at: (side, a) => [x + (side * SH + a.x) * k, lift(k) + (1.37 + a.y) * k, z] });
const packed = (a: { sh: number; el: number }): number => Math.round((a.sh + 4) * 1000) + (a.el + 4) / 10;
export const seven = (): Inst[] => SEVEN.map((s, i) => { const [x, z, k, coat, hat, , , order] = s, w = wrists(s); return { pos: [x, lift(k), z], size: [k, k, k], tint: rgb(coat), seed: (i * 0.37 + 0.05) % 1, own: [packed(w.R), packed(w.L), hat === 0 ? 4.55 : 4.7 + order * 0.21, hat] }; });
export const heldInFront = (): Sheet[] => SEVEN.map((s, i) => { const w = wrists(s), l = w.at(-1, w.L), r = w.at(1, w.R), k = s[2]; return { at: [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2 + (0.33 + 0.03 * (i % 3)) * k, s[1] - 0.06], w: Math.max(0.74, r[0] - l[0] + 0.36) * k, h: (0.6 + 0.09 * ((i * 5) % 3)) * k, seed: (i * 0.37 + 0.05) % 1, yaw: (s[0] > 0 ? -1 : 1) * 0.1 }; });

/** The child on the cord: it has turned to the lamp, away from you, both hands on the cord, one above the other; then it lets itself fall back with all its weight. Where the palms are (its own metres, before it leans), how far it leans back and goes down on its knees. */
const TURNS = 0.66, ASTEP = 0.2, KNEES = 0.13, GRIP = { rest: { r: [0.52, 2.0], l: [0.40, 1.82], lean: 0.07, down: 0.2 }, pull: { r: [0.46, 1.44], l: [0.33, 1.27], lean: 0.29, down: 1 } } as const, SPAN = 1.44;
type Hold = (typeof GRIP)['rest'] | (typeof GRIP)['pull'];
const reaches = (g: Hold): [ReturnType<typeof arm>, ReturnType<typeof arm>] => [arm(g.r[0] - SH, g.r[1] - 1.37, UP * SPAN, 1), arm(g.l[0] + SH, g.l[1] - 1.37, UP * SPAN, 1)];
/** Where the lower of the two hands is then (world): from there the cord goes up to the lamp. */
const palm = (g: Hold): Vec3 => { const [x0, z, k] = SEVEN[3], x = g.l[0], y = g.l[1] - KNEES * g.down, c = Math.cos(g.lean), s = Math.sin(g.lean), u = x * c - y * s; return [x0 + ASTEP + u * Math.cos(TURNS) * k, lift(k) + (x * s + y * c) * k, z + u * Math.sin(TURNS) * k - 0.05]; };
export const CORD = { rest: palm(GRIP.rest), pull: palm(GRIP.pull) };
const v4 = (g: Hold): string => { const [r, l] = reaches(g); return `vec4(${[r.sh, r.el, l.sh, l.el].map((q) => q.toFixed(3)).join(', ')})`; };
/** In the dark the two hold hands: the child on its box, you beside it. Both hands lie on one line of sight, so they meet in the picture. Then the child lets go of yours, and calls the lamp. */
const HOLD = ((): { you: ReturnType<typeof arm>; kid: ReturnType<typeof arm>; reach: number } => {
  const [a, b] = [SEVEN[2], SEVEN[3]], eye: Vec3 = [0, 2.8, 95.6], reach = 1.36, at: Vec3 = [-0.45, 1.42, b[1]], k = (eye[2] - a[1]) / (eye[2] - b[1]), his: Vec3 = [at[0] * k - 0.03, eye[1] + (at[1] - eye[1]) * k - 0.02, a[1]];
  return { kid: arm((at[0] - b[0]) / b[2] + SH, (at[1] - lift(b[2])) / b[2] - 1.37, UP * reach, -1), you: arm((his[0] - a[0]) / a[2] - SH, (his[1] - lift(a[2])) / a[2] - 1.37, UP * HANG, 1), reach };
})();
/** Then they hold each other: you come close to its box, your arm goes round its back, its arm lies round your neck and its head on yours. */
const NEARER = { you: 0.22, kid: -0.12, lean: 0.20, sinks: 0.10 }, EMBRACE = ((): { you: ReturnType<typeof arm>; far: ReturnType<typeof arm>; near: ReturnType<typeof arm>; yours: number; its: number } => {
  const [a, b] = [SEVEN[2], SEVEN[3]], x = a[0] + NEARER.you, u = b[0] + NEARER.kid, yours = 1.12, its = 1.5, up = (y: number): number => (y - lift(b[2]) + NEARER.sinks) / b[2] - 1.37, back = (y: number): number => NEARER.lean * (y - lift(b[2])); // it leans: what it reaches for lies further away by so much
  return { you: arm((u - 0.02 - x) / a[2] - SH, (1.50 - lift(a[2])) / a[2] - 1.37, UP * yours, 1), far: arm((x - 0.25 - u + back(1.42)) / b[2] + SH, up(1.42), UP * its, -1), near: arm((x + 0.14 - u + back(1.42)) / b[2] - SH, up(1.40), UP * its, -1), yours, its };
})();
/** One back: everything a_part of house/puppet.ts knows, cut larger. 3 to 7: what is on the head. */
export function back(): Paper {
  const p = new Paper(), T = 0.032, cut = (part: number, z: number, o: [number, number][], c = '#ffffff', t = T): void => { p.piece(part - 1).ink(c).put([0, 0, z], [0, 0, 0], (q) => q.cut(o, t)); };
  const round = (x: number, y: number, r: number, from = 0, to = 360, k = 22): [number, number][] => Array.from({ length: k + (to - from < 360 ? 1 : 0) }, (_, i) => { const a = ((from + ((to - from) * i) / k) * Math.PI) / 180; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
  cut(1, 0, [[-0.25, 0.5], [0.25, 0.5], [0.215, 0.8], [0.19, 1.02], [0.215, 1.24], [0.215, 1.34], [0.17, 1.425], [0.07, 1.47], [0.06, 1.52], [-0.06, 1.52], [-0.07, 1.47], [-0.17, 1.425], [-0.215, 1.34], [-0.215, 1.24], [-0.19, 1.02], [-0.215, 0.8]]);
  p.piece(0).ink('#c9c4bb').box(0.012, 0.52, 0.004, '', [0, 0.52, T / 2 + 0.002]); p.piece(0).box(0.3, 0.045, 0.012, '', [0, 0.98, T / 2]); cut(1, 0.022, [[-0.12, 1.4], [0.12, 1.4], [0.105, 1.5], [-0.105, 1.5]], '#d8d3ca', 0.02);
  cut(2, 0.004, round(0, 1.63, 0.135));
  cut(3, 0.03, CROWN.shape(0.135).map(([x, y]): [number, number] => [x, y + 1.63]), CROWN.colour);
  cut(4, 0.03, [...round(0, 1.67, 0.15, 0, 180), [-0.155, 1.63], [0.155, 1.63]]); p.piece(3).ink('#e9e2d4').put([0, 1.835, 0.03], [0, 0, 0], (q) => q.cut(round(0, 0, 0.048, 0, 360, 12), T)); cut(4, 0.036, [[-0.16, 1.61], [0.16, 1.61], [0.16, 1.665], [-0.16, 1.665]], '#cfc8bb', T);
  cut(5, 0.03, [...round(0, 1.645, 0.145, -30, 210), [-0.08, 1.53], [0.08, 1.53]]); p.piece(4).put([0, 1.8, 0.045], [0, 0, 0], (q) => q.cut(round(0, 0, 0.068, 0, 360, 14), T));
  cut(6, 0.034, [...round(0, 1.655, 0.175, 0, 180), [-0.19, 1.52], [-0.15, 1.4], [0, 1.34], [0.15, 1.4], [0.19, 1.52]]);
  cut(7, 0.03, [...round(0, 1.645, 0.146, -28, 208), [-0.07, 1.52], [0.07, 1.52]]); p.piece(6).put([0, 0, 0.048], [0, 0, 0], (q) => { for (let i = 0; i < 5; i++) { q.piece(6); q.cut([[-0.045 + i * 0.004, 1.54 - i * 0.1], [0, 1.57 - i * 0.1], [0.045 - i * 0.004, 1.54 - i * 0.1], [0.03, 1.46 - i * 0.1], [0, 1.445 - i * 0.1], [-0.03, 1.46 - i * 0.1]], 0.02); } });
  const sleeve = (y0: number, w0: number, y1: number, w1: number): [number, number][] => [...round(0, y1, w1, 180, 360, 6), ...round(0, y0, w0, 0, 180, 6)];
  for (const [u, f, z, s] of [[8, 9, 0.045, 1], [10, 11, 0.05, -1]] as const) {
    cut(u, z, sleeve(1.37, 0.072, 1.1, 0.06)); cut(f, z + 0.008, sleeve(1.1, 0.06, 0.92, 0.052)); cut(f, z + 0.02, [[-0.062, 0.945], [-0.062, 0.905], [0.062, 0.905], [0.062, 0.945]], '#d9d2c4', 0.03);
    const hand: [number, number][] = [[-0.062, 0.915], [-0.078, 0.87], [-0.08, 0.815], [-0.055, 0.772], [-0.01, 0.755], [0.036, 0.768], [0.062, 0.806], [0.068, 0.842], [0.108, 0.822], [0.134, 0.838], [0.126, 0.872], [0.07, 0.905], [0.06, 0.915]]; cut(f, z + 0.014, s > 0 ? hand.map(([x, y]) => [-x, y] as [number, number]).reverse() : hand, '#fffffe'); // the mitten
    p.piece(24).ink('#c9a24f').put([s * 0.001, 1.37, z + 0.02], [Math.PI / 2, 0, 0], (q) => { q.piece(24); q.turn([[0.02, 0], [0, 0.01]], 8, false); });
  }
  // only the child has a box
  p.piece(39).ink('#c9a06b').box(0.86, BOX / KID, 0.5, 'y', [0, -BOX / KID, 0]); p.piece(39).ink('#e2c493').box(0.12, BOX / KID + 0.004, 0.506, 'y', [0, -BOX / KID, 0]);
  for (const [a, b, z] of [[12, 13, -0.02], [14, 15, -0.026]] as const) { cut(a, z, sleeve(0.86, 0.085, 0.44, 0.07)); cut(b, z - 0.004, [[-0.085, 0], [0.085, 0], [0.088, 0.05], [0.066, 0.12], ...round(0, 0.44, 0.066, 0, 180, 5), [-0.066, 0.12], [-0.088, 0.05]]); }
  return p;
}
const ANGLES = `vec2 arms(float x) { return vec2(floor(x) * 0.001 - 4.0, fract(x) * 10.0 - 4.0); }`;
/** own: right arm, left arm (shoulder and elbow in one number), when they come down, what is on the head. */
export const BACK = `${CLOCK}${LIMBS}${ANGLES}
const float CENTRE[16] = float[16](0.0, 0.0, 0.004, 0.03, 0.03, 0.03, 0.034, 0.03, 0.045, 0.053, 0.05, 0.058, -0.02, -0.024, -0.026, -0.030); // the middle of each piece of card: what lies behind it is its far edge, which we bend out so that the cold light can run along it
void act(inout vec3 p, inout vec3 n, inout One i) {
  int part = int(a_part + 0.5); float s = since(), d = done(), seed = i.seed, sunk = low(seed), joy = glad(seed), call = child(0.0), awed = awe(seed); bool kid = int(i.own.w + 0.5) == 0, you = i.own.w > 8.5; if (part >= 40) { if (!kid) p = vec3(0.0); i.tint = vec3(1.0); return; }
  if (part >= 3 && part <= 7 && part - 3 != int(i.own.w + 0.5) || part >= 20 && part <= 23) { p = vec3(0.0); return; }
  float t = d < i.own.z ? 0.0 : (d - i.own.z) / 0.85, down = ease(t), slack = 0.05 * exp(-3.0 * max(t - 1.0, 0.0)) * sin(max(t - 1.0, 0.0) * 9.0) * step(1.0, t); vec3 k = shake(seed, s); vec2 r = arms(i.own.x), l = arms(i.own.y); down = max(down, sunk);
  float a = 0.13 * (1.0 - pose(seed)) * sin(s * 7.0 + seed * 30.0), b = 0.13 * (1.0 - pose(seed)) * sin(s * 7.4 + seed * 47.0); vec4 Q = mix(vec4(r.x + a, r.y - a, l.x + b, l.y - b), vec4(0.10 + slack, -0.16, -0.10 + slack, 0.16) + vec4(0.12, -0.75, -0.12, 0.75) * sunk, down); Q += vec4(-0.25, 1.75, 0.25, -1.75) * fold(down); Q = mix(Q, vec4(2.72 + 0.15 * sin(held() * 11.0 + seed * 9.0), 0.12, -2.72 + 0.15 * sin(held() * 12.0 + seed * 5.0), -0.12), joy);
  float chill = freeze(seed) * (1.0 - call), grabs = int(i.own.w + 0.5) == 1 && i.pos.x > 0.0 ? stop() * smoothstep(1.25, 2.0, held()) * (1.0 - smoothstep(${(COST.heat + 0.75).toFixed(2)}, ${(COST.heat + 1.5).toFixed(2)}, held())) : 0.0; if (!kid && !you) Q = mix(mix(Q, vec4(0.36, -2.05, -0.36, 2.05), chill), vec4(2.72, 0.10, -2.72, -0.10), grabs);
  if (!kid && !you && awed > 0.0) { if (i.pos.x > 0.0 && seed < 0.5) Q.xy = mix(Q.xy, vec2(2.3, 2.0), awed); if (i.pos.x < 0.0) Q.zw = mix(Q.zw, vec2(-2.3, -2.0), awed); }
  float reach = mix(mix(${REACH.toFixed(2)}, ${HANG.toFixed(2)}, down), 1.45, max(joy, grabs)); float u = tug(), lean = mix(${GRIP.rest.lean.toFixed(2)}, ${GRIP.pull.lean.toFixed(2)}, u) * call, knees = mix(${GRIP.rest.down.toFixed(2)}, ${GRIP.pull.down.toFixed(2)}, u) * call; vec4 legs = vec4(0.05, 0.0, -0.05, 0.0); if (kid && call > 0.0) { Q = mix(Q, mix(${v4(GRIP.rest)}, ${v4(GRIP.pull)}, u), call); reach = mix(reach, ${SPAN.toFixed(2)}, call); Q = mix(Q, vec4(1.05, 1.35, -0.50, -0.12), awed); reach = mix(reach, 1.2, awed); lean *= 1.0 - awed; knees *= 1.0 - 0.8 * awed; legs += knees * vec4(0.55, -1.10, 0.55, -1.10); }
  float hold = sunk * (1.0 - smoothstep(0.0, 0.5, call)) * step(d, -0.5); if (kid) { Q.zw = mix(Q.zw, vec2(${HOLD.kid.sh.toFixed(3)}, ${HOLD.kid.el.toFixed(3)}), hold); if (part == 10 || part == 11) reach = mix(reach, ${HOLD.reach.toFixed(2)}, hold); Q.xy = mix(Q.xy, vec2(0.12, -0.10), hold); } if (you) { Q.xy = mix(Q.xy, vec2(${HOLD.you.sh.toFixed(3)}, ${HOLD.you.el.toFixed(3)}), hold); Q.zw = mix(Q.zw, vec2(-0.12, 0.10), hold); }
  float hug = kid || you ? (slipped() ? 0.0 : stop()) * smoothstep(${COST.hug.toFixed(2)}, ${(COST.hug + 0.75).toFixed(2)}, held()) * (1.0 - smoothstep(0.0, 0.6, call)) : 0.0; if (hug > 0.0) { if (you) { Q.xy = mix(Q.xy, vec2(${EMBRACE.you.sh.toFixed(3)}, ${EMBRACE.you.el.toFixed(3)}), hug); if (part == 8 || part == 9) reach = mix(reach, ${EMBRACE.yours.toFixed(2)}, hug); } else { Q = mix(Q, vec4(${[EMBRACE.near.sh, EMBRACE.near.el, EMBRACE.far.sh, EMBRACE.far.el].map((q) => q.toFixed(3)).join(', ')}), hug); if (part >= 8 && part <= 11) reach = mix(reach, ${EMBRACE.its.toFixed(2)}, hug); legs += hug * 0.75 * vec4(0.55, -1.10, 0.55, -1.10); } }
  float home = kid ? ease((d - 6.25) / 0.7) : 0.0; if (home > 0.0) Q.zw = mix(Q.zw, vec2(-0.42, 0.05), home); if (you) { Q.xy = mix(Q.xy, vec2(${HOLD.you.sh.toFixed(3)}, ${HOLD.you.el.toFixed(3)}) + vec2(0.10, -0.12), call); if (awed > 0.0) Q.xy = mix(Q.xy, vec2(1.72, 0.12), awed * call); if (d > 6.4) Q.xy = mix(Q.xy, vec2(0.34, 0.0), ease((d - 6.4) / 0.6)); } // your hand stays in the air where the child's was; in the end it takes it again
  vec3 q = a_pos, m = normalize(a_nor.xyz); limbs(q, m, part, vec4(-k.z * 0.5, -k.z * 0.6 + 0.10 * down * (h1(seed * 3.0) - 0.5), 0.86, 0.0), Q, legs, ${WIDE.toFixed(2)}, kid ? 1.3 : 1.0, reach, 0);
  if (part >= 2 && part <= 7) { q.y -= 0.025 * down + 0.05 * chill * (1.0 - grabs); q.x += 0.055 * lost(seed) * (1.0 - call) * sin(held() * (0.9 + h1(seed * 2.7)) + seed * 40.0); }
  q.x += 0.006 * chill * sin(held() * 37.0 + seed * 50.0); if (part == 1) q.y += 0.03 * chill * smoothstep(1.2, 1.4, q.y);
  if (kid && call > 0.0) { if (part == 10 || part == 11) q.z -= 0.13 * call; q.y -= ${KNEES.toFixed(2)} * knees; q.xy = rot(q.xy, lean); m.xy = rot(m.xy, lean); float turned = mix(${TURNS.toFixed(2)}, -0.62, awed) * call; if (part >= 2 && part <= 7) { q.xy = vec2(0.0, 1.47) + rot(q.xy - vec2(0.0, 1.47), 0.20 * awed); q.x -= 0.045 * awed; q.y -= 0.03 * awed; } q.xz = rot(q.xz, turned); m.xz = rot(m.xz, turned); i.pos.x += ${ASTEP.toFixed(2)} * call; }
  if (!kid && call > 0.0) { float y = (i.pos.x > 0.0 ? 1.0 : -1.0) * (you ? 0.25 : 0.95 - 0.70 * awed) * call; q.xz = rot(q.xz, y); m.xz = rot(m.xz, y); if (part >= 2 && part <= 7) q.y -= 0.03 * call; i.pos.x *= 1.0 + (you ? 0.0 : 0.16) * call; } bool hand = (part == 9 || part == 11) && a_pos.y < 0.9155;
  if (hug > 0.0) { if (you) { if (part == 8 || part == 9) q.z += hug * (part == 9 ? 0.48 : 0.12 + 0.34 * clamp((1.40 - a_pos.y) / 0.3, 0.0, 1.0)); if (part >= 2 && part <= 7) { q.xy = vec2(0.0, 1.47) + rot(q.xy - vec2(0.0, 1.47), -0.16 * hug); } i.pos.x += ${NEARER.you.toFixed(2)} * hug; }
    else { if (part >= 2 && part <= 7) q.xy = vec2(0.0, 1.47) + rot(q.xy - vec2(0.0, 1.47), 0.26 * hug); if (part == 10 || part == 11) q.z -= 0.62 * hug * clamp((1.45 - a_pos.y) / 0.2, 0.0, 1.0); q.y -= ${NEARER.sinks.toFixed(2)} * hug; q.xy = rot(q.xy, ${NEARER.lean.toFixed(2)} * hug); i.pos.x += ${NEARER.kid.toFixed(2)} * hug; } } // its far arm lies behind your neck
  bool rim = (kid || you) && part < 16 && a_nor.w > 0.5 && abs(a_nor.z) < 0.3; float cold = rim ? stop() * smoothstep(0.4, 1.0, held()) * smoothstep(0.05, 0.75, dot(m.xy, vec2(0.55, 0.83))) : 0.0; if (rim && a_pos.z < CENTRE[part]) q.xy += normalize(m.xy + 1e-5) * 0.012 * cold; q.xy += k.xy * vec2(1.0, 0.7); p = q * i.size; n = m; if (home > 0.0) { i.pos.x -= 0.47 * home; i.pos.z += 0.34 * home; i.pos.y -= ${BOX.toFixed(2)} * home - 0.16 * sin(3.1416 * home); }
  i.tint = kid && part < 20 ? (part == 3 ? vec3(1.0) : hand || part == 2 ? vec3(0.43, 0.68, 0.36) : i.tint) : you && part < 20 ? (hand || part == 2 ? vec3(0.925, 0.690, 0.330) : i.tint) : hand ? (h1(seed * 2.0) < 0.35 ? vec3(0.66, 0.47, 0.22) : h1(seed * 2.0) < 0.7 ? vec3(0.45, 0.54, 0.43) : vec3(0.64, 0.44, 0.40)) : part == 2 ? vec3(0.30, 0.22, 0.18) : part == 3 || part == 5 || part == 7 ? vec3(0.09, 0.07, 0.07) : part >= 12 && part <= 15 ? vec3(0.13, 0.13, 0.16) : part >= 20 ? vec3(1.0) : i.tint; if (cold > 0.0) i.tint = mix(i.tint, vec3(0.60, 0.80, 1.0) / max(vec3(uvec3(a_ink, a_ink >> 8, a_ink >> 16) & 255u) / 255.0, 0.05), cold); if ((kid || you) && part < 20) i.glow = 0.12 * cold + (you ? 0.05 - 0.02 * call : 0.03 + 0.06 * call) + (you ? 0.11 : 0.055) * (1.0 - stop()); // their colours are the same as ever, whatever the light does
}`;

// ---- the sheet and the signature ----
/** One quick loop at the bottom of the sheet, metres from its middle: handwriting, but no letter. */
const PEN: [number, number][] = [[-0.44, -0.07], [-0.2, -0.1], [0.02, 0.04], [0.09, 0.22], [-0.01, 0.30], [-0.11, 0.17], [-0.05, -0.08], [0.09, -0.15], [0.22, -0.05], [0.31, -0.09], [0.44, -0.02]], STEPS = 48;
const loop = (t: number): [number, number] => { const n = PEN.length - 1, u = clamp(t, 0, 1) * n, i = Math.min(Math.floor(u), n - 1), k = u - i, at = (j: number): [number, number] => PEN[clamp(j, 0, n)], c = (a: number, b: number, d: number, e: number): number => 0.5 * (2 * b + (d - a) * k + (2 * a - 5 * b + 4 * d - e) * k * k + (3 * b - a - 3 * d + e) * k * k * k), [p, q, r, s] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return [0.30 + 1.2 * c(p[0], q[0], r[0], s[0]), -0.90 + 1.2 * c(p[1], q[1], r[1], s[1])]; };
export const SIGNS = { from: 7.85, takes: 0.6 };
const ROWS = LINES.length;
/** Its heading, once in every language, and only the one that is spoken is shown: the word from the button, in the same letters. */
const LANGS: Lang[] = ['en', 'tr', 'es'], TITLE = 90;
function title(p: Paper, part: number, word: string): void {
  const set = compose(word, 1e6), k = Math.min(0.42, 1440 / set.wide) / 1000, w = 0.049 * k * 1000, at = (l: Letter, x: number, y: number): [number, number] => [-0.74 + (l.x + x) * k, 0.935 + y * k]; p.ink('#2e2f34', Stuff.Light);
  for (const l of set.letters) for (const s of l.g.strokes) {
    const o = Array.from({ length: s.pts.length / 2 }, (_, i) => at(l, s.pts[2 * i], s.pts[2 * i + 1])), dot = (c: [number, number], r: number): void => { p.piece(part); leaf(p, 0.0088, Array.from({ length: 10 }, (_, i): [number, number] => [c[0] + Math.cos((i / 10) * Math.PI * 2) * r, c[1] + Math.sin((i / 10) * Math.PI * 2) * r])); };
    if (s.dot || o.length < 2) { dot(o[0], w * 1.35); continue; } dot(o[0], w); dot(o[o.length - 1], w);
    for (let i = 0; i + 1 < o.length; i++) { const [a, b] = [o[i], o[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[0] - a[0]) / d, v = (b[1] - a[1]) / d, e = i ? w * 0.25 : 0; p.piece(part).face([a[0] - u * e + v * w, a[1] - v * e - u * w, 0.0088], [b[0] + v * w, b[1] - u * w, 0.0088], [b[0] - v * w, b[1] + u * w, 0.0088], [a[0] - u * e - v * w, a[1] - v * e + u * w, 0.0088]); }
  }
}
/** Which of them is spoken now: the viewer may change it at any time. */
export const spoken = (): number => Math.max(0, LANGS.indexOf(document.documentElement.lang as Lang));
export function sheet(): Paper {
  const p = new Paper(), pts = Array.from({ length: STEPS + 1 }, (_, i) => loop(i / STEPS)), r = rng(8), wave = (t: number): number => 0.0032 * Math.sin(t * 9 + 1) + 0.0022 * Math.sin(t * 23) + (r() - 0.5) * 0.005;
  const side = (x0: number, y0: number, x1: number, y1: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => { const t = i / n, w = i ? wave(t * 3 + x0 + y1) : 0, l = Math.hypot(x1 - x0, y1 - y0); return [x0 + (x1 - x0) * t + ((y1 - y0) / l) * w, y0 + (y1 - y0) * t - ((x1 - x0) / l) * w]; }), X = WHITE.w / 2, Y = WHITE.h / 2;
  p.piece(0).ink('#f4f1ea', Stuff.Light).cut([...side(-X, -Y, X, -Y, 14), ...side(X, -Y, X, Y, 18), ...side(X, Y, -X, Y, 14), ...side(-X, Y, -X, -Y, 18)], 0.012); // it shines by itself: flat, clean white; from close by one sees that it is paper
  for (let i = 0; i < 190; i++) { const x = (r() - 0.5) * 1.84, y = (r() - 0.5) * 2.54, a = r() * 6.28, l = 0.006 + r() ** 2 * 0.032, w = 0.0008 + r() * 0.0012, b = a + (r() - 0.5) * 0.9, q: [number, number] = [x + Math.cos(a) * l, y + Math.sin(a) * l], e: [number, number] = [q[0] + Math.cos(b) * l, q[1] + Math.sin(b) * l]; p.ink(['#e4ded1', '#dcd6ca', '#efe9dc', '#cdc4b4'][Math.floor(r() * 4)], Stuff.Light); for (const [g, h, k] of [[[x, y], q, a], [q, e, b]] as [number[], number[], number][]) { const u = -Math.sin(k) * w, v = Math.cos(k) * w; p.piece(2).face([g[0] - u, g[1] - v, 0.0075], [h[0] - u, h[1] - v, 0.0075], [h[0] + u, h[1] + v, 0.0075], [g[0] + u, g[1] + v, 0.0075]); } }
  // the summary: what it was no longer shows. Perfectly straight, perfectly even, too small to be read; below it a line that waits for a name
  const row = (k: number, x0: number, x1: number, y: number, h: number, c: string): void => { p.ink(c, Stuff.Light).piece(70 + k).face([x0, y - h, 0.0085], [x1, y - h, 0.0085], [x1, y + h, 0.0085], [x0, y + h, 0.0085]); }, q = rng(23);
  LANGS.forEach((l, k) => title(p, TITLE + k, NAMES[l].go)); // the one thing that can be read: what was on the button
  LINES.forEach((l, k) => { for (let x = l.from; x < l.to - 0.03; ) { const w = Math.min(0.055 + q() * 0.15, l.to - x); row(1 + k, x, x + w, l.y, 0.0135, '#9b9ca1'); x += w + 0.026; } });
  row(ROWS + 2, -0.30, 0.86, -1.045, 0.009, '#6d6e73');
  redHand((o, z) => { p.ink('#85868c', Stuff.Light).piece(71 + ROWS); leaf(p, z, o.map(([x, y]): [number, number] => [NOTE.x + (x * NOTE.high) / 0.66, NOTE.y + (y * NOTE.high) / 0.66])); }, 0.0085); for (const [x, w] of [[0.13, 0.08], [0.23, 0.04]]) row(ROWS + 1, NOTE.x + x, NOTE.x + x + w, NOTE.y - 0.03, 0.008, '#a6a7ab'); // and what your child held up: a footnote
  p.ink('#16130f', Stuff.Light); for (let i = 0; i < STEPS; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = 0.017 + 0.013 * Math.sin((i / STEPS) * Math.PI * 3) ** 2, u = (-(b[1] - a[1]) / l) * w, v = ((b[0] - a[0]) / l) * w, e = 0.12; p.piece(10 + i).face([a[0] - u - (b[0] - a[0]) * e, a[1] - v - (b[1] - a[1]) * e, 0.012], [b[0] - u, b[1] - v, 0.012], [b[0] + u, b[1] + v, 0.012], [a[0] + u - (b[0] - a[0]) * e, a[1] + v - (b[1] - a[1]) * e, 0.012]); }
  return p;
}
export const SHEET = `${CLOCK}
const float COMES[${ROWS + 3}] = float[${ROWS + 3}](${[3.42, ...LANDS.map((t) => t - 0.03), LANDS[ROWS] + 0.12].map((t) => t.toFixed(3)).join(', ')}); // the heading, the lines, the footnote, the line that waits for a name
void act(inout vec3 p, inout vec3 n, inout One i) { float d = done(); int part = int(a_part + 0.5); if (part >= ${TITLE}) { if (part - ${TITLE} != int(i.own.x + 0.5)) { p = vec3(0.0); return; } part = 70; } i.own = vec4(0.0); float since = part >= 70 ? d - COMES[part - 70] : 0.0; if (d < ${(3.3).toFixed(2)} || since < 0.0) { p = vec3(0.0); return; } if (part >= 10 && part < 70 && float(part - 10) >= (d - ${SIGNS.from.toFixed(2)}) / ${SIGNS.takes.toFixed(2)} * ${STEPS}.0) p = vec3(0.0); if (part >= 70) i.tint = vec3(mix(0.6, 1.0, smoothstep(0.0, 0.35, since)) + 0.55 * smoothstep(10.25, 10.85, d)); }`; // at the end the lens is so close that nothing but white is left
const strong = (k: number): number => { const x = clamp(k, 0, 1); return x < 0.5 ? 8 * x ** 4 : 1 - 8 * (1 - x) ** 4; };
/** The signed sheet comes to the lens (seconds after the gate, how long). */
export const COMES = { from: 10.02, takes: 0.98 };
/** The sheet steps aside, the mayor rises: while nothing is being said. */
export const ASIDE = 5.95;
/** Where the sheet is: in the middle, beside the mayor, in front of the lens. It comes at a steady rate of growth, faster and faster; the last one sees of it is the top of the signature. */
export function sheetAt(f: Frame): { at: Vec3; glow: number } {
  const d = Math.floor(f.done * 20 + 0.01) / 20, rest = mix3(add(WHITE.at, [0, 0, 0.055]), WHITE.beside, strong((d - ASIDE) / 0.85)), z = clamp((f.done - COMES.from) / COMES.takes, 0, 1), shine = 0.10 + 0.24 * smooth(3.4, 3.9, d) + 0.12 * smooth(ASIDE, ASIDE + 0.7, d); if (z <= 0) return { at: rest, glow: shine };
  const c = f.cam, side = cross(c.fwd, c.up), v = sub(rest, c.eye), D0 = dot(v, c.fwd), D1 = 0.98, t = Math.tan((c.fov * Math.PI) / 360), e = z ** 2.2, D = D0 * (D1 / D0) ** e;
  const x = lerp(dot(v, side) / D0, -c.shift[0] * t * (f.width / f.height) - 0.1 / D1, e), y = lerp(dot(v, c.up) / D0, -c.shift[1] * t - (-0.5 + D1 * t) / D1, e);
  return { at: add(mad(c.eye, c.fwd, D), add(mul(side, x * D), mul(c.up, y * D))), glow: lerp(lerp(shine, 0.66, smooth(0.2, 0.7, z)), 0.38, smooth(0.9, 1, z)) }; // in the end no brighter than the white wall the next scene opens with
}

// ---- the mayor ----
export const MAYOR = { at: [1.02, 0.95, 84.05] as Vec3, size: 1.72 };
export function mayor(): Paper {
  const p = new Paper(), T = 0.03, cut = (part: number, z: number, o: [number, number][], c = '#ffffff', t = T): void => { p.piece(part - 1).ink(c).put([0, 0, z], [0, 0, 0], (q) => q.cut(o, t)); };
  const round = (x: number, y: number, r: number, from = 0, to = 360, k = 22): [number, number][] => Array.from({ length: k + (to - from < 360 ? 1 : 0) }, (_, i) => { const a = ((from + ((to - from) * i) / k) * Math.PI) / 180; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
  const sleeve = (y0: number, w0: number, y1: number, w1: number): [number, number][] => [...round(0, y1, w1, 180, 360, 6), ...round(0, y0, w0, 0, 180, 6)];
  cut(1, 0, [[-0.24, 0.62], [0.24, 0.62], [0.27, 0.95], [0.26, 1.2], [0.23, 1.35], [0.15, 1.43], [0.05, 1.46], [0.05, 1.5], [-0.05, 1.5], [-0.05, 1.46], [-0.15, 1.43], [-0.23, 1.35], [-0.26, 1.2], [-0.27, 0.95]], '#06080f');
  cut(1, 0.022, [[-0.045, 1.02], [0, 0.98], [0.045, 1.02], [0.06, 1.44], [-0.06, 1.44]], '#efe9dc', 0.014); cut(1, 0.032, [[-0.25, 1.3], [-0.17, 1.4], [0.27, 0.93], [0.25, 0.78]], '#d99a1f', 0.014); p.piece(0).ink('#a3341f').put([0.2, 0.9, 0.05], [0, 0, 0], (q) => q.cut(round(0, 0, 0.065, 0, 360, 14), 0.02)); // a sash, and what is pinned to it
  cut(2, 0.004, round(0, 1.63, 0.135), '#dba877'); cut(3, 0.024, [[-0.2, 1.7], [0.2, 1.7], [0.2, 1.725], [0.128, 1.735], [0.12, 1.95], [-0.12, 1.95], [-0.128, 1.735], [-0.2, 1.725]], '#040507'); cut(3, 0.034, [[-0.127, 1.735], [0.127, 1.735], [0.125, 1.785], [-0.125, 1.785]], '#d99a1f', 0.02);
  for (const [u, f, z, s] of [[8, 9, 0.045, 1], [10, 11, 0.05, -1]] as const) { cut(u, z, sleeve(1.37, 0.07, 1.1, 0.058), '#0a0e19'); cut(f, z + 0.008, sleeve(1.1, 0.058, 0.9, 0.052), '#0a0e19'); cut(f, z + 0.014, [[-0.05, 0.905], [-0.058, 0.86], [-0.045, 0.81], [0, 0.79], [0.045, 0.81], [0.058, 0.86], [0.05, 0.905]], '#dba877'); if (s < 0) p.piece(10).ink('#e0b64a').box(0.022, 0.21, 0.022, '', [0.012, 0.63, z + 0.02]).piece(10).ink('#3b3632').box(0.012, 0.03, 0.012, '', [0.012, 0.602, z + 0.02]); }
  for (const [a, b, z] of [[12, 13, -0.02], [14, 15, -0.026]] as const) { cut(a, z, sleeve(0.86, 0.085, 0.44, 0.068), '#050609'); cut(b, z - 0.004, [[-0.075, 0], [0.09, 0], [0.09, 0.05], [0.06, 0.1], ...round(0, 0.44, 0.064, 0, 180, 5), [-0.06, 0.1]], '#0c0e13'); }
  const k = MAYOR.size, one = (x: number, y: number, z: number, w: number, h: number, d: number, t: number, c = '#c9a06b'): void => { p.put([x / k, (y - MAYOR.at[1]) / k, z / k], [0, t, 0], (q) => { q.piece(39).ink(c).box(w / k, h / k, d / k).ink('#e2c493'); q.piece(39).box(0.09, h / k + 0.006, d / k + 0.006, 'y'); }); }; // boxes, the same as on everybody's knees
  one(-0.40, 0.03, 0, 0.76, 0.46, 0.62, 0.05); one(0.40, 0.03, 0.02, 0.74, 0.46, 0.6, -0.06, '#b98d57'); one(0.0, 0.49, 0, 1.04, 0.46, 0.6, 0.04, '#b98d57');
  return p;
}
const LONG = 1.36;
/** own: left arm (shoulder, elbow), up on the boxes 0..1, arm put out 0..1. */
export const SIGNER = `${CLOCK}${LIMBS}
void act(inout vec3 p, inout vec3 n, inout One i) {
  if (i.own.z <= 0.0) { p = vec3(0.0); return; } int part = int(a_part + 0.5); if (part == 25) { p = vec3(0.0); return; } if (part >= 40) return; vec3 q = a_pos, m = normalize(a_nor.xyz); float reach = part == 10 || part == 11 ? mix(1.08, ${LONG.toFixed(2)}, i.own.w) : 1.0;
  limbs(q, m, part, vec4(0.0, 0.0, 0.86, 0.0), vec4(0.12, -0.2, i.own.x, i.own.y), vec4(0.06, 0.0, -0.06, 0.0), 1.25, 1.0, reach, 0); p = q * i.size; n = m;
}`;
export function mayorNow(f: Frame): Inst {
  const d = Math.floor(f.done * 20 + 0.01) / 20, k = MAYOR.size, up = 1 - (1 - clamp((d - ASIDE - 0.2) / 0.4, 0, 1)) ** 3, t = clamp((d - SIGNS.from) / SIGNS.takes, 0, 1), out = smooth(SIGNS.from - 0.32, SIGNS.from, d) * (1 - smooth(SIGNS.from + SIGNS.takes + 0.1, SIGNS.from + SIGNS.takes + 0.55, d)), pen = loop(t), s = WHITE.beside;
  const sx = MAYOR.at[0] - 0.169 * k, sy = MAYOR.at[1] + 1.37 * k, l = UP * LONG, x = (s[0] + pen[0] - sx) / k, y = (s[1] + pen[1] - sy) / k, L2 = l + 0.3 * LONG, dist = clamp(Math.hypot(x, y), L2 - l + 0.02, (l + L2) * 0.998), g = Math.acos(clamp((l * l + dist * dist - L2 * L2) / (2 * l * dist), -1, 1)), h = Math.acos(clamp((l * l + L2 * L2 - dist * dist) / (2 * l * L2), -1, 1));
  return { pos: [MAYOR.at[0], MAYOR.at[1] - (1 - up) * 3.4, MAYOR.at[2]], size: [k, k, k], seed: 0.4, own: [lerp(-0.12, Math.atan2(x, -y) + g, out), lerp(0.2, h - Math.PI, out), up, out] };
}
