/**
 * What the parent and the child do in 2026, 2027 and 2029. Held poses and quick moves, twelve pictures a second; a pure
 * function of the frame. Room metres; the puppets' own metres start at their feet. since = before the viewer lets the lamp help, done = after it.
 */
import type { Frame } from '../../contracts';
import { add, clamp, lerp, mix3, norm, qmul, qrot, quat, smooth, sub, type Quat, type Vec3 } from '../../math';
import { at as beatNo } from '../../story';
import { GONE, HAND, lampAt, PULLS } from './lamp';
import { PARTS, reaches, tipAt } from './marks';
import { aim, between, bones, CHILD, freshly, hold, PARENT, play, pose, type Actor, type Key, type Limb, type Pose } from './people';
import { CUP, DRAWING } from './places';
import { halfway, upright } from './turn';
import { HOLDS, sliceTaken, THROWS } from './wonder';

export interface Held { at: Vec3; rot: Quat; /** bigger or smaller than it is */ k?: number; glow?: number }
export interface Act {
  actors: Actor[]; /** the pencil of the parent, the stub of the child, the paper cup (null = put away) */ pencil: Held | null; stub: Held | null; cup: Held;
  /** the child's circle, 0..1 */ circle: number; board: Held; chairs: [Held, Held]; badge: number; ball: Held | null;
  /** 0..1: how high up the child is */ aloft: number; /** seconds of wind for the papers (-1 = nobody has let the lamp do it yet) */ wind: number;
}
export const X: Vec3 = [1, 0, 0], Y: Vec3 = [0, 1, 0], Z: Vec3 = [0, 0, 1]; const WORK = beatNo('work'), KID = beatNo('kid');
/** The board with the child's sheet: at = lower middle of the sheet. */
export const BOARD: Held = (() => { const rot = quat(X, -Math.PI / 2 + DRAWING.tilt); return { at: sub(DRAWING.at, qrot(rot, [0, DRAWING.size[1] / 2, 0])), rot }; })();
/** A thing on its way from one place to the other: nothing is ever simply somewhere else. */
export const passed = (a: Held, b: Held, k: number): Held => (k <= 0 ? a : k >= 1 ? b : { at: mix3(a.at, b.at, k), rot: halfway(a.rot, b.rot, k), k: lerp(a.k ?? 1, b.k ?? 1, k) });
/** A pencil that touches the paper at tip and goes up through the hand. */
const pencilTo = (tip: Vec3, hand: Vec3): Held => ({ at: tip, rot: upright(sub(hand, tip), Z) });
const GRIP = 0.082, wave = (s: number, hz: number): number => Math.sin(s * Math.PI * 2 * hz);

