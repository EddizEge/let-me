/**
 * Her room as one of the fifty. While the whole house works late, three people sit at her table under the lamp, and there is no paper
 * anywhere: you, your child and she, her hands on your shoulders. By day you play. And when there is no work and no pay you sit like everybody else, a box on your
 * knees, and the neighbours whose lamps have gone out sit down with you. The clock, and the hour every lamp goes out, are those of the house (house/lamps.ts).
 */
import { Stuff, type Batch, type Frame, type Inst, type Stage } from '../../contracts';
import { Paper } from '../../kit/paper';
import { clamp, quat, smooth, type Vec3 } from '../../math';
import { lamps } from '../../render/lamps';
import { at } from '../../story';
import { boil, HOUSE_GL, houseClock, leave, swellOf } from '../house/lamps';
import { rgb, SHIRT } from '../house/people';
import { actId, figure, PUPPET } from '../house/puppet';
import { NECK, SHADE } from '../kitchen/lamp';
import { between, PARENT, pose, POSES, troupe, type Actor, type Body, type Pose } from '../kitchen/people';
import { AGES } from './grown';
import { ARRIVES, LOOK, OVER } from './lamp';
import { here } from './room';
import { LAID } from './times';

/** The hours of the house at which you get up and play, and at which you sit there with a box: in the dark of the last night. */
const ROOM = 22, PLAY = 0.75, JOBLESS = 8.12;
/** Where the table stands, and who sits behind it. */
const TOP = { x: 0.02, y: 0.74, z: 1.45, w: 1.6, d: 0.68 }, YOU = -0.47, KID = 0.5, BEHIND = 0.98, /** in front of it, with the box */ LONE = -0.1;
/** Right under a lamp card pales: these are the orange and the green of your kitchen, a little deeper. */
const ORANGE: Body = { ...PARENT, colour: '#c97a20', skin: '#d8963a' }, TEEN: Body = { ...AGES[1], colour: '#6c8f50', skin: '#93b078' };

/** size, colour, act, where, which way (1 = right), the hour. Behind the table, at its ends, in front of it. Nobody else wears your orange or the green of your child. */
const T = { A: 1, O: 0.94, T: 0.86, C: 0.64 }, SEATS: [keyof typeof T, string, string, number, number, 1 | -1, number][] = [
  ['A', 'b', 'box', 0.6, 0.62, 1, 9.8], ['T', 'k', 'box', -0.56, 0.62, 1, 10.1], ['O', 'r', 'box', 1.0, 0.72, -1, 10.45], ['A', 'd', 'box', -0.98, 0.72, 1, 10.75], ['A', 'b', 'box', 0.56, 1.98, -1, 11.3], ['T', 'k', 'box', 1.03, 1.9, -1, 11.8],
];
const GUESTS = `${HOUSE_GL}${PUPPET}
void act(inout vec3 p, inout vec3 n, inout One i) { // i_own: act + phase, comes, goes
  int part = int(a_part + 0.5), act = int(i.own.x); float c = clock(), s = c - i.own.y; bool child = i.size.y < 0.75;
  if (s < 0.0 || c >= i.own.z || !shows(part, act, i.seed, child)) { p = vec3(0.0); return; }
  vec3 q = a_pos, m = normalize(a_nor.xyz); puppet(q, m, part, act, c, fract(i.own.x), 0.0, child ? 1.42 : 1.12);
  p = q * vec3(i.size.x, i.size.y * (0.72 + 0.28 * smoothstep(0.0, 0.14, s)), i.size.y); n = vec3(m.x * sign(i.size.x), m.yz); i.tint = dyed(part, i.tint, i.seed, i.size.y > 0.9 && i.size.y < 0.96) * dusk(${ROOM});
}`;

