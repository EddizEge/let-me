/**
 * Paper puppets as cut-out animators really use them: flat card, brass fasteners in the joints, no face (also used by
 * the scenes mother and street).
 *
 *   Many, far away:   const sitting = figure(new Paper(), PARENT, POSES.sit, 0).mesh(gl);          one mesh per pose, instanced as usual
 *   Close, acting:    const cast = troupe(stage, 'people', [PARENT, CHILD], 2);                    all puppets together are one batch
 *                     cast.show(f, [{ body: 0, pose: play(s, KEYS), pos, rot }, ...]);              once per picture
 *
 * A puppet stands on y = 0, faces +z and is flat in x and y. Angles are radians, counter-clockwise as the viewer sees them; 0 = the limb
 * hangs straight down, so +PI / 2 points to the right of the picture and PI points up. L and R are the left and right of the PICTURE.
 */
import { Stuff, type Batch, type Frame, type Inst, type Stage } from '../../contracts';
import { Paper, type Colour } from '../../kit/paper';
import { add, clamp, lerp, mul, qmul, qrot, quat, smooth, type Quat, type Vec3 } from '../../math';
import { upright } from './turn';

export type Limb = [joint: number, bend: number, /** out of the plane, towards the viewer */ reach?: number, /** the forearm once more, from the elbow on: -reach = it stands upright on an elbow that rests on the table */ fold?: number];
export interface Pose {
  /** The body about its hips, the head about its neck. */
  lean: number; nod: number;
  /** Shoulder and elbow, hip and knee. */
  armL: Limb; armR: Limb; legL: Limb; legR: Limb;
  /** 1 = the legs fold forward at the hips and down at the knees: sitting, seen from the front. */
  sit: number;
  /** Where the hips are, away from where they are when it stands (metres), and which way it faces (about the upright axis). */
  at: Vec3; turn: number;
  /** The hand on this side is closed round something: 1 = yes. */
  gripL: number; gripR: number;
}
/** Metres. Widths are halves. The joints lie on the lines the lengths run along. */
export interface Body {
  head: number; neck: number; torso: number; skirt: number; shoulder: number; hem: number;
  upper: number; fore: number; hand: number; arm: number; thigh: number; shin: number; leg: number; foot: number;
  /** A small knot of hair. */
  bun?: number; /** the paper crown: whoever wears it is the child */ crown?: boolean;
  colour: Colour; skin: Colour; stuff?: Stuff; thick?: number;
}
/** 1.65 m, broad, ochre. */
export const PARENT: Body = { head: 0.12, neck: 0.012, torso: 0.52, skirt: 0.15, shoulder: 0.21, hem: 0.17, upper: 0.27, fore: 0.22, hand: 0.096, arm: 0.046, thigh: 0.42, shin: 0.4, leg: 0.066, foot: 0.17, colour: '#d69a3a', skin: '#e2ad55' };
/** 1.04 m and a crown: a child at first sight. Its head is as large as the parent's and wider than its shoulders, its arms are short. Dusty sage. */
export const CHILD: Body = { head: 0.122, neck: 0.004, torso: 0.3, skirt: 0.1, shoulder: 0.1, hem: 0.136, upper: 0.16, fore: 0.135, hand: 0.058, arm: 0.033, thigh: 0.24, shin: 0.21, leg: 0.044, foot: 0.11, crown: true, colour: '#828d7c', skin: '#98a290' };
/** The crown of yellow paper, three points, cut by hand: the same in every scene. shape(r) = its outline on a head of radius r, from the middle of the head. */
export const CROWN = { colour: '#f6d04a', shape: (r: number): [number, number][] => ([[-0.94, 0.44], [-0.5, 0.29], [0, 0.23], [0.48, 0.28], [0.92, 0.41], [1.02, 0.84], [1.1, 1.36], [0.8, 1.12], [0.49, 0.97], [0.27, 1.26], [0.03, 1.62], [-0.24, 1.24], [-0.48, 0.99], [-0.78, 1.14], [-1.12, 1.42], [-1.04, 0.9]] as [number, number][]).map(([x, y]) => [x * r, y * r]) };
/** 1.55 m, bent (give her a lean of 15 degrees), a small knot of hair. */
export const OLD: Body = { ...PARENT, head: 0.115, torso: 0.47, shoulder: 0.175, hem: 0.185, skirt: 0.24, upper: 0.24, fore: 0.21, hand: 0.066, arm: 0.036, thigh: 0.39, shin: 0.37, leg: 0.05, foot: 0.14, bun: 0.045, colour: '#efe7d6', skin: '#efe7d6', stuff: Stuff.Tracing };
export const tall = (b: Body): number => b.thigh + b.shin + 0.02 + b.torso + b.neck + b.head * 2.16;