/** Your parent's place behind the table and the child's on its chair, at the end of the table; behind the tower of paper; at the homework. */
export const SEAT: Vec3 = [-0.275, 0, -0.5], PERCH: Vec3 = [0.63, 0, -0.06], ASLANT = -0.3;
const LATE: Vec3 = [-0.42, 0, -0.455], WAITS: Vec3 = [0.5, 0, -0.5], HELPS: Vec3 = [-0.45, 0, -0.455];
/** 'work', in seconds of the wind (it begins when the viewer lets the lamp do the paperwork): the parent drops their shoulders, the child hops, they meet at the right of the table, up it goes, once round on the way; an aeroplane; then twice up into the air. It is up there before the lamp says 'Done.' */
const T = { gaze: 0.45, sigh: 0.9, hop: 1.02, run: 1.28, rise: 1.3, meet: 1.72, lift: 1.9, up: 2.2, fly: 2.7, land: 5.1, toss: [5.45, 6.5] }, BY: Vec3 = [0.42, 0, -0.5];
/** Once round, in four pictures: a flat puppet is nothing when it is seen from its edge, so no picture shows it so. */
const WHIRL = [0.8, 2.55, 3.7, 5.5], round = (w: number): number => (w < T.lift ? 0 : WHIRL[Math.floor((w - T.lift) * 12 + 1e-6)] ?? 0);
/** Thrown up and caught: metres above the hands (or, before it and after it, the hands go down with it), and how far the thrower's knees give. */
const tossed = (w: number): [up: number, give: number] => { for (const at of T.toss) { const x = w - at; if (x > 0 && x < 0.95) return x < 0.2 ? [0, smooth(0, 0.2, x)] : x < 0.72 ? [0.13 * (1 - ((x - 0.46) / 0.26) ** 2), 1 - smooth(0.2, 0.3, x)] : [0, Math.sin(((x - 0.72) / 0.23) * Math.PI) * 0.7]; } return [0, 0]; };
/** Aeroplane: from side to side, both of them. */
const banks = (w: number): number => 0.17 * Math.sin(((w - T.fly) * Math.PI * 2) / 1.1) * smooth(T.fly, T.fly + 0.3, w) * (1 - smooth(T.land - 0.3, T.land, w));
/** The arm that is about to begin, on the free side of the parent: its elbow on the table, the hand up in the light, the pencil standing in it. */
const RAISED: Limb = [-0.46, -2.59, 0.862, -0.862], UPWARDS = 2.9, BY_ITS_END = 0.19;
/** The child in the air, a star on two straight arms: its hips from the parent's feet, before they turn. It has to read on a telephone, so every limb has dark wall round it. */
const ALOFT: Vec3 = [0.01, 1.83, 0.035], FLIES: Pose = pose({ lean: -0.1, nod: 0.16, armL: [-2.12, -0.22], armR: [2.02, 0.3], legL: [-1.0, 0.16], legR: [1.08, -0.3] });
const HOIST: Pose = (() => { const p = pose({ at: [0, -0.03, 0], lean: 0.02, nod: 0.1, legL: [-0.12, 0], legR: [0.14, 0] }), over = ([a, b, c]: Limb): Limb => [a < 0 ? a + Math.PI * 2 : a, b, c]; return { ...p, armL: over(aim(PARENT, p, -1, [-0.135, 1.8, 0.055], -1)), armR: over(aim(PARENT, p, 1, [0.155, 1.8, 0.055], 1)) }; })();
/** Both arms on the table. */
export const RESTS: Partial<Pose> = { lean: 0.02, armL: [-0.42, 1.05, 0.55], armR: [0.42, -0.95, 0.5], gripR: 0 };
/** The child sits on two thick books on its chair, or it would not see over the table; its feet do not reach the floor. Then its head is as high as the parent's chin. */
export const UP_THERE = 0.115; const HIPS = CHILD.thigh + CHILD.shin + 0.02, perched = { at: [0, UP_THERE, 0] as Vec3, legL: [-1.5, 1.5] as [number, number], legR: [-1.28, 1.36] as [number, number] };
export const P = (p: Partial<Pose>): Pose => pose({ sit: 1, at: [0, -0.355, 0], armL: [-0.42, 0.95, 0.5], gripR: 1, ...p }), C = (p: Partial<Pose>): Pose => pose({ ...perched, turn: ASLANT, armR: [-0.35, -0.9, 0.5], ...p });
/** The pencil as it sticks in a closed hand; way = how it slants in the picture (0 = point straight down, - = leaning to the right). */
export const inHand = (p: Pose, base: Vec3, way: number, side: -1 | 1 = 1, grip = GRIP): Held => { const b = bones(PARENT, p), h = side > 0 ? b.handR : b.handL, rot = qmul(quat(Y, p.turn), qmul(quat(Z, way), quat(X, 0.2))); return { at: add(add(base, h.pos), qrot(rot, [0, -grip, 0])), rot }; };
export const LIES: Held = { at: [-0.31, 0.75, 0.02], rot: qmul(quat(Y, 0.9), quat(Z, -Math.PI / 2)) };
/** The hand writes on a sheet whose first word is at page. up: the pencil waits above it and the head is raised. */
export function writes(t: number, page: Vec3, base: Vec3, more: Partial<Pose> = {}, up = 0): { pose: Pose; pen: Held } {
  const tip = add(page, [0.05 * ((t * 0.55) % 1) + 0.004 * wave(t, 3.1) + 0.1 * up, 0.2 * up, 0.012 * wave(t, 2.3) - 0.06 * up]), way = norm([0.42, 0.72, 0.34] as Vec3), hand = add(tip, [way[0] * GRIP, way[1] * GRIP, way[2] * GRIP]);
  return { pose: hold(PARENT, P({ lean: 0.02 - 0.05 * up, nod: 0.2 - 0.3 * up, ...more }), 1, sub(hand, base), -1), pen: pencilTo(tip, hand) };
}
/** The child's hand with the stub, the point at a place in the room. */
function draws(tip: Vec3, p: Pose): { pose: Pose; pen: Held } { const hand = add(tip, [0.052, 0.07, 0.012]); return { pose: hold(CHILD, { ...p, gripL: 1 }, -1, sub(hand, PERCH), -1), pen: pencilTo(tip, hand) }; }
/** Both hands on a round thing in front of it. */
const carries = (p: Pose, base: Vec3, at: Vec3, r: number): Pose => ({ ...p, armL: aim(CHILD, p, -1, sub(add(at, [-r, 0, 0.01]), base), -1), armR: aim(CHILD, p, 1, sub(add(at, [r, 0, 0.01]), base), 1) });
/** The mouth of the child, as far as a cut out disc has one. */
const mouth = (p: Pose, base: Vec3): Vec3 => { const n = bones(CHILD, p).neck; return add(base, add(n.pos, qrot(n.rot, [-CHILD.head * 0.55, CHILD.head * 0.75, 0.03]))); };
const again = (n: number, from: number, every: number, f: (odd: boolean, i: number) => Pose, take = 0.17): Key[] => Array.from({ length: n }, (_, i): Key => ({ at: from + i * every, take, pose: () => f(i % 2 > 0, i) }));