/** What the three of you do: 0 the evening before, 1 the long day, 2 no work, no pay. */
export const stageOf = (f: Frame): 0 | 1 | 2 => { const c = houseClock(f); return f.beat === at('three') && f.done < PLAY ? 0 : c < JOBLESS ? 1 : 2; };
/** The table comes up out of the floor like a page of a pop-up book, and you two with it. */
const laid = (f: Frame): number => (f.beat === at('three') ? smooth(LAID.from, LAID.to, f.since) : f.beat > at('three') ? 1 : 0);
/** Where her hands go: on your shoulder and on that of your child; together, while you play; on the table. World. */
export function hands(f: Frame): [Vec3, Vec3] {
  const s = stageOf(f), c = 0.035 + 0.055 * Math.abs(Math.sin(f.tick * 7)); return s === 0 ? [here(YOU + 0.16, 0.985, BEHIND + 0.03), here(KID - 0.115, 0.865, BEHIND + 0.03)] : s === 1 ? [here(0.03 - c, 1.05, 1.0), here(0.03 + c, 1.05, 1.0)] : [here(-0.2, TOP.y + 0.04, 1.16), here(0.27, TOP.y + 0.04, 1.16)];
}
/** Seconds since you sit there without work. The camera has almost arrived: the box comes down on your knees; while it says "No work. No pay." your head sinks, and your child lays its hand on your shoulder. */
const idle = (f: Frame): number => (f.beat === at('three') ? f.done - JOBLESS : 1e3), DROP = { from: 0.18, to: 0.66 }, SINKS = 1.2, HAND = 1.5;
/** 0 = the box is still in the air, 1 = it lies on your knees. */
const landed = (f: Frame): number => clamp((idle(f) - DROP.from) / (DROP.to - DROP.from), 0, 1);
/** How far your head has fallen on your chest, metres: a flat puppet cannot bow, so its neck gets shorter. */
const bowed = (f: Frame): number => (stageOf(f) === 2 ? 0.125 * smooth(SINKS, SINKS + 0.7, idle(f)) : 0);
function family(f: Frame): Actor[] {
  const s = stageOf(f), t = f.tick, up = quat([1, 0, 0], -1.5 * (1 - laid(f)) ** 2), beat = (hz: number, by = 0): number => smooth(-0.35, 0.35, Math.sin(t * hz * 6.283 + by));
  if (s === 2) {
    const u = idle(f), knock = Math.exp(-(((u - DROP.to - 0.07) / 0.1) ** 2)), waits = 1 - smooth(DROP.to - 0.1, DROP.to + 0.05, u), sinks = smooth(SINKS, SINKS + 0.7, u), lays = smooth(HAND, HAND + 0.5, u), pats = Math.exp(-(((u - HAND - 0.62) / 0.09) ** 2));
    const holds = pose({ sit: 1, at: [0, -0.42 - 0.025 * knock, 0], lean: 0.03 + 0.06 * knock + 0.02 * sinks, nod: -0.2 * waits + 0.12 * knock + 0.3 * sinks + 0.015 * Math.sin(t * 0.8), armL: [-0.2 - 0.5 * waits, 0.5, 0.75], armR: [0.2 + 0.5 * waits, -0.5, 0.75] });
    return [
      { body: 0, pose: holds, pos: here(LONE, 0, 2.0) },
      { body: 1, pose: between(pose({ lean: 0, nod: -0.1 - 0.12 * smooth(SINKS, SINKS + 0.4, u), armL: [-0.12, 0.08], armR: [0.14, -0.08] }), pose({ lean: -0.1 - 0.02 * pats, nod: -0.27, armL: [-0.12, 0.08], armR: [1.15 - 0.09 * pats, 0.2] }), lays), pos: here(LONE - 0.47, 0, 1.94) },
    ];
  }
  if (s === 1) { const a = beat(0.95), b = beat(1.3, 1), swing = (k: number, way: number): Pose => between({ ...POSES.up, lean: 0.12 * way, nod: -0.1 * way }, { ...POSES.up, lean: -0.12 * way, nod: 0.12 * way, armL: [-2.2, -0.5], armR: [2.2, 0.5] }, k); return [{ body: 0, pose: swing(a, 1), pos: here(YOU - 0.05, 0.03 * a, BEHIND) }, { body: 1, pose: swing(b, -1), pos: here(KID + 0.05, 0.13 * Math.abs(Math.sin(t * 4.2)), BEHIND) }]; }
  const rest: Pose = pose({ sit: 1, at: [0, -0.36, 0], lean: -0.03, nod: -0.12, armL: [-0.3, 0.7, 0.4], armR: [0.3, -0.7, 0.4] }), tells: Pose = { ...rest, lean: 0.03, nod: -0.2, armR: [1.75, 0.55] }, listens: Pose = pose({ sit: 1, at: [0, -0.28, 0], lean: 0.05, nod: 0.18, armL: [-0.3, 0.7, 0.4], armR: [0.3, -0.7, 0.4] }), laughs: Pose = { ...listens, nod: 0.02, armL: [-2.5, -0.3], armR: [2.5, 0.3] };
  return [{ body: 0, pose: between(rest, tells, beat(0.42)), pos: here(YOU, 0, BEHIND), rot: up }, { body: 1, pose: between(listens, laughs, beat(0.42, -1.5)), pos: here(KID, 0, BEHIND), rot: up }];
}