const NONE: Limb = [0, 0];
export const pose = (p: Partial<Pose> = {}): Pose => ({ lean: 0, nod: 0, armL: [-0.1, 0.06], armR: [0.1, -0.06], legL: NONE, legR: NONE, sit: 0, at: [0, 0, 0], turn: 0, gripL: 0, gripR: 0, ...p });
/** Large and simple, so that they still read when a person is 40 pixels tall. */
export const POSES = {
  stand: pose({ legL: [-0.05, 0], legR: [0.05, 0] }),
  walk: pose({ lean: -0.06, armL: [-0.55, 0.35], armR: [0.5, 0.4], legL: [-0.42, 0.1], legR: [0.38, -0.5] }),
  sit: pose({ sit: 1, armL: [-0.28, 0.62], armR: [0.28, -0.62], at: [0, -0.4, 0] }),
  bend: pose({ lean: 0.75, nod: 0.25, armL: [0.1, 0.35], armR: [0.35, 0.3], legL: [-0.12, 0.05], legR: [0.1, -0.05] }),
  up: pose({ nod: 0.08, armL: [-2.75, -0.18], armR: [2.75, 0.18], legL: [-0.12, 0], legR: [0.12, 0] }),
  lift: pose({ lean: 0.08, nod: 0.12, armL: [-2.6, -0.55], armR: [2.6, 0.55], legL: [-0.2, 0.05], legR: [0.16, 0] }),
  dance: pose({ lean: 0.16, nod: -0.3, armL: [-2.2, -0.7], armR: [1.2, 0.9], legL: [-0.35, 0.65], legR: [0.12, 0] }),
  hug: pose({ lean: 0.1, nod: 0.3, armL: [0.55, 0.95], armR: [0.95, 0.75], legL: [-0.06, 0], legR: [0.06, 0] }),
};

const ID: Quat = [0, 0, 0, 1], X: Vec3 = [1, 0, 0], Y: Vec3 = [0, 1, 0], Z: Vec3 = [0, 0, 1], TAU = Math.PI * 2;
type Pt = [number, number];
const arc = (x: number, y: number, r: number, a0: number, a1: number, n: number, ry = r): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(a) * r, y + Math.sin(a) * ry]; });
/** A strip with round ends from (0, 0) down to (0, -l). */
const strip = (l: number, r0: number, r1: number, n: number): Pt[] => [...arc(0, 0, r0, 0, Math.PI, n), ...arc(0, -l, r1, Math.PI, TAU, n)];

/** The pieces of one puppet. The number is what a troupe's instance asks for (i_own.x), 8 per body. */
const enum Bit { Torso, Head, Upper, Fore, Grip, Thigh, Shin, Thumb }
/** The body strip is folded once down the middle: it stands by itself, and the lamp finds two sides of it. */
const FOLD = 0.2, LAYER = 0.0065;

