/**
 * 2026 again: the lamp is on, the model stands on the table, and nothing of it has happened. Four things come into the light, one of them is
 * kept; with it in their hands the two sit there until the cord is pulled. A pure function of the frame, twelve pictures a second, like all of acting.ts.
 */
import type { Frame } from '../../contracts';
import { add, clamp, lerp, mix3, qmul, qrot, quat, smooth, sub, type Quat, type Vec3 } from '../../math';
import { at as beatNo, BEATS } from '../../story';
import { BOARD, C, CUPPED, inHand, laid, LIES, P, passed, PERCH, RESTS, seats, two, UP_THERE, writes, X, Y, Z, type Act, type Held } from './acting';
import { heeds } from './lamp';
import { aim, bones, CHILD, freshly, PARENT, play, pose, type Key, type Limb, type Pose } from './people';
import { ASIDE, RISES, SLOTS } from './places';

const KEEP = beatNo('keep'), AFTER = BEATS[KEEP].after;
/** The paperwork, a question, the cup with the thread, the card that says stop: null = not yet there; light = how much of the lamp it gets. */
export interface Kept extends Held { light: number }
export interface Last extends Act { kept: (Kept | null)[]; /** 0..1: the thread is taut, and somebody speaks; it lies loosely; somebody has lit her window, over there */ taut: number; slack: number; hers: number }

const HERE: Vec3 = [-0.52, 0, -0.455], BESIDE: Vec3 = [0.34, 0, -0.42], TABLE: Held = { at: add(BOARD.at, [ASIDE, 0, 0]), rot: BOARD.rot }, PENCIL: Held = { at: add(LIES.at, [ASIDE * 0.7, 0, 0]), rot: LIES.rot };
/** There with a little too much swing, then still. */
const pops = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 3 * Math.cos(x * 4.6));
const breath = (t: number): number => 0.006 * Math.sin(t * 1.7);