export function acting(f: Frame): Act {
  const s = freshly(f, f.since), d = f.done < 0 ? -1 : freshly(f, f.done);
  return f.beat === 0 ? hello(d) : f.beat === WORK ? late(f, s, d) : homework(f, f.beat === KID ? s : 60, f.beat === KID ? d : 60, f.beat > KID + 1 ? 60 : f.beat > KID ? s : -1);
}

/** 2026. They work and draw; the light finds the one, then the other. d = seconds since the lamp was pulled on. */
function hello(d: number): Act {
  const dark = d < 0, t = Math.max(d, 0), a = writes(t < 1.5 ? 0.6 : t, [-0.29, 0.748, -0.06], SEAT, {}, smooth(0.33, 0.55, t) * (1 - smooth(1.5, 1.8, t)));
  // the parent: That's you.
  const hi = (o: number): Pose => P({ lean: -0.04 - 0.04 * o, nod: -0.05 + 0.12 * o, at: [0, -0.33, 0], gripR: 0, armR: [2.2, 0.92 + o, 0.15, 0.12], armL: [-0.42, 1.0, 0.5] });
  const rub = P({ lean: 0.07, at: [0, -0.37, 0], gripR: 0 }), neck = (o: number): Pose => ({ ...rub, armR: [2.6 + o * 2, 2.62 - o * 2.4, 0.2, -0.2], nod: 0.32 + o * 2 }); // the head goes down, the elbow goes up, the hand goes behind the neck
  // the model gets up in front of its face: so it stands up too, and looks at it from above
  const rises = smooth(14.55, 14.95, t), above = (o: number): Pose => { const p = pose({ lean: -0.1 - o, nod: 0.3 + o, at: [0.02, -0.02, 0], legL: [-0.1, 0], legR: [0.12, 0] }), rest = sub([-0.34, 0.76, -0.33], SEAT); return { ...p, armL: aim(PARENT, p, -1, rest, -1), armR: [2.35 + o * 2, 2.2, 0.25, -0.1] }; };
  const parent = play(t, [{ at: 0, pose: a.pose }, { at: 2.45, take: 0.3, pose: P({ ...RESTS, lean: -0.02, nod: -0.1 }) }, { at: 3.5, take: 0.3, pose: a.pose }, { at: 5.1, take: 0.3, over: 0.06, pose: P({ ...RESTS, lean: -0.03, nod: -0.06, at: [0, -0.335, 0] }) }, { at: 5.45, take: 0.25, over: 0.1, pose: hi(0.1) }, ...again(8, 5.72, 0.2, (odd) => hi(odd ? 0.42 : -0.38)),
    { at: 7.4, take: 0.35, pose: P({ ...RESTS, lean: -0.08, nod: -0.24 }) }, { at: 10.5, take: 0.35, pose: a.pose }, { at: 11.6, take: 0.42, over: 0.1, pose: neck(0) }, ...again(6, 12.15, 0.25, (odd) => neck(odd ? 0 : 0.03)), { at: 13.8, take: 0.36, pose: P({ ...RESTS, lean: -0.1, nod: -0.12 }) }, { at: 14.55, take: 0.4, over: 0.08, pose: () => above(0) }, { at: 16.0, take: 0.5, pose: () => above(0.07) }, { at: 17.4, take: 0.5, pose: () => above(0.02) }]);
  const pen = passed(passed(a.pen, LIES, t < 3.5 ? smooth(2.45, 2.7, t) : 1 - smooth(3.5, 3.8, t)), LIES, t < 10.5 ? smooth(5.05, 5.3, t) : t < 11.2 ? 1 - smooth(10.5, 10.85, t) : smooth(11.55, 11.8, t));
  // the child: And that's your kid.
  const circle = dark ? 0.1 : 0.1 + 0.3 * smooth(1.25, 2.5, t) + 0.2 * smooth(3.6, 5.0, t) + 0.4 * clamp((t - 10.9) / 3.2, 0, 1), tip = reaches(BOARD, tipAt(PARTS.circle, circle)), stretch = clamp((0.17 - tip[0]) / 0.28, 0, 1);
  const at = draws(tip, C({ lean: 0.62 + 0.36 * stretch, nod: 0.1 - 0.1 * stretch, at: [-0.05 - 0.3 * stretch, UP_THERE + 0.05 + 0.07 * stretch, 0.05 * stretch] }));
  const lifts: Vec3 = [0.24, 0.9, 0.1], over = draws(lifts, C({ lean: 0.42, nod: 0.12, at: [-0.05, UP_THERE + 0.04, 0] })), up = draws(lifts, C({ lean: 0.4, nod: -0.5, at: [-0.05, UP_THERE + 0.04, 0] })).pose; // it looks up with the crayon in its hand
  const waves = (o: number): Pose => C({ lean: 0.1 * o, nod: -0.05 - 0.2 * o, at: [-0.1, UP_THERE + 0.06 + 0.08 * Math.abs(o), 0], armL: [-2.2 - o, -0.35 - o * 0.6], armR: [2.02 - o, 0.42 - o * 0.6] }), done = C({ lean: -0.1, nod: 0.02, at: [0.05, UP_THERE + 0.04, 0], armL: [0.2, -0.9, 0.55], armR: [-0.35, -0.9, 0.5] }), cheers = (o: number): Pose => C({ lean: 0.04 + 0.3 * o, nod: -0.12, at: [0, UP_THERE + 0.05 + 0.3 * Math.max(o, 0), 0], armL: [-2.35 - o, -0.3], armR: [2.2 - o, 0.3] });
  const child = play(t, [{ at: 0, pose: at.pose }, { at: 0.25, take: 0.25, over: 0.12, pose: up }, { at: 1.1, take: 0.3, pose: at.pose }, { at: 2.5, take: 0.3, pose: up }, { at: 3.4, take: 0.3, pose: at.pose }, { at: 5.2, take: 0.33, over: 0.1, pose: over.pose }, { at: 7.62, take: 0.3, over: 0.1, pose: waves(0) }, ...again(10, 7.95, 0.2, (odd) => waves(odd ? 0.3 : -0.3)), { at: 10.3, take: 0.35, pose: at.pose }, { at: 14.45, take: 0.3, over: 0.1, pose: done }, { at: 15.05, take: 0.25, over: 0.12, pose: cheers(0) }, ...again(5, 15.35, 0.22, (odd) => cheers(odd ? 0.16 : -0.1)), { at: 16.75, take: 0.4, pose: C({ lean: 0.36, nod: -0.02, at: [-0.06, UP_THERE + 0.03, 0.02], armL: [0.05, -1.1, 0.6], armR: [-0.35, -0.9, 0.5] }) }]); // its drawing!
  const looks = t < 1.1 ? smooth(0.25, 0.5, t) : t < 2.5 ? 1 - smooth(1.1, 1.4, t) : t < 3.4 ? smooth(2.5, 2.8, t) : t < 5.2 ? 1 - smooth(3.4, 3.7, t) : t < 9 ? smooth(5.2, 5.5, t) : 0;
  const stub = passed(passed(at.pen, over.pen, looks), laid(), t < 9 ? smooth(7.5, 7.7, t) : t < 12 ? 1 - smooth(10.35, 10.65, t) : smooth(14.45, 14.7, t));
  return { actors: two(parent, SEAT, child, PERCH), pencil: pen, stub, cup: CUPPED, circle, board: BOARD, chairs: seats(SEAT, 0.22 * rises), badge: d >= 0 ? 0.05 * Math.exp(-d / 2) * Math.sin(d * 6) : 0, ball: null, aloft: 0, wind: -1 };
}

