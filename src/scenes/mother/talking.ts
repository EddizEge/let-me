/**
 * You and your child at your windows in 2048: the puppets of the kitchen, painted with light. In the evening each has a paper cup at the ear, you even two; you laugh.
 * Then your mother calls, and you do not reach your cup in time; your child calls, and you do not reach the other one. The orange and the green, the pins and the crown are those of 2026.
 */
import { Stuff, type Batch, type Frame, type Inst, type Stage } from '../../contracts';
import { add, clamp, lerp, mad, mix3, mul, norm, qmul, qrot, smooth, sub, type Vec3 } from '../../math';
import { aim, bones, PARENT, pose, troupe, type Body, type Pose } from '../kitchen/people';
import { evening, into, says, type Glow, type Place, type Trio } from './call';
import { AGES } from './grown';
import { CALL } from './times';

const YOU: Body = { ...PARENT, stuff: Stuff.Light, colour: '#c4601a', skin: '#e79a48' }, KID: Body = { ...AGES[1], stuff: Stuff.Light, colour: '#64864b', skin: '#a3bd84' };
const ACT = 'void act(inout vec3 p, inout vec3 n, inout One i) { if (floor(a_part / 32.0) != i.own.x) { p = vec3(0.0); return; } i.glow = 0.17; if ((a_ink >> 24) == 0u) p = vec3(0.0); }'; // the paper crown would be as pale as everything is in 2048: it gets one painted with light (indoors.ts)
/** Metres of the house to one of the puppet: larger than life, or nobody would see what a hand does. */
const BIG = 1.5, LONG = 0.1175;
/** A cup in somebody's hand: where its thread comes out of it, and which way. World. */
export interface Cup { end: Vec3; way: Vec3; k: number }
interface Hand { /** 0 = it lies on the sill, 1 = at the ear */ up: number; /** the way to the other end of its thread, or where it hangs */ way: Vec3; /** how much it trembles */ rings: number }
export interface Talkers { batch: Batch; show(f: Frame, now: Trio, g: Glow): { mine: Cup; mine2: Cup; kids: Cup; /** where the crown sits */ crown: Inst } }