/** Cut one piece, its joint at the origin. fine: 0 = far away, 1 = near, with fasteners. part = number of the piece: both halves of the folded strip keep it, or hands would pull them apart. */
function cut(p: Paper, b: Body, bit: Bit, fine: number, part: number): void {
  p.piece(part);
  const n = fine ? 9 : 3, t = b.thick ?? 0.005, s = b.stuff ?? Stuff.Card, w = b.arm;
  const pin = (x: number, y: number, r = 0.0125): void => {
    if (!fine) return;
    p.ink('#d8b25a', Stuff.Metal);
    for (const k of [1, -1]) p.put([x, y, (t / 2) * k], [(Math.PI / 2) * k, 0, 0], (q) => q.turn([[r, 0], [r * 0.96, 0.002], [r * 0.7, 0.0045], [r * 0.3, 0.0058], [0, 0.0062]], 12));
  };
  if (bit === Bit.Torso) {
    const top = b.torso + 0.008, x = b.shoulder, half: Pt[] = [[0, -b.skirt], [b.hem - 0.012, -b.skirt], [b.hem, -b.skirt + 0.012], [x, top - x * 0.42], ...arc(x * 0.72, top - x * 0.36, x * 0.28, 0, Math.PI / 2, n, x * 0.3), [x * 0.2, top], [0, top]];
    p.ink(b.colour, s).put([0, 0, 0], [0, FOLD, 0], (q) => q.cut(half, t)).piece(part).put([0, 0, 0], [0, -FOLD, 0], (q) => q.cut(half.map(([u, v]): Pt => [-u, v]).reverse(), t));
  } else if (bit === Bit.Head) {
    const r = b.head, y = r * 1.16, d = 0.3, tab = r * 0.29;
    const disc = arc(0, y, r, -Math.PI / 2 + d, 1.5 * Math.PI - d, fine ? 34 : 10);
    if (fine) disc.forEach((q, i) => { const k = 1 + Math.sin(i * 2.1 + r * 50) * 0.006; q[0] *= k; q[1] = y + (q[1] - y) * k; }); // scissors go round in short straight steps
    p.ink(b.skin, s).cut([[tab, -r * 0.3], ...disc, [-tab, -r * 0.3]], t);
    if (b.bun) p.cut(arc(0, y + r + b.bun * 0.62, b.bun, 0, TAU * 0.96, fine ? 16 : 6), t);
    if (b.crown) p.ink(CROWN.colour).put([0, y, t * 0.95], [0, 0, 0.03], (q) => q.cut(CROWN.shape(r), t * 0.6));
    pin(0, 0, 0.011);
  } else if (bit === Bit.Upper) { p.ink(b.colour, s).cut(strip(b.upper, w * 1.04, w * 0.9, n), t); pin(0, 0); }
  else if (bit === Bit.Fore) { // forearm and mitten in one: thumb to the right
    const h = b.hand, l = b.fore, y = -l - h * 0.8;
    const hand: Pt[] = [[-w * 0.6, -l + h * 0.1], ...arc(-h * 0.02, y, h * 0.56, Math.PI * 0.93, Math.PI * 2 - 0.35, fine ? 12 : 4, h * 0.92), [h * 0.6, y - h * 0.02], [h * 0.93, y - h * 0.2], [h * 1.06, y + h * 0.02], [h * 0.92, y + h * 0.28], [h * 0.62, y + h * 0.62], [w * 0.62, -l + h * 0.16]];
    p.ink(b.colour, s).cut(strip(l, w * 0.88, w * 0.66, n), t); p.ink(b.skin, s).put([0, 0, t * 0.8], [0, 0, 0], (q) => q.cut(hand, t)); pin(0, 0, 0.0115);
  } else if (bit === Bit.Grip) { // a mitten bent round a pencil: a full palm, the fingers in one curl, the thumb against them, and between them the place where the pencil goes through
    const h = b.hand, l = b.fore, q = (v: number[][]): Pt[] => v.map(([x, y]): Pt => [x * h, y * h - l]);
    const fist = q([[0.36, 0.14], [0.54, -0.02], [0.9, -0.2], [1.2, -0.42], [1.27, -0.56], [1.17, -0.68], [1.0, -0.66], [0.8, -0.56], [0.62, -0.54], [0.5, -0.66], [0.47, -0.82], [0.56, -0.97], [0.74, -1.04], [0.94, -1.01], [1.1, -0.93], [1.25, -0.95], [1.33, -1.08], [1.27, -1.26], [1.06, -1.43], [0.74, -1.55], [0.34, -1.58], [-0.08, -1.48], [-0.42, -1.24], [-0.6, -0.9], [-0.58, -0.5], [-0.44, -0.14], [-0.38, 0.14]]);
    p.ink(b.colour, s).cut(strip(l, w * 0.88, w * 0.66, n), t); p.ink(b.skin, s).put([0, 0, t * 0.8], [0, 0, 0], (k) => k.cut(fist, t)); pin(0, 0, 0.0115);
  } else if (bit === Bit.Thumb) { // lies over whatever the hand holds; its origin is the elbow, like the grip's
    const h = b.hand, l = b.fore;
    p.ink(b.skin, s).cut(([[0.3, -0.02], [0.56, -0.06], [0.92, -0.22], [1.2, -0.42], [1.27, -0.56], [1.17, -0.68], [0.98, -0.66], [0.72, -0.5], [0.44, -0.36], [0.28, -0.22]] as Pt[]).map(([x, y]): Pt => [x * h, y * h - l]), t);
  } else if (bit === Bit.Thigh) { p.ink(b.colour, s).cut(strip(b.thigh, b.leg, b.leg * 0.82, n), t); pin(0, 0); }
  else { const l = b.shin, r = b.leg * 0.6, f = b.foot; p.ink(b.colour, s).cut([...arc(0, 0, b.leg * 0.82, 0, Math.PI, n), [-r, -l + 0.02], [-r, -l - 0.02], [f - r, -l - 0.02], [f - r * 1.1, -l + 0.005], [f * 0.45, -l + 0.035], [r, -l + 0.055]], t); pin(0, 0, 0.0115); }
}