/** 2027. Late, behind a tower of paper; in its shadow somebody waits with a ball. Then the paper flies away, and there is all the time in the world. */
function late(f: Frame, s: number, d: number): Act {
  const go = d < 0 ? -1 : d + 0.15, w = Math.max(go, 0), was = go < 0 ? s : s - d; // was: the moment of the press
  const slim = clamp((1.15 - f.width / f.height) / 0.65, 0, 1), STAND: Vec3 = [lerp(0.68, 0.48, slim), 0, -0.5]; // clear of the lamp, and inside a narrow picture
  // before: writes, nods off, starts up, writes; hears the lamp
  const a = writes(was, [-0.38, 0.748, -0.13], LATE, { lean: 0.09, nod: 0.3 }), tired = play(was, [{ at: 0, pose: a.pose }, { at: 1.5, take: 1.4, pose: { ...a.pose, lean: 0.17, nod: 0.66, at: [0, -0.38, 0] } }, { at: 2.95, take: 0.17, over: 0.15, pose: { ...a.pose, lean: -0.03, nod: -0.1 } }, { at: 3.4, take: 0.4, pose: a.pose }, { at: 4.4, take: 0.4, over: 0.05, pose: P({ ...RESTS, gripR: 1, lean: -0.02, nod: -0.16, at: [0, -0.37, 0] }) }]);
  // after: the shoulders drop, up, to the child, up with it, round
  const gaze = P({ ...RESTS, lean: 0.06, nod: -0.02, armL: [-0.6, 1.2, 0.45], armR: [0.75, -1.5, 0.35] }), phew = P({ lean: 0.02, nod: -0.36, at: [0, -0.4, 0], armR: [0.24, -0.3, 0.2], armL: [-0.24, 0.3, 0.2], gripR: 0 });
  const turn = round(w), goes = pose({ lean: -0.14, nod: -0.12, armL: [-0.7, 0.35], armR: [1.25, 0.3], legL: [-0.4, 0.1], legR: [0.36, -0.4] }), crouch = pose({ turn, lean: -0.3, nod: -0.16, at: [0, -0.1, 0], armL: [0.95, 0.35, 0.3], armR: [1.2, 0.2, 0.15], legL: [-0.28, 0.4], legR: [0.24, -0.36] });
  const bank = banks(w) * (1 - 0.45 * slim), [up, give] = tossed(w), swing: Pose = { ...HOIST, turn, at: [HOIST.at[0], HOIST.at[1] - 0.13 * give, HOIST.at[2]], lean: HOIST.lean + bank, nod: HOIST.nod + 0.05 * wave(w, 1.5), legL: [HOIST.legL[0] - 0.42 * give, 0.8 * give], legR: [HOIST.legR[0] + 0.42 * give, -0.8 * give] };
  const parent = go < 0 ? tired : play(w, [{ at: 0, pose: tired }, { at: T.gaze - 0.2, take: 0.34, over: 0.15, pose: gaze }, { at: T.sigh, take: 0.4, pose: phew }, { at: T.rise, take: 0.25, pose: goes }, { at: T.meet, take: 0.17, over: 0.1, pose: crouch }, { at: T.lift, take: 0.27, over: 0.1, pose: swing }]);
  const parentAt = add(mix3(mix3(LATE, BY, smooth(T.rise, T.meet, w)), STAND, smooth(T.lift, T.up, w)), [0.03 * (Math.cos(turn) - 1), 0, 0]);
  const pen = passed(was < 4.4 ? passed(a.pen, inHand(parent, parentAt, 0.62), smooth(4.4, 4.6, was)) : inHand(parent, parentAt, 0.62), { at: [-0.3, 0.75, -0.02], rot: LIES.rot }, smooth(T.sigh, T.sigh + 0.25, w));
  // the child with its ball: shifts from foot to foot, holds it out (now?), lets it sink again; then it rolls it to and fro on the edge of the table, and sighs, for as long as it takes
  const R = 0.085, idle = smooth(4.3, 4.65, was), shows = smooth(2.5, 2.85, was) * (1 - smooth(3.75, 4.2, was)), foot = idle < 0.5 && Math.floor(was / 0.7) % 2 ? 1 : -1, hop1 = shows > 0.9 ? 0.03 * Math.abs(wave(was, 1.6)) : 0, stands = add(WAITS, [0.012 * foot, 0, 0]);
  const lull = Math.max(was - 4.6, 0), turnOf = Math.floor(lull / 1.15), rolls = (turnOf % 2 ? 1 : -1) * (1 - 2 * smooth(0, 0.6, lull - turnOf * 1.15)) * smooth(0, 0.4, lull), breath = ((lull + 4.2) % 4.6) / 4.6, sigh = lull > 0 ? smooth(0, 0.16, breath) * (1 - smooth(0.2, 0.34, breath)) : 0, sunk = idle * smooth(0.22, 0.36, breath) * (1 - smooth(0.7, 0.95, breath)), table: Vec3 = [WAITS[0] - 0.13 + 0.075 * rolls, 0.741 + R, -0.27];
  const held: Vec3 = add(stands, [0.15 - 0.36 * shows, lerp(0.8, 1.0, shows) + hop1, 0.13 - 0.05 * shows]), stood = carries(pose({ lean: 0.03 * foot + 0.06 * shows, nod: lerp(was > 4.2 ? 0.02 : 0.2, 0.08, shows), at: [0, 0.1 + hop1, 0], legL: [-0.08, 0], legR: [0.08, 0] }), stands, held, R * 0.95);
  const lolls = ((p: Pose): Pose => ({ ...p, armL: aim(CHILD, p, -1, sub(add(table, [0, R * 0.92, 0]), stands), -1) }))(pose({ lean: 0.1 - 0.05 * rolls + 0.05 * sunk, nod: 0.3 - 0.34 * sigh + 0.12 * sunk, at: [0, 0.1 + 0.03 * sigh - 0.045 * sunk, 0], armR: [0.14, -0.1], legL: [-0.08, 0], legR: [0.08, 0] })), waits = between(stood, lolls, idle), rests = mix3(held, table, idle), spun = 0.3 - (idle * 0.075 * rolls) / R;
  const UP: Vec3 = [0.72, 0, -0.45], MEET: Vec3 = [0.82, 0, -0.47], high = smooth(T.lift, T.up, w), step = wave(w, 2.9), drop = 0.62;
  const see = pose({ lean: 0.1, nod: 0.1, armR: [1.9, 0.7], armL: [-1.9, -0.7] }), hop = pose({ at: [0, 0.2, 0], armL: [-2.3, -0.3], armR: [2.3, 0.3], legL: [-0.5, 0.8], legR: [0.5, -0.8] }), wait = pose({ turn, at: [0, 0.05 * Math.abs(step), 0], lean: 0.1, nod: 0.2, armL: [-2.5, -0.2 - 0.1 * step], armR: [2.2, 0.2 + 0.1 * step], legL: [-0.12, 0.05], legR: [0.12, -0.05] });
  const wings = smooth(T.fly, T.fly + 0.3, w) * (1 - smooth(T.land - 0.3, T.land, w)), star: Pose = { ...FLIES, turn, lean: FLIES.lean + bank * 1.3, armL: [lerp(FLIES.armL[0], lerp(-1.62, -2.0, slim), wings) + 0.1 * step * (1 - wings), FLIES.armL[1] * (1 - wings)], armR: [lerp(FLIES.armR[0], lerp(1.62, 2.0, slim), wings) + 0.1 * step * (1 - wings), FLIES.armR[1] * (1 - wings)], legL: [FLIES.legL[0] * (1 - 0.6 * wings) - 0.09 * step, FLIES.legL[1]], legR: [FLIES.legR[0] * (1 - 0.6 * wings) - 0.09 * step, FLIES.legR[1]] };
  const child = go < 0 ? waits : play(w, [{ at: 0, pose: waits }, { at: drop, take: 0.25, over: 0.1, pose: see }, { at: T.hop, take: 0.17, pose: hop }, { at: T.run, take: 0.17, pose: wait }, { at: T.lift, take: 0.27, pose: star }]);
  let childAt = mix3(mix3(stands, UP, smooth(T.hop, T.run, w)), MEET, smooth(T.run, T.lift, w));
  if (high > 0) childAt = mix3(childAt, add(parentAt, qrot(quat(Z, bank), [Math.cos(turn) * ALOFT[0] + Math.sin(turn) * ALOFT[2], ALOFT[1] - HIPS + 0.02 * step + up - 0.13 * give, Math.cos(turn) * ALOFT[2] - Math.sin(turn) * ALOFT[0]])), high);
  // the ball: forgotten, it bounces over the table and lies there
  const u = w - drop, way = smooth(0, 1.5, u), ball: Held = go < 0 || u <= 0 ? { at: rests, rot: quat(Z, spun) } : { at: [lerp(rests[0], 0.33, way), 0.741 + R + (rests[1] - 0.741 - R + 0.12 * Math.min(u * 6, 1)) * Math.abs(Math.cos(Math.PI * u * 1.9)) * Math.exp(-2.6 * u), lerp(rests[2], 0.27, way)], rot: qmul(quat(X, way * 7), quat(Z, spun)) };
  const breeze = 0.22 * smooth(1, 2.4, w) * (1 - smooth(4.6, 5.5, w));
  return { actors: two(parent, parentAt, child, childAt), pencil: pen, stub: null, cup: CUPPED, circle: 0, board: BOARD, chairs: seats(LATE, 0.2 * smooth(T.rise, T.rise + 0.3, w)), badge: breeze * Math.sin(w * 5.2), ball, aloft: high, wind: go };
}