export function createTalkers(stage: Stage, when: (f: Frame) => boolean): Talkers {
  const { batch } = troupe(stage, 'you and your child, 2048', [YOU, KID], 2, { act: ACT, crooked: 0.0012, boil: 0.8, cast: false, when }), list: Inst[] = [];
  const person = (f: Frame, h: Place, which: 0 | 1, b0: Body, o: { lean: number; nod: number; hop: number; bow: number }, hands: { left: Hand | null; right: Hand | null }, tint: Vec3): { left?: Cup; right?: Cup; head: Inst } => {
    const b: Body = { ...b0, neck: b0.neck - o.bow }, foot = 0.70 - (b.thigh + b.shin + 0.02) * BIG + (which ? 0.02 : 0), house = (q: Vec3): Vec3 => [q[0] * BIG, foot + q[1] * BIG, -0.32 + q[2] * BIG], puppet = (q: Vec3): Vec3 => [q[0] / BIG, (q[1] - foot) / BIG, (q[2] + 0.32) / BIG], back = (v: Vec3): Vec3 => qrot([-h.rot[0], -h.rot[1], -h.rot[2], h.rot[3]], v);
    let p: Pose = pose({ lean: o.lean, nod: o.nod, at: [0, o.hop, 0], armL: [-0.32, 1.25, 0.5], armR: [0.32, -1.25, 0.5] }); const head = bones(b, p).neck, out: { left?: Cup; right?: Cup; head: Inst } = { head: { pos: into(h, house(add(head.pos, qrot(head.rot, [0, b.head * 1.16, 0.012])))), rot: qmul(h.rot, head.rot), size: [h.k * BIG * b.head, h.k * BIG * b.head, h.k * BIG] } };
    for (const [side, d] of [[-1, hands.left], [1, hands.right]] as [1 | -1, Hand | null][]) {
      if (!d) { const l = aim(b, p, side, puppet([side * 0.36, 1.0, -0.02]), (-side) as 1 | -1); p = side > 0 ? { ...p, armR: l } : { ...p, armL: l }; continue; } /* an empty hand lies on the sill */ const e = smooth(0, 1, d.up), shake = d.rings * Math.sin(f.t * 47 + side) * 0.012, ear = add(head.pos, qrot(head.rot, [side * b.head * 1.02, b.head * 1.12, 0.04])), low = puppet([side * 0.47, 1.05, 0.1]), rim = add(add(mix3(low, ear, e), [side * 0.07 * Math.sin(Math.PI * e), shake, 0.05 * Math.sin(Math.PI * e)]), [0, 0, 0]);
      const aimed = norm(back(d.way)), way = norm(add(mul(aimed, lerp(0.35, 1, e)), mix3([side * 0.8, -0.45, 0.35], [side * 0.55, 0, 0.12], e))), to = mad(rim, way, LONG * 0.55), with_ = (way2: 1 | -1): Pose => { const l = aim(b, p, side, to, way2); return side > 0 ? { ...p, armR: l } : { ...p, armL: l }; }, elbow = (o2: Pose): number => { const e2 = bones(b, o2).list.filter(([bit]) => bit === 3)[side > 0 ? 1 : 0][1].pos; return side * e2[0] - 0.35 * e2[1]; }, one = with_(1), two = with_(-1);
      p = elbow(one) > elbow(two) ? one : two; // elbows stick out, they never cross the face
      const end = into(h, house(mad(rim, way, LONG))); out[side > 0 ? 'right' : 'left'] = { end, way: qrot(h.rot, way), k: h.k * BIG * 1.25 };
    }
    for (const [bit, q] of bones(b, p).list) { if (bit === 5 || bit === 6) continue; /* nobody sees their legs */ const k = h.k * BIG, dark = bit === 0 ? 0.86 : bit === 1 || bit === 3 ? 1.06 : bit === 2 ? 0.95 : 0.7; list.push({ pos: into(h, house(q.pos)), rot: qmul(h.rot, q.rot), size: [k, k, k], tint: mul(tint, dark), own: [which * 8 + bit, 0, 0, 0], seed: 0.1 + bit * 0.03 }); }
    return out;
  };
  return {
    batch,
    show(f, now, g) {
      const s = evening(f) - (f.t - f.tick); list.length = 0;
      const on = (a: number, b: number, c: number): number => clamp((c - a) / (b - a), 0, 1), warm = 1 - smooth(CALL.talk, CALL.talk + 0.5, s), beat = (hz: number, by = 0): number => Math.sin(s * hz * 6.2832 + by);
      const ring1 = smooth(CALL.rings, CALL.rings + 0.1, s) * (1 - smooth(CALL.reach + 0.4, CALL.reach + 0.7, s)), ring2 = smooth(CALL.rings2, CALL.rings2 + 0.1, s) * (1 - smooth(CALL.reach2 + 0.3, CALL.reach2 + 0.6, s)), laugh = warm * Math.max(on(0.5, 0.7, s) * (1 - on(1.1, 1.3, s)), on(2.3, 2.5, s) * (1 - on(3.0, 3.2, s)));
      // you: both cups at your ears; then the right one, for your mother: almost there; then the left one, for your child
      const right = Math.max(1 - on(CALL.talk, CALL.talk + 0.55, s), 0.84 * on(CALL.reach, CALL.snap - 0.05, s) * (1 - 0.35 * on(CALL.snap + 0.5, CALL.snap + 1.0, s)) * (1 - on(8.0, 9.3, s))), left = Math.max(1 - on(CALL.talk + 0.08, CALL.talk + 0.63, s), 0.9 * on(CALL.reach2, CALL.reach2 + 0.95, s) * (1 - 0.3 * on(CALL.snap2 + 0.6, CALL.snap2 + 1.0, s)) * (1 - on(14.0, 15.4, s)));
      const looks = smooth(CALL.snap + 0.25, CALL.snap + 0.7, s) * (1 - smooth(8.2, 9.2, s)), looks2 = smooth(CALL.snap2 + 0.25, CALL.snap2 + 0.8, s) * (1 - smooth(14.2, 15.2, s)), hopes = smooth(CALL.rings2 + 0.15, CALL.rings2 + 0.6, s) * (1 - smooth(CALL.snap2, CALL.snap2 + 0.4, s)), sinks = Math.max(smooth(7.6, 9.4, s) * (1 - smooth(CALL.rings2 + 0.1, CALL.rings2 + 0.5, s)) * 0.8, smooth(13.6, 15.4, s));
      const k = lerp(1, 0.86, g.cold), mine: Vec3 = [lerp(1.05, 0.78, g.cold), lerp(1.02, 0.76, g.cold), lerp(0.98, 1.0, g.cold)].map((v) => v * k) as Vec3, seat: Vec3 = into(now.yours, [0, 1.4, 0.2]), down = qrot(now.yours.rot, [0, -1, 0.1]);
      const cut1 = smooth(CALL.snap, CALL.snap + 0.25, s), cut2 = smooth(CALL.snap2, CALL.snap2 + 0.25, s), dir = (to: Vec3, cut: number): Vec3 => norm(mix3(norm(sub(to, seat)), down, cut));
      const me = person(f, now.yours, 0, YOU, { lean: warm * 0.095 * beat(0.8) + 0.02 * beat(0.13) - 0.05 * looks + 0.05 * hopes, nod: warm * 0.2 * beat(0.8, 0.5) - 0.12 * ring1 - 0.34 * looks + 0.34 * looks2 + 0.12 * hopes + 0.1 * sinks, hop: 0.036 * laugh * Math.abs(Math.sin(s * 11)) + 0.012 * hopes, bow: 0.03 * Math.max(looks, looks2) + 0.115 * sinks }, 
        { left: { up: left, way: dir(into(now.kids, [0.4, 1.7, 0.2]), cut2), rings: ring2 }, right: { up: right, way: dir(into(now.hers, [-0.3, 1.5, 0.2]), cut1), rings: ring1 } }, mine);
      // your child: one cup; it calls you, and tells the lamp
      const lifts = Math.max(1 - on(CALL.talk + 0.1, CALL.talk + 0.7, s), on(CALL.rings2 - 0.55, CALL.rings2 - 0.05, s)), tells = smooth(CALL.snap2 + 0.5, CALL.snap2 + 1.3, s), up = qrot(now.kids.rot, [0.15, 1, 0.25]), giggles = Math.max(on(1.5, 1.7, s) * (1 - on(2.0, 2.2, s)), on(13.9, 14.1, s) * (1 - on(14.8, 15.0, s))), v = says.kids(s);
      const kid = person(f, now.kids, 1, KID, { lean: warm * 0.1 * beat(0.85, 2) - 0.15 * tells + 0.03 * tells * beat(0.3), nod: 0.07 * v + warm * 0.18 * beat(0.85, 2.6) - 0.1 * tells, hop: 0.036 * giggles * Math.abs(Math.sin(s * 13.7)), bow: 0 }, { left: null, right: { up: lifts, way: norm(mix3(norm(sub(into(now.yours, [-0.5, 1.6, 0.2]), into(now.kids, [0.4, 1.7, 0.2]))), up, smooth(CALL.snap2 + 0.3, CALL.tight2, s))), rings: 0 } }, [1.02 * g.kids, 1.02 * g.kids, 1.0 * g.kids]);
      batch.count = list.length; if (list.length) batch.set(list);
      return { mine: me.right!, mine2: me.left!, kids: kid.right!, crown: kid.head };
    },
  };
}