interface Place { pos: Vec3; rot: Quat }
const on = (o: Place, pos: Vec3, rot: Quat = ID): Place => ({ pos: add(o.pos, qrot(o.rot, pos)), rot: qmul(o.rot, rot) });
export interface Bones { hips: Place; neck: Place; /** where a hand holds things, and how it is turned */ handL: Place; handR: Place; list: [bit: number, place: Place][] }
/** Where every piece of the puppet is, in the puppet's own metres. */
export function bones(b: Body, p: Pose): Bones {
  const hips = seat(b, p), list: Bones['list'] = [[Bit.Torso, hips]];
  const neck = on(hips, [0, b.torso + b.neck, LAYER], quat(Z, p.nod)); list.push([Bit.Head, neck]);
  const arm = (side: 1 | -1, [joint, bend, reach = 0, fold = 0]: Limb, grip: number): Place => {
    // an arm that comes towards us still shows its face, not its edge; and the further it reaches over a table, the more it turns up to the lamp
    const root = shoulder(b, hips, side), z = qrot(root.rot, Z), shown = (o: Place, out: number): Place => { const t = 0.85 * smooth(0.25, 1.1, Math.abs(out)), c = Math.cos(t); return { pos: o.pos, rot: upright(qrot(o.rot, Y), [z[0] * c, z[1] * c + Math.sin(t), z[2] * c]) }; };
    const a = shown(on(root, [0, 0, 0], qmul(quat(X, -reach), quat(Z, joint))), reach), e = shown({ pos: on(a, [0, -b.upper, LAYER]).pos, rot: qmul(root.rot, qmul(quat(X, -reach - fold), quat(Z, joint + bend))) }, reach + fold);
    const flip = side > 0 ? quat(Y, Math.PI) : ID; // thumbs towards the body
    list.push([Bit.Upper, a], [grip > 0.5 ? Bit.Grip : Bit.Fore, on(e, [0, 0, 0], flip)]); if (grip > 0.5) list.push([Bit.Thumb, on(e, [0, 0, LAYER * 2.6], flip)]);
    return on(e, [b.hand * (grip > 0.5 ? 0.72 : 0.3) * -side, -b.fore - b.hand * (grip > 0.5 ? 0.8 : 0.95), LAYER * 1.3]); // in the ring between thumb and fingers
  };
  const handL = arm(-1, p.armL, p.gripL), handR = arm(1, p.armR, p.gripR);
  for (const [side, [joint, bend, reach = 0]] of [[-1, p.legL], [1, p.legR]] as const) {
    const q = p.sit * Math.PI * 0.5, a = on(hips, [side * (b.hem - b.leg * 1.15), 0, -LAYER * 1.4], qmul(quat(Z, -p.lean), qmul(quat(X, -q - reach), quat(Z, joint)))), k = on(a, [0, -b.thigh, -LAYER], qmul(quat(X, q), quat(Z, bend)));
    list.push([Bit.Thigh, a], [Bit.Shin, on(k, [0, 0, 0], side < 0 ? quat(Y, Math.PI) : ID)]);
  }
  return { hips, neck, handL, handR, list };
}