export interface Table { batches: Batch[]; update(f: Frame): void }
export function createTable(stage: Stage): Table {
  const alive = (f: Frame): boolean => (f.beat === at('three') || f.beat === at('shout')) && f.cam.eye[2] > 17, mine = (f: Frame): boolean => alive(f) && (f.beat !== at('three') || f.since >= ARRIVES), home = (f: Frame): boolean => alive(f) && laid(f) > 0 && houseClock(f) < leave(ROOM);
  // a light table with a cloth on it, four plates, a bowl
  const p = new Paper(), { x, y, z, w, d } = TOP; p.ink('#c9a06b', Stuff.Card).box(w - 0.06, 0.03, d - 0.05, '', [x, y - 0.034, z]); for (const a of [-1, 1]) for (const b of [-1, 1]) p.box(0.055, y - 0.03, 0.055, '', [x + a * (w / 2 - 0.09), 0, z + b * (d / 2 - 0.08)]);
  p.ink('#f3ead8').box(w, 0.005, d, '', [x, y - 0.004, z]).box(w, 0.1, 0.005, '', [x, y - 0.1, z + d / 2]); for (const a of [-1, 1]) p.box(0.005, 0.1, d, '', [x + (a * w) / 2, y - 0.1, z]); p.ink('#c98273').box(w + 0.002, 0.02, 0.006, '', [x, y - 0.085, z + d / 2 + 0.001]);
  for (const [a, b] of [[YOU, 1.3], [KID, 1.3], [0.02, 1.27], [0.24, 1.62]]) p.ink('#7f97a8', Stuff.Card).put([a, y, b], [0, 0, 0], (q) => q.turn([[0, 0.0045], [0.066, 0.0045], [0.112, 0.0185], [0.1155, 0.0185], [0.1155, 0.0155], [0.07, 0], [0, 0]], 24)); p.ink('#d9a03a', Stuff.Card).put([-0.16, y, 1.58], [0, 0, 0], (q) => q.turn([[0, 0.02], [0.09, 0.03], [0.13, 0.1], [0.137, 0.1], [0.1, 0.012], [0.05, 0], [0, 0]], 24));
  // the shade that came from the window: the same one
  const { r, rim, top, neck } = SHADE, o = rim - NECK[1], h = top - NECK[1], shade = new Paper().piece(0).ink('#3c4240', Stuff.Card).turn([[r, o], [neck, h]], 22, false).ink('#b9803f').turn([[neck - 0.002, h - 0.004], [r - 0.004, o + 0.001]], 22, false);
  shade.ink('#2d3230', Stuff.Card).turn([[neck + 0.002, h - 0.002], [neck * 0.62, h + 0.03], [0.018, h + 0.036], [0.006, h + 0.08]], 12).box(0.0096, 2.62 - OVER[1], 0.0096, '', [0, 0, 0]).ink('#c8321f').wire([[0, h, 0.052], [0, o - 0.01, 0.262], [0, o - 0.04, 0.3], [0, o - 0.2, 0.3]], 0.005, 5); shade.piece(31).ink('#ffd08a', Stuff.Light).turn([[r - 0.01, o + 0.003], [0, o + 0.03]], 22).turn([[r - 0.004, o - 0.007], [r - 0.004, o + 0.004]], 22, false);
  const load = new Paper(); load.ink('#8a6a48', Stuff.Card).box(0.36, 0.4, 0.34, 'Yy', [0, 0, 0]).ink('#d4b07c').box(0.44, 0.26, 0.32, '', [0, 0.52, 0.3]).ink('#a87446').box(0.07, 0.262, 0.322, 'y', [0, 0.52, 0.3]);
  const BURN = `${HOUSE_GL} float burning() { return lampOf(${ROOM}) * (1.0 + 0.45 * swell()); }`, lit: Vec3 = here(OVER[0], OVER[1] - 0.2, OVER[2]), you: Body = { ...ORANGE }, folk = troupe(stage, 'you and your child', [you, TEEN], 2, { when: home, crooked: 0.004 });
  const LAMP: Inst = { pos: lit, size: [1.32, 2.42, 2.75], tint: [1, 0.79, 0.54], glow: 0.52, seed: 0.5, own: [1, 1.2, 0.8, 0.34] };
  const clocked = [
    stage.batch('her lamp', shade.mesh(stage.gl), [{ pos: here(...OVER), rot: quat([1, 0, 0], -LOOK), seed: 0.4, glow: 1 }], { rise: 'none', crooked: 0, when: mine, act: `${BURN} void act(inout vec3 p, inout vec3 n, inout One i) { i.glow = a_part > 30.5 ? max(burning(), 0.002) : burning() * 0.05; }` }),
    stage.batch('her guests', figure(1).mesh(stage.gl), SEATS.map(([size, colour, act, sx, sz, way, comes], k): Inst => ({ pos: here(sx, 0, sz), size: [T[size] * way, T[size], T[size]], tint: rgb(SHIRT[colour]), seed: (0.137 + k * 0.618) % 1, own: [actId(act) + ((k * 0.37) % 0.98), comes, leave(ROOM) + 0.05, 0] })), { rise: 'none', crooked: 0.008, when: (f) => alive(f) && houseClock(f) > 9, act: GUESTS }),
    lamps(stage, 'light of her lamp', [LAMP], { room: 2, when: mine, act: `${BURN} void act(inout vec3 p, inout vec3 n, inout One i) { i.glow *= burning(); }` }),
  ];
  const board = stage.batch('her table', p.mesh(stage.gl), [{ pos: here(0, 0, 0), seed: 0.21 }], { rise: 'none', crooked: 0.003, when: (f) => laid(f) > 0 && f.story < at('call') }), box = stage.batch('your box', load.mesh(stage.gl), [{ pos: here(LONE, 0, 2.0), rot: quat([0, 1, 0], 0.08), seed: 0.6 }], { rise: 'none', crooked: 0.004, act: 'void act(inout vec3 p, inout vec3 n, inout One i) { if (a_pos.y > 0.45) p.y += i.own.x; }', when: (f) => home(f) && stageOf(f) === 2 });
  return { batches: [board, folk.batch, box, ...clocked], update(f) { if (!alive(f)) return; for (const b of clocked) b.boil = boil(houseClock(f), false, swellOf(f)); if (home(f)) { you.neck = ORANGE.neck - bowed(f); folk.show(f, family(f)); }
    // while you sit in front of it, it throws some of its light towards us: on you and on your child
    const own = stageOf(f) === 2 ? smooth(0, 0.5, idle(f)) : 0; clocked[2].set(own > 0.01 ? [LAMP, { ...LAMP, pos: here(LONE - 0.2, 1.8, 3.0), size: [0.95, 1.78, 1.5], tint: [1, 0.86, 0.66], glow: 0.56 * own, own: [0.01, 0, 0, 0] }] : [LAMP]); clocked[2].count = own > 0.01 ? 2 : 1;
    board.set([{ pos: here(0, 0, 0), size: [1, Math.max(laid(f), 0.002), 1], seed: 0.21 }]); if (stageOf(f) === 2) box.set([{ pos: here(LONE, 0, 2.0), rot: quat([0, 1, 0], 0.08), size: [1, 1, 1], seed: 0.6, own: [1.05 * (1 - landed(f) ** 2), 0, 0, 0] }]); } };
}