/** 2029. Homework. The lamp explains it, and the child has found a friend. call = seconds since we have left the kitchen (-1: we are in it). */
function homework(f: Frame, s: number, d: number, call: number): Act {
  const was = d < 0 ? s : Math.max(s - d, 0), e = Math.max(d, 0);
  // the parent: scratches their head with the pencil, looks at the sheet, scratches; hears the lamp. Then the pencil is no longer needed
  const base = P({ lean: -0.02, nod: 0.05, at: [0, -0.36, 0], gripL: 1, gripR: 0, armR: [0.42, -0.95, 0.5] }), scratch = (o: number): Pose => hold(PARENT, { ...base, nod: 0.12 + o, lean: 0.01 }, -1, add(bones(PARENT, base).neck.pos, [-0.155 - o * 0.5, 0.17 + o, 0.02]), -1), sheet: Pose = { ...base, lean: -0.13, nod: -0.12, armL: [-0.5, -1.9, 0.75, -0.7] }, READY: Pose = { ...base, armL: RAISED, nod: -0.1 };
  const puzzled = play(was, [{ at: 0, pose: sheet }, { at: 0.8, take: 0.35, pose: () => scratch(0) }, ...again(8, 1.2, 0.17, (odd) => scratch(odd ? 0.035 : -0.02), 0.12), { at: 2.9, take: 0.35, pose: sheet }, { at: 3.9, take: 0.35, pose: () => scratch(0) }, ...again(5, 4.3, 0.17, (odd) => scratch(odd ? 0.035 : -0.02), 0.12), { at: 5.5, take: 0.35, over: 0.05, pose: READY }]);
  const looks = (nod: number, more: Partial<Pose> = {}): Pose => ({ ...READY, nod, lean: -0.05, ...more }), knows: Pose = { ...READY, lean: -0.03, nod: -0.16, at: [0, -0.325, 0], armL: [-2.75, -0.16, 0.1] }; // I know this one! like a pupil with a pencil, and nobody asks
  const after: Pose = { ...knows, gripL: 0, nod: -0.34 }, sinks: Pose = { ...looks(-0.1), gripL: 0 }, alone: Pose = { ...sinks, lean: 0.08, nod: 0.26, at: [-0.05, -0.4, 0], armL: [RAISED[0], RAISED[1] + 1.68, RAISED[2]!, RAISED[3]!] }; // the hand stays in the air as it was, without the pencil
  const parent = call >= 0 ? play(call, [{ at: 0, pose: after }, { at: 0.3, take: 1.25, pose: sinks }, { at: 1.65, take: 0.8, pose: alone }]) : d < 0 ? puzzled : play(e, [{ at: 0, pose: puzzled }, { at: 0.35, take: 0.3, over: 0.06, pose: looks(-0.22) }, { at: 2.6, take: 0.4, pose: looks(-0.12, { lean: 0.02 }) }, { at: 4.75, take: 0.25, over: 0.1, pose: knows }, { at: 5.6, take: 0.5, pose: looks(-0.18) }, { at: 6.4, take: 0.25, over: 0.1, pose: knows }, { at: PULLS + 0.1, take: 0.3, pose: after }]);
  const pen = ((): Held | null => {
    const x = (e - PULLS) / GONE; if (call >= 0) return null; if (d < 0 || x <= 0) { const up = smooth(5.5, 5.8, was); return inHand(parent, HELPS, lerp(0.75, UPWARDS, up), -1, lerp(GRIP, BY_ITS_END, up)); } if (x >= 1) return null;
    const from = inHand(knows, HELPS, UPWARDS, -1, BY_ITS_END), to = lampAt(f, 2026).bulb, k = x * x * (3 - 2 * x), a = x * 7; return { at: add(mix3(from.at, add(to, [0, -0.12, 0]), k), [Math.sin(a) * 0.09 * Math.sin(Math.PI * x), 0, 0.12 * Math.sin(Math.PI * x)]), rot: qmul(quat(Y, a), qmul(quat(Z, UPWARDS - 1.2 * k), quat(X, 0.2))), k: (1 + 0.35 * smooth(0, 0.35, x)) * (1 - 0.75 * smooth(0.75, 1, x)), glow: 0.5 * smooth(0, 0.4, x) };
  })();
  // the child: chin in both hands; then its hands are everywhere
  const chin = (o: number): Pose => C({ lean: 0.1 + 0.03 * o, nod: 0.14 * o, at: [-0.05, UP_THERE + 0.02, 0], armL: [-0.22, -3.14 + 0.1 * o, 0.9, -0.9], armR: [0.22, 3.14 + 0.1 * o, 0.9, -0.9] }); // on both elbows
  const bored = play(was, [{ at: 0, pose: chin(0) }, { at: 0.9, take: 0.4, pose: chin(1) }, { at: 2.3, take: 0.5, pose: chin(-0.7) }, { at: 3.8, take: 0.4, pose: chin(0.8) }, { at: 5.45, take: 0.3, over: 0.1, pose: { ...chin(0), nod: -0.3 } }]);
  const open = C({ lean: 0.1, nod: -0.12, at: [0, UP_THERE + 0.05, 0], armL: [-1.5, -0.75], armR: [1.6, 0.75] }), friend = (grip: number): Pose => hold(CHILD, C({ lean: 0.08, nod: 0.3, at: [0, UP_THERE + 0.08, 0], gripL: grip, armR: [0.3, -0.9, 0.45] }), -1, sub(HAND.at, PERCH), -1, true);
  const slice = sliceTaken(e), reach = { ...open, lean: 0.34, nod: -0.02 }, eats = C({ lean: 0.06, nod: 0.1, at: [0, UP_THERE + 0.05, 0], armR: [0.4, -0.9, 0.5] }), grabs = (): Pose => hold(CHILD, { ...reach, gripL: 1 }, -1, sub(slice.at, PERCH), -1, true), eat = (k: number, nod: number): Pose => { const p = { ...eats, nod, gripL: 1 }; return hold(CHILD, p, -1, sub(add(mouth(p, PERCH), [-0.916 * HOLDS * k, -0.401 * HOLDS * k, 0.03]), PERCH), -1, true); }; // k = 1: the point of the slice at its lips
  // it throws its questions into the light: the hand goes back to the shoulder, and up; with one arm, with the other, with both
  const low = { L: [-0.9, -1.9] as Limb, R: [0.9, 1.9] as Limb }, high = { L: [-2.5, -0.1] as Limb, R: [2.85, 0.1] as Limb }, tosses = (at: number, l: boolean, r: boolean): Key[] => [
    { at: at - 0.24, take: 0.13, pose: C({ lean: l && r ? 0 : l ? -0.1 : 0.14, nod: 0.06, at: [0, UP_THERE + 0.01, 0], armL: l ? low.L : high.L, armR: r ? low.R : high.R, gripL: l ? 1 : 0, gripR: r ? 1 : 0 }) },
    { at: at - 0.08, take: 0.12, over: 0.12, pose: C({ lean: l && r ? 0.04 : l ? 0.12 : -0.04, nod: -0.2, at: [0, UP_THERE + 0.075, 0], armL: l ? high.L : [-0.5, -0.9, 0.4], armR: r ? high.R : [0.5, 0.9, 0.4] }) }];
  const early = [...THROWS.left.map((at) => ({ at, l: true })), ...THROWS.right.map((at) => ({ at, l: false }))].sort((a, b) => a.at - b.at).flatMap(({ at, l }) => tosses(at, l, !l)), later = THROWS.both.flatMap((at) => tosses(at, true, true));
  let child = d < 0 ? bored : play(e, [{ at: 0, pose: bored }, ...early.map((k, i) => (i ? k : { ...k, at: 0.01 })), { at: slice.takes - 0.35, take: 0.35, pose: grabs }, ...([[0.1, 0.33, 1, 0.06], [0.5, 0.09, 0.66, 0.2], [0.66, 0.12, 1, 0.04], [0.95, 0.09, 0.42, 0.2], [1.1, 0.1, 0.85, 0.06], [1.26, 0.08, 0.2, 0.2]] as const).map(([at, take, k, nod]): Key => ({ at: slice.takes + at, take, pose: () => eat(k, nod) })), ...later, { at: HAND.takes - 0.4, take: 0.4, over: 0.06, pose: () => friend(0) }, { at: HAND.takes, take: 0.17, pose: () => friend(1) }]);
  let cup: Held = CUPPED;
  if (call >= 0) { // lets go of the lamp; and seen from across the street it is on the thread: with your mother
    const hears = C({ lean: 0.08, nod: 0.16, armL: [-0.3, 0.9, 0.3] }), ear = ((): Held => { const n = bones(CHILD, hears).neck; return { at: add(PERCH, add(n.pos, qrot(n.rot, [CHILD.head * 0.86, CHILD.head * 1.3, 0.03]))), rot: quat(Y, 1.02) }; })(), listening: Pose = { ...hears, armR: aim(CHILD, hears, 1, sub(add(ear.at, [0.012, -0.05, 0.035]), PERCH), 1) };
    child = play(call, [{ at: 0, pose: () => friend(1) }, { at: HAND.leaves, take: 0.17, pose: () => friend(0) }, { at: 1, take: 0.3, over: 0.1, pose: listening }]); cup = passed(CUPPED, ear, smooth(1, 1.3, call));
  }
  const [you, kid] = two(parent, HELPS, child, PERCH), dim = 1 - 0.26 * (call >= 0 ? 1 : smooth(PULLS - 0.2, PULLS + GONE, e)); // the light has found somebody else
  return { actors: [{ ...you, tint: [dim, dim, dim] }, kid], pencil: pen, stub: null, cup, circle: 0, board: BOARD, chairs: seats(HELPS), badge: 0, ball: null, aloft: 0, wind: 99 };
}

export const CUPPED: Held = { at: add(CUP, [0, 0.044, 0]), rot: qmul(quat(Y, 0.18), quat(X, -0.02)) };
export const two = (parent: Pose, parentAt: Vec3, child: Pose, childAt: Vec3): Actor[] => [{ body: 0, pose: parent, pos: parentAt, seed: 0.13 }, { body: 1, pose: child, pos: childAt, seed: 0.55 }];
export const seats = (parent: Vec3, back = 0): [Held, Held] => [{ at: [parent[0] - 0.01, 0, SEAT[2] + 0.04 - back], rot: quat(Y, 0.1) }, { at: [PERCH[0] + 0.1, 0, PERCH[2]], rot: quat(Y, -Math.PI / 2 + 0.1) }];
/** The stub lies on the board's edge while nobody draws. */
export function laid(): Held { return { at: reaches(BOARD, [0.19, 0.05, 0.012]), rot: qmul(BOARD.rot, quat(Z, 0.35)) }; }