const shoulder = (b: Body, hips: Place, side: 1 | -1): Place => { const face = quat(Y, FOLD * side); return on(hips, add(qrot(face, [(b.shoulder - b.arm * 1.05) * side, b.torso - b.arm * 1.25, 0]), qrot(face, [0, 0, LAYER * 1.4])), face); };
const seat = (b: Body, p: Pose): Place => on({ pos: add([0, b.thigh + b.shin + 0.02, 0], p.at), rot: quat(Y, p.turn) }, [0, 0, 0], quat(Z, p.lean));
/** How the arm on this side has to be bent so that its hand is at a point (the puppet's own metres). elbow: which way it sticks out, +1 = to the left of the picture when the arm hangs. */
export function aim(b: Body, p: Pose, side: 1 | -1, to: Vec3, elbow: 1 | -1, over?: boolean): Limb {
  const from = shoulder(b, seat(b, p), side), q = from.rot, v = qrot([-q[0], -q[1], -q[2], q[3]], [to[0] - from.pos[0], to[1] - from.pos[1], to[2] - from.pos[2]]), up = over ?? v[1] > Math.abs(v[2]); // forwards counts as hanging, or an arm would flip over as it passes the height of its shoulder
  const reach = up ? Math.atan2(-v[2], v[1]) : Math.atan2(v[2], -v[1]), down = Math.hypot(v[1], v[2]) * (up ? -1 : 1), u = b.upper, l = b.fore + b.hand * 0.95, d = clamp(Math.hypot(v[0], down), Math.abs(u - l) + 0.01, (u + l) * 0.999);
  const a = Math.acos(clamp((u * u + d * d - l * l) / (2 * u * d), -1, 1)), e = Math.PI - Math.acos(clamp((u * u + l * l - d * d) / (2 * u * l), -1, 1));
  return [Math.atan2(v[0], down) - elbow * a, elbow * e, reach];
}

/** The same for a closed hand (grip = 1): not the palm comes to the point but what the hand holds, in the ring between thumb and fingers. over = the arm goes up to it, past the shoulder. */
export function hold(b: Body, p: Pose, side: 1 | -1, to: Vec3, elbow: 1 | -1, over = false): Pose {
  let t = to, q = p;
  for (let i = 0; i < 4; i++) { const l = aim(b, p, side, t, elbow, over); if (over && l[0] * side < 0) l[0] += side * Math.PI * 2; // up past the ear, never round behind the back
    q = side > 0 ? { ...p, armR: l } : { ...p, armL: l }; const h = bones(b, q), is = (side > 0 ? h.handR : h.handL).pos; t = add(t, [to[0] - is[0], to[1] - is[1], to[2] - is[2]]); }
  return q;
}

/** The whole puppet in one pose, glued into a sheet: for people who only stand there, or are many. */
export function figure(p: Paper, b: Body, how: Pose, fine = 1): Paper {
  bones(b, how).list.forEach(([bit, o], i) => p.put(o.pos, o.rot, (q) => cut(q, b, bit, fine, i * 32)));
  return p;
}