export function last(f: Frame): Last {
  const here = f.beat === KEEP, s = here ? freshly(f, f.since) : 99, d = here ? (f.done < 0 ? -1 : freshly(f, f.done)) : f.beat > KEEP ? AFTER + freshly(f, f.since) : 99, e = Math.max(d, 0), dark = f.beat === 0 ? freshly(f, f.ended) : -1, which = d < 0 ? -1 : f.pick < 0 ? 2 : f.pick, was = d < 0 ? s : s - d;
  // you sit there with your shoulders up, as one does in a dream; the light: you find each other, and let go; then you look at what it was. It has not happened: once more, deeper
  const sits = (p: Partial<Pose>): Pose => P({ ...RESTS, ...p }), calm = sits({ lean: -0.05, nod: 0.02, at: [0, -0.385 + breath(f.tick), 0], armL: [-0.36, 0.8, 0.42], armR: [0.36, -0.75, 0.42] });
  const tight = sits({ lean: 0.06, nod: 0.2, at: [0, -0.31, 0], armL: [-0.78, 1.72, 0.5], armR: [0.78, -1.62, 0.5] }), loose: Partial<Pose> = { armL: [-0.24, 0.42, 0.34], armR: [0.24, -0.38, 0.34] };
  const you = play(was, [{ at: 0, pose: tight }, { at: 0.42, take: 0.3, over: 0.1, pose: { ...tight, lean: -0.09, nod: -0.3, at: [0, -0.295, 0] } }, { at: 0.92, take: 0.5, over: 0.06, pose: sits({ lean: -0.05, nod: -0.24, at: [0, -0.425, 0], ...loose }) }, { at: 1.7, take: 0.45, pose: sits({ lean: -0.13, nod: -0.12, at: [0, -0.36, 0] }) },
    { at: 3.45, take: 0.5, pose: sits({ lean: -0.02, nod: 0.02, at: [0, -0.3, 0], armL: [-0.6, 1.3, 0.5], armR: [0.6, -1.2, 0.5] }) }, { at: 4.25, take: 0.65, over: 0.04, pose: sits({ lean: 0.02, nod: 0.16, at: [0, -0.435, 0], ...loose }) }, { at: 5.35, take: 0.45, pose: sits({ lean: -0.08, nod: -0.24, at: [0, -0.4, 0], armL: [-0.34, 0.7, 0.4], armR: [0.34, -0.65, 0.4] }) }, { at: RISES[0] + 0.1, take: 0.4, pose: sits({ lean: -0.03, nod: 0.1 }) }, { at: RISES[2], take: 0.4, pose: sits({ lean: -0.12, nod: -0.12 }) }, { at: 9.4, take: 0.5, pose: () => calm }]);
  // your kid: small, then at you, and glad; at its model; then at you again
  const c = (p: Partial<Pose>): Pose => C({ at: [0, UP_THERE + 0.03, 0], armL: [0.05, -1.1, 0.6], ...p }), toYou = c({ lean: 0.24, nod: 0.16, at: [-0.03, UP_THERE + 0.035 + breath(f.tick + 1), 0.01] });
  const kid = play(was, [{ at: 0, pose: c({ lean: -0.04, nod: -0.16, at: [0.02, UP_THERE + 0.005, 0] }) }, { at: 0.5, take: 0.3, over: 0.14, pose: c({ lean: 0.22, nod: 0.24, at: [-0.03, UP_THERE + 0.08, 0] }) }, { at: 1.1, take: 0.45, pose: c({ lean: 0.2, nod: 0.2, at: [-0.03, UP_THERE + 0.02, 0] }) }, { at: 1.75, take: 0.4, pose: c({ lean: 0.36, nod: -0.02, at: [-0.06, UP_THERE + 0.03, 0.02] }) }, { at: 3.75, take: 0.35, over: 0.08, pose: () => toYou }, { at: 5.3, take: 0.3, over: 0.1, pose: c({ lean: 0.2, nod: 0.26, at: [-0.02, UP_THERE + 0.075, 0] }) }, { at: 6.2, take: 0.4, pose: () => toYou },
    ...RISES.map((at, i) => ({ at: at + 0.12, take: 0.2, over: 0.15, pose: c({ lean: 0.34 - 0.11 * i, nod: 0.12 - 0.1 * i, at: [-0.05, UP_THERE + 0.05, 0.02] as Vec3 }) })), { at: 9.5, take: 0.4, pose: () => toYou }]);

  // what you keep you take over to your kid: there the two of you have it together. At once if it is a question, otherwise when the lamp has said what it has to say
  const goes = which === 1 ? 0.55 : 2.9, near = smooth(goes + 0.25, goes + 1.3, e), walks = Math.abs(Math.sin(near * Math.PI * 2)) * 0.022, parentAt = add(mix3(HERE, BESIDE, near), [0, walks, 0]), t = f.tick, hugs = goes + 1.6; // two steps, and then an arm round your kid
  const rises = pose({ lean: -0.12, nod: -0.1, at: [0, -0.1, 0], armR: [0.7, 0.3] }), bends = pose({ lean: -0.16, nod: -0.16, at: [0, -0.24, 0], armL: [-0.3, 0.5, 0.35], legL: [-0.1, 0], legR: [0.1, 0] });
  const reach = (p: Pose, to: Vec3): Pose => ({ ...p, armR: aim(PARENT, p, 1, sub(to, BESIDE), -1) }), offers = (to: Vec3, p: Pose): Pose => ({ ...p, armL: aim(CHILD, p, -1, sub(to, PERCH), -1) }), listens = c({ lean: 0.22, nod: 0.08, at: [-0.02, UP_THERE + 0.05, 0] });
  /** your arm round your kid, your hand on its shoulder; what the other hand does it goes on doing */
  const ROUND_IT: Vec3 = [0.68, 0.885, 0.0], holds = (p: Pose, more: Partial<Pose> = {}): Pose => { const q = { ...p, lean: -0.05, nod: -0.06, at: [0, -0.17 + breath(t), 0] as Vec3, gripR: 0, ...more }; return { ...q, armR: aim(PARENT, q, 1, sub(ROUND_IT, BESIDE), -1) }; };
  /** first at your own place, then beside your kid */
  const both = (first: Key[], up: Pose, then: () => Pose): Pose => play(e, [{ at: 0, pose: you }, ...first, { at: goes, take: 0.3, pose: up }, { at: goes + 1.05, take: 0.4, over: 0.05, pose: then }, { at: hugs, take: 0.55, pose: () => holds(then()) }]), kids = (first: Key[], then: () => Pose): Pose => play(e, [{ at: 0, pose: kid }, ...first, { at: goes + 1.1, take: 0.4, pose: then }]);
  let parent = you, child = kid, pencil: Held | null = PENCIL;
  const slots = SLOTS.map((at, i): Held => ({ at, rot: i === 0 ? quat(Y, 0.16) : i === 1 ? quat(Y, 0.1) : i === 2 ? CUP_UP : quat(X, -0.1) })), held: (Held | null)[] = slots.map((x) => x);
  if (which === 0) { // the work: it slides over to you, you take the pencil and bend over it
    const page: Vec3 = [-0.42, 0.741, -0.02], there: Vec3 = [0.435, 0.741, 0.02], top: Vec3 = [-0.02, 0.082, 0], w = writes(t, add(page, [0, 0.082, 0]), HERE, { lean: 0.03, nod: 0.26, at: [0, -0.375, 0], armL: [-0.5, 1.0, 0.55] }), w2 = writes(t, add(there, top), BESIDE, { ...bends, gripR: 1 });
    const arc = Math.sin(Math.PI * near), carried = { at: add(mix3(page, there, near), [0, 0.07 * arc, -0.27 * arc] as Vec3), rot: quat(Y, 0.05) }; held[0] = passed(slots[0], carried, smooth(0.25, 0.7, e));
    parent = both([{ at: 0.25, take: 0.3, pose: sits({ lean: 0, nod: 0.12, armL: [-0.55, 1.1, 0.6] }) }, { at: 0.95, take: 0.35, over: 0.05, pose: () => w.pose }], { ...rises, gripR: 1 }, () => w2.pose);
    const mine = inHand(parent, parentAt, 0.62); pencil = passed(passed(passed(passed(PENCIL, w.pen, smooth(0.95, 1.25, e)), mine, smooth(goes, goes + 0.2, e)), w2.pen, smooth(goes + 1.1, goes + 1.4, e)), { at: [0.3, 0.83, 0.06], rot: LIES.rot }, smooth(hugs, hugs + 0.25, e));
    child = kids([{ at: 1.3, take: 0.5, pose: () => ({ ...toYou, lean: 0.34, nod: 0.02 }) }], () => offers(add(there, [0.1, 0.09, 0.02]), listens));
  } else if (which === 1) { // the questions: your kid holds one out to you, you come over; two heads over one question
    const MIDST: Vec3 = [0.36, 0.925, 0.06], mine: Vec3 = [0.34, 0.97, 0.1], to = mix3(mine, add(MIDST, [0, 0.012 * Math.sin(t * 2.1), 0]), near);
    child = kids([{ at: 0.2, take: 0.3, over: 0.08, pose: () => offers(add(mine, [0.03, -0.05, 0]), c({ lean: 0.16, nod: 0.1, at: [0, UP_THERE + 0.06, 0] })) }], () => offers(add(to, [0.03, -0.05, 0]), listens));
    parent = both([], rises, () => reach(bends, add(to, [-0.06, -0.06, -0.02]))); held[1] = passed(slots[1], { at: to, rot: quat(Z, 0.06 * Math.sin(t * 1.6)), k: 1.12 }, smooth(0.2, 0.55, e));
  } else if (which === 2) { // the calls: the cup at your ear, the thread taut; then at both your ears
    const ear = (p: Pose): Vec3 => { const n = bones(PARENT, p).neck; return add(n.pos, qrot(n.rot, [PARENT.head * -1.08, PARENT.head * 0.98, 0.035])); }, hears = (p: Pose): Pose => { const q = { ...p, nod: p.nod + 0.03 * Math.sin(t * 1.4) }; return { ...q, armL: aim(PARENT, q, -1, add(ear(q), [-0.012, -0.055, 0.035]), -1) }; };
    parent = both([{ at: 0.25, take: 0.4, over: 0.06, pose: () => hears(sits({ lean: -0.03, nod: -0.16, at: [0, -0.35, 0], gripR: 0 })) }], hears({ ...rises, lean: -0.04, armR: [0.14, -0.1] }), () => hears({ ...bends, lean: -0.1, nod: -0.06, armR: [0.3, -0.5, 0.35] }));
    held[2] = passed(slots[2], { at: add(parentAt, ear(parent)), rot: quat(Y, -2.0), k: 1.25 }, smooth(0.25, 0.65, e)); child = kids([{ at: 0.9, take: 0.4, over: 0.06, pose: () => ({ ...toYou, lean: 0.36, nod: 0.12 }) }], () => ({ ...listens, lean: 0.27, nod: -0.02 }));
  } else if (which === 3) { // the last word: upright, before your chest; then you hold it together
    const up = sits({ lean: 0, nod: 0.02, at: [0, -0.32, 0], gripL: 1, gripR: 1 }), chest: Vec3 = [0, 0.865, 0.215], hand = (p: Pose, side: 1 | -1): Limb => aim(PARENT, p, side, add(chest, [side * 0.105, 0.06, 0.02]), side), there: Vec3 = [0.36, 0.744, 0.12];
    held[3] = passed(slots[3], { at: mix3(add(HERE, chest), there, near), rot: quat(X, -0.03), k: lerp(1.45, 1.2, near) }, smooth(0.25, 0.7, e));
    parent = both([{ at: 0.3, take: 0.4, over: 0.06, pose: () => ({ ...up, armL: hand(up, -1), armR: hand(up, 1) }) }], { ...rises, gripL: 1, gripR: 1, armL: hand(rises, -1), armR: hand(rises, 1) }, () => reach(bends, add(there, [-0.1, 0.07, 0.02])));
    child = kids([{ at: 0.8, take: 0.35, over: 0.08, pose: () => ({ ...toYou, nod: 0.2 }) }], () => offers(add(there, [0.11, 0.07, 0.03]), listens));
  }
  let slack = which === 2 ? 1 - smooth(0.25, 0.65, e) : 1; // the thread lies loosely round the globe, until somebody holds the cup
  if (dark >= 0) { // the lamp is out, and nobody jumps up: two people in the dark. Then the morning: your kid sees it first and sits up; you put down what you held, and look; and lean against each other
    const c0 = child, p0 = parent, lets = smooth(2.8, 3.3, dark), up = c({ lean: 0.1, nod: 0.16, at: [0.02, UP_THERE + 0.075 + breath(t), 0], armR: [0.35, -0.9, 0.5] }), free: Partial<Pose> = { armL: bends.armL, gripL: 0 };
    parent = play(dark, [{ at: 0, pose: p0 }, { at: 2.75, take: 0.6, pose: () => holds(p0, { ...free, lean: 0, nod: 0.08 }) }, { at: 4.2, take: 0.9, pose: () => holds(p0, { ...free, lean: -0.12, nod: -0.34, at: [0, -0.25 + breath(t), 0] }) }]); child = play(dark, [{ at: 0, pose: c0 }, { at: 1.9, take: 0.45, over: 0.06, pose: up }, { at: 4.3, take: 0.9, pose: c({ lean: 0.24, nod: 0.24, at: [0.01, UP_THERE + 0.045 + breath(t - 0.3), 0] }) }]);
    const down = (i: number, at: Vec3, rot: Quat): void => { held[i] = passed(held[i]!, { at, rot, k: held[i]!.k }, lets); };
    if (which === 1) down(1, [0.33, 0.75, 0.2], quat(X, -Math.PI / 2)); if (which === 2) { down(2, [0.36, 0.79, 0.16], CUP_UP); slack = lets; } if (which === 3) down(3, [0.4, 0.742, 0.2], quat(X, -0.1)); if (which === 0 && pencil) pencil = passed(pencil, { at: [0.52, 0.83, 0.05], rot: LIES.rot }, lets);
  }

  const heard = heeds(f), any = Math.max(...heard);
  const kept = held.map((h, i): Kept | null => {
    const x = was - RISES[i], mine = which === i; if (!h || (x <= 0 && here) || (which >= 0 && !mine && e > 0.6)) return null;
    const k = here ? pops(x / 0.42) : 1, size = h.k ?? 1, light = which < 0 ? 1 - 0.45 * any * (1 - heard[i]) : mine ? 1 : 1 - 0.85 * smooth(0, 0.4, e);
    const gone = which >= 0 && !mine, lies = gone ? smooth(0, 0.3, e) : 0, sinks = gone ? 0.16 * smooth(0.15, 0.6, e) : 0; // not chosen: the light leaves it, it lies down, and the table takes it, before the lamp looks up again
    if (i === 2 && x < 0.42 && here) { const y = clamp(x / 0.42, 0, 1); const p = passed(CUPPED, h, y * y * (3 - 2 * y)); return { ...p, at: add(p.at, [0, 0.05 * Math.sin(Math.PI * y), 0]), light }; }
    return { at: add(h.at, [0, here ? 0.055 * Math.sin(Math.PI * clamp(x / 0.3, 0, 1)) - sinks : 0, 0]), rot: lies || k !== 1 ? qmul(h.rot, quat(X, (-Math.PI / 2) * (i === 0 || i === 2 ? 0 : Math.max(1 - k, lies)))) : h.rot, k: size * (i === 0 ? lerp(0.6, 1, k) : 1), light };
  });
  if (here && was <= RISES[2]) kept[2] = { ...CUPPED, light: 1 }; // the cup was there before
  return { actors: two(parent, parentAt, child, PERCH), pencil, stub: { ...laid(), at: add(laid().at, [ASIDE, 0, 0]) }, cup: kept[2] ?? CUPPED, circle: 1, board: TABLE, chairs: seats(HERE, 0.2 * smooth(goes, goes + 0.3, e) * (which < 0 ? 0 : 1)), badge: 0, ball: null, aloft: 0, wind: -1, kept, taut: which === 2 ? smooth(0.7, 1.0, e) * (1 - slack) : 0, slack, hers: which === 2 ? smooth(0.95, 1.2, e) : 0 };
}
/** The cup on the table, half turned to us: its bottom with the knot can be seen, and the thread that leaves it. */
const CUP_UP: Quat = qmul(quat(Y, 0.35), quat(X, 0.75));