export interface Actor { /** which of the troupe's bodies */ body: number; pose: Pose; pos: Vec3; rot?: Quat; k?: number; seed?: number; tint?: Vec3; glow?: number; /** a second print of another actor: it trembles with it */ like?: number }
/** The light behind somebody in the dark: the same thing once more, a hair higher and further back, cold and bright; only its edge can be seen. Seen from the viewer's eye it stands behind itself. */
export const BEHIND: Vec3 = [-0.004, -0.001, -0.05], edged = (k: number, tint: Vec3 = [0.6, 0.82, 1.2]): { tint: Vec3; glow: number } => ({ tint, glow: 0.001 + 0.34 * k });
/** A sheet of paper slides up in its own plane, whichever way it is turned. */
const slips = (rot: Quat): Vec3 => { const z = qrot(rot, Z), n = mul(z, z[1] * 0.2 + z[2] < 0 ? -1 : 1), s: Vec3 = [-0.005, 0.0055, 0], d = s[0] * n[0] + s[1] * n[1]; return [s[0] - n[0] * (d + 0.003), s[1] - n[1] * (d + 0.003), -n[2] * (d + 0.003)]; };
export interface Troupe { batch: Batch; /** Puts the puppets into their poses. Call it when a new picture is due (freshly). */ show(f: Frame, actors: Actor[]): Bones[] }
/** Every shape of every body lies in the one mesh; an instance keeps the one it is (i_own.x) and drops the rest. */
const ONE = 'void act(inout vec3 p, inout vec3 n, inout One i) { if (floor(a_part / 32.0) != i.own.x) p = vec3(0.0); }';
export function troupe(stage: Stage, name: string, bodies: Body[], actors: number, options: Partial<Batch> = {}): Troupe {
  const p = new Paper(); bodies.forEach((b, i) => { for (let bit = 0; bit < 8; bit++) cut(p, b, bit, 1, (i * 8 + bit) * 32); });
  const batch = stage.batch(name, p.mesh(stage.gl), [], { room: actors * 13, act: ONE, rise: 'none', crooked: 0.0022, boil: 2.5, ...options });
  return {
    batch,
    show(f, list) {
      const all: Inst[] = [], made = list.map((a, i) => {
        const who = a.like ?? i;
        const b = bodies[a.body], k = a.k ?? 1, root = a.rot ?? ID, how = chatter(a.pose, Math.round(f.tick * 24) + who * 131, f.hand), all_ = bones(b, how);
        for (const [bit, o] of all_.list) all.push({ pos: add(a.like === undefined ? a.pos : add(a.pos, slips(qmul(root, o.rot))), mul(qrot(root, o.pos), k)), rot: qmul(root, o.rot), size: [k, k, k], tint: a.tint, glow: a.glow, seed: ((a.seed ?? 0.13 + who * 0.37) + bit * 0.017) % 1, own: [a.body * 8 + bit, 0, 0, 0] });
        return all_;
      });
      batch.count = all.length; if (all.length) batch.set(all);
      return made;
    },
  };
}
/** Nobody puts a puppet back exactly where it was: every picture the joints are off by a hair. */
function chatter(p: Pose, n: number, hand: number): Pose {
  const r = (i: number): number => { const s = Math.sin((n + i * 17.3) * 12.9898) * 43758.5453; return (s - Math.floor(s) - 0.5) * 0.016 * hand; }, l = ([a, b, c, d]: Limb, i: number): Limb => [a + r(i), b + r(i + 1) * 1.4, c, d];
  return { ...p, lean: p.lean + r(1) * 0.5, nod: p.nod + r(2), armL: l(p.armL, 3), armR: l(p.armR, 5) };
}

/** Halfway between two poses. */
export function between(a: Pose, b: Pose, k: number): Pose {
  const m = (x: number, y: number): number => lerp(x, y, k), l = (x: Limb, y: Limb): Limb => [m(x[0], y[0]), m(x[1], y[1]), m(x[2] ?? 0, y[2] ?? 0), m(x[3] ?? 0, y[3] ?? 0)];
  return { lean: m(a.lean, b.lean), nod: m(a.nod, b.nod), armL: l(a.armL, b.armL), armR: l(a.armR, b.armR), legL: l(a.legL, b.legL), legR: l(a.legR, b.legR), sit: m(a.sit, b.sit), at: [m(a.at[0], b.at[0]), m(a.at[1], b.at[1]), m(a.at[2], b.at[2])], turn: m(a.turn, b.turn), gripL: k < 0.5 ? a.gripL : b.gripL, gripR: k < 0.5 ? a.gripR : b.gripR };
}
/** From at on, within take seconds, it gets into the pose; over = how far it shoots past it on the way. */
export interface Key { at: number; take?: number; over?: number; /** a function where finding the pose costs something: only asked when it is seen */ pose: Pose | (() => Pose) }
const seen = (p: Key['pose']): Pose => (typeof p === 'function' ? p() : p);
/** An animator thinks in poses that are held, and moves quickly between them. Give it the time of the picture (freshly), not the clock. */
export function play(s: number, keys: Key[]): Pose {
  let next = 1; while (next < keys.length && s >= keys[next].at) next++;
  let i = next - 1; while (i > 0 && s < keys[i].at + (keys[i].take ?? 0.25)) i--; // the last pose it has quite reached; what was before that nobody sees
  let now = seen(keys[i].pose);
  for (i++; i < next; i++) { const k = keys[i], x = (s - k.at) / (k.take ?? 0.25); now = between(now, seen(k.pose), x * x * (3 - 2 * x) + (k.over ?? 0) * Math.sin(Math.PI * x) * x); }
  return now;
}
/** The time s of the frame as the hand made pictures see it: it stands still until the next picture is due. */
export const freshly = (f: Frame, s: number): number => s - (f.t - f.tick);
