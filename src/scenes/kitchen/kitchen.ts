/**
 * The kitchen, twice: 2026 cut out of paper, 2076 flawless and S times as large. One builder, the same things in the
 * same places; what differs is who is there. Built in room metres: floor y = 0, table in the middle, window (z = 5.6) behind the viewer.
 */
import { GLOBE, type Batch, type Frame, type Inst, type Scene, type Stage } from '../../contracts';
import { Paper, type Mesh } from '../../kit/paper';
import { add, clamp, lerp, mix3, mul, qmul, qrot, quat, smooth, sub, type Vec3 } from '../../math';
import { acting, BOARD, SEAT, type Act } from './acting';
import { Globe, grown, SWELLS } from './globe';
import { last, type Last } from './last';
import { DAWN, EMBER, lampAt, NECK, PIVOT, tagAt, type Lamp } from './lamp';
import { lamps } from '../../render/lamps';
import { Marks, PARTS, reaches } from './marks';
import { Papers } from './papers';
import { BEHIND, bones, CHILD, edged, freshly, PARENT, troupe, type Actor, type Troupe } from './people';
import { ASIDE, HERS, HOOK, LOOSE, MUG, ROUND, TASK, YEAR_AT } from './places';
import { furniture, shell } from './set';
import { Things } from './things';
import { at as beatNo } from '../../story';
import { Winter } from './winter';
import { MIDST, shining, Wonder } from './wonder';

const KINDS = ['deck', 'ask', 'cup', 'stop'] as const;
/** The viewer has put the light out: everybody is still there, and after a while the morning comes. Until somebody pulls again: then it is the first evening. */
const leaving = (f: Frame): boolean => f.beat === 0 && f.done < 0 && f.ended >= 0;
export interface Room { at: Vec3; scale: number; year: 2026 | 2076 }
const Y: Vec3 = [0, 1, 0], X: Vec3 = [1, 0, 0], Z: Vec3 = [0, 0, 1], RED = '#c8321f', CORD = 0.0048, THICK = 1.35; // a carpenter's pencil: it is what the whole scene 'work' is about, and it must be seen on a telephone
let cuts: [Mesh, Mesh] | null = null; // both kitchens are cut from the same sheets

export function createKitchen(stage: Stage, room: Room): Scene {
  const { at, scale: k, year } = room, now = year === 2026, name = (n: string): string => `kitchen${year}.${n}`;
  const when = now ? (f: Frame): boolean => f.beat < 4 || (f.beat === 4 && f.since < 2.6) || f.beat >= 9 : (f: Frame): boolean => f.beat === 8;
  /** Before the room can be seen the planet hangs in the dark, and above it the last red thread ends in a wooden bead (the thread: city/threads.ts). */
  const alone = (f: Frame): boolean => !now && f.beat === 7 && f.since > 4.3, LINE: Vec3 = [0, GLOBE[1] + 0.26, 0];
  cuts ??= [shell(stage.gl), furniture(stage.gl)];
  const [walls, still] = cuts.map((m, i) => stage.batch(name(i ? 'set' : 'shell'), m, [{ pos: at, size: [k, k, k], seed: 0.3 }], { rise: 'none', crooked: 0.0035 * k, boil: 0.5, cast: i > 0, when }));
  const things = new Things(stage, name('things'), at, k, { when: (f) => when(f) || alone(f) }), papers = now ? new Papers(stage, name('papers'), at, k, { when }) : null, marks = now ? new Marks(stage, name('marks'), at, k, { when }) : null, wires = new Wires(stage, name('wires'), at, k, { when });
  const cast: Troupe | null = now ? troupe(stage, name('people'), [PARENT, CHILD], 4, { when }) : null;
  const WORK = beatNo('work'), KID = beatNo('kid'), KEEP = beatNo('keep'), wonder = now ? new Wonder(stage, { when: (f) => f.beat === KID && f.done >= 0 }) : null;
  const globe = now ? new Globe(stage, { when: (f) => (f.beat === 0 && f.done >= SWELLS) || f.beat >= KEEP || leaving(f) }) : null;
  /** What the lamp talks about is lit from the front: the globe, the homework. Forty white sheets under one lamp throw its light about: at each other, at the two who are happy, and most of it at the child in the air; two years later it is what comes out of the homework that shines in their faces. No wall, no floor stands in these boxes. */
  const flock = now ? lamps(stage, name('flock'), [{ pos: at, glow: 0 }, { pos: at, glow: 0 }, { pos: at, glow: 0 }], { when: (f) => (f.beat === 0 && f.done > SWELLS) || f.beat === WORK || f.beat === KID || f.beat >= KEEP || leaving(f) }) : null;
  const batches: Batch[] = [walls, still, things.batch, wires.batch]; if (papers) batches.push(papers.batch); if (marks) batches.push(marks.batch); if (cast) batches.push(cast.batch); if (wonder) batches.push(wonder.batch); if (globe) batches.push(globe.batch);
  const winter = now ? new Winter(stage, (f) => f.beat === KID || (f.beat === KID + 1 && f.since < 1.6)) : null; if (winter) batches.push(...winter.batches); if (flock) batches.push(flock);
  const rim = now ? null : lamps(stage, name('rim'), [{ pos: at, glow: 0 }, { pos: at, glow: 0 }, { pos: at, glow: 0 }, { pos: at, glow: 0 }], { when: (f) => alone(f) || (f.beat === 8 && f.since > 1.6) }); if (rim) batches.push(rim);

  /** formed: 0 = all there is of it is the last red thread, straight down to the top of the planet; 1 = a cord with a bead that hangs from a lamp. */
  const lamp = (f: Frame, l: Lamp, formed = 1, shines = 0): void => {
    const on = (p: Vec3): Vec3 => add(l.neck, qrot(l.rot, sub(p, NECK))); // a point of the lamp as it was built, where it is now
    things.put('shade', { at: on(PIVOT), rot: l.rot }); things.put('bulb', { at: on(PIVOT), rot: l.rot, glow: Math.max(l.on * (1.1 + 0.5 * f.talk), 0.004) });
    wires.put(PIVOT, on([0, 2.206, 0]), 0.0048, '#2b2a29');
    const top = on([0, 2.128, 0.052]), rim = on([0, 1.9, 0.262]), end = mix3(LINE, l.bead, formed), eye = mix3([0, 2, 0], l.eye, formed);
    const thick = CORD * (1 + 0.45 * Math.min(shines * 2, 1)); wires.put(top, rim, thick, RED, undefined, shines); wires.put(rim, eye, thick, RED, undefined, shines); wires.put(eye, end, lerp(0.0016, thick, formed), RED, [f.cord.swing[0] * -0.12, 0, f.cord.swing[1] * -0.12], shines);
    things.put('bead', { at: end, rot: quat(Z, f.cord.swing[0]), k: now ? 1 : 1.2, glow: shines ? (now ? 1.6 : 0.55) * shines : undefined });
  };
  const paper = (f: Frame): void => {
    const z: Last | null = f.beat >= KEEP || leaving(f) ? last(f) : null, a: Act = z ?? acting(f), l = lampAt(f, 2026), tag = tagAt(f), d = f.done < 0 ? -1 : freshly(f, f.done), work = f.beat === WORK, home = f.beat >= KID && f.beat < KEEP, w = work ? a.wind : -1, glad = smooth(0.7, 1.9, w) * (1 - smooth(3.9, 5.1, w)), glow = f.beat === KID ? shining(d) : 0;
    flock?.set(leaving(f) ? [{ pos: add(at, [0.5, 1.25, -1.15]), size: [2.1, 1.6, 0.52], tint: [0.62, 0.76, 1], glow: 0.001 + 0.24 * smooth(0.05, 0.5, f.ended) * (1 - smooth(DAWN, 3.6, f.ended)) }, { pos: at, glow: 0 }, { pos: at, glow: 0 }] // what is left of the evening on the wall behind the two
      : work && d < 0 ? [{ pos: add(at, [0.06, 1.2, 0.6]), size: [0.34, 0.43, 0.9], tint: [1, 0.93, 0.8], glow: 0.001 + 0.42 * smooth(3.5, 4.0, f.since) * (1 - 0.6 * smooth(5.2, 5.9, f.since)) }, { pos: at, glow: 0 }, { pos: at, glow: 0 }]
      : work ? [{ pos: add(at, [0, 2, 6]), size: [2.15, 0.66, 5.75], tint: [1, 0.89, 0.72], glow: 0.001 + 0.8 * glad }, { pos: add(at, [0.15, 1.45, 0.75]), size: [1.3, 0.99, 1.7], tint: [1, 0.86, 0.66], glow: 0.001 + 0.32 * glad }, { pos: add(add(at, a.actors[1].pos), [0, 0.72, 0.75]), size: [0.62, 0.53, 1], tint: [1, 0.93, 0.8], glow: 0.001 + 0.6 * a.aloft }]
      : f.beat === 0 ? [{ pos: add(at, [-0.1, 1.21, 0.75]), size: [0.4, 0.45, 0.98], tint: [1, 0.9, 0.74], glow: 0.001 + 0.35 * grown(d) }, { pos: add(at, [0.66, 1.24, 0.5]), size: [0.36, 0.48, 0.8], tint: [1, 0.9, 0.7], glow: 0.001 + 0.26 * grown(d) }, { pos: add(at, [-0.2, 1.56, 0.1]), size: [0.34, 0.36, 0.8], tint: [1, 0.9, 0.7], glow: 0.001 + 0.42 * grown(d) }]
      : [{ pos: add(add(at, MIDST), [0.06, -0.235, 0.48]), size: [1.2, 0.51, 1.1], tint: [1, 0.86, 0.6], glow: 0.001 + 0.6 * glow }, { pos: add(at, [0.42, 1.27, 0.5]), size: [0.66, 0.5, 0.75], tint: [1, 0.9, 0.66], glow: 0.001 + 0.5 * glow }, { pos: add(at, [0.05, 1.03, 0.72]), size: [0.42, 0.27, 0.9], tint: [1, 0.9, 0.74], glow: 0.001 + 0.3 * (1 - smooth(0.3, 1.2, d)) }]);
    const out = leaving(f), day = smooth(DAWN, 3.8, f.ended), sees = out ? lerp(1 - 0.7 * smooth(0, EMBER, f.ended), 1, day) : 1, dark = lerp(0.1, 1, day), edge = out ? smooth(0.05, 0.6, f.ended) * (1 - smooth(2.2, 3.3, f.ended)) : 0; // without the lamp they are only dark shapes, until it dawns
    lamp(f, l, 1, 0.34 * (f.beat > KEEP ? smooth(0.2, 1.4, f.since) : f.beat === 0 && f.done < 0 && f.ended >= 0 ? 1 - smooth(0, 1.6, f.ended) : 0)); things.dim = sees; things.put('tag', { at: tag.at, rot: tag.rot });
    a.chairs.forEach((c, i) => things.put('chair', { at: c.at, rot: c.rot, seed: 0.2 + i * 0.4 })); things.put('books', { at: add(a.chairs[1].at, [-0.03, 0.451, 0.01]), rot: a.chairs[1].rot });
    if (!z) things.put('mug', { at: MUG, rot: quat(Y, -0.5) }); if (f.beat === 0 && f.done < 6) things.put('steam', { at: add(MUG, [0.004, 0.1, 0]), rot: quat(Y, f.tick * 0.9) }); // then it is cold, and the child is behind it
    const lies = { at: reaches(a.board, [0, 0.17, 0]), rot: a.board.rot, seed: 0.42 }, task = { at: TASK.at, rot: quat(X, -TASK.tilt), seed: 0.42 };
    if (z) {
      const model = globe!.show(3.2 + 0.25 * Math.sin(f.tick * 0.5), a.board, sees, ASIDE, edge), house = { at: model.at, rot: model.rot, k: model.k / 0.062 }; things.put('board', lies); things.put('hole', lies); things.put('house', house);
      if (edge > 0) { things.dim = 1; things.put('house', { ...house, at: add(house.at, BEHIND), ...edged(edge) }); z.kept.forEach((h, i) => { if (h) things.put(KINDS[i], { at: add(h.at, BEHIND), rot: h.rot, k: h.k, ...edged(edge) }); }); things.dim = sees; }
      z.kept.forEach((h, i) => { if (h) things.put(KINDS[i], { at: h.at, rot: h.rot, k: h.k, tint: [h.light, h.light, h.light] }); });
    } else if (f.beat === 0) {
      things.put('board', lies); const model = d < SWELLS ? null : globe!.show(d - SWELLS, BOARD); things.put('house', model ? { at: model.at, rot: model.rot, k: model.k / 0.062 } : { at: reaches(BOARD, [ROUND.at[0], ROUND.at[1] + ROUND.r - 0.004, 0.002]), rot: quat(X, 0.12) });
      if (model) things.put('hole', lies); else { marks!.put(PARTS.crayon, 1, BOARD); marks!.put(PARTS.circle, a.circle, BOARD); }
    }
    if (home) { things.put('stand', task); things.put('sheet', task); marks!.put(PARTS.task, 1, task); if (f.beat > KID || d > 0.45) things.put('gap', task); }
    if (a.ball) things.put('ball', { at: a.ball.at, rot: a.ball.rot });
    if (home) { winter!.show(f); things.put('cloth', { at: [0, 0, 0] }); things.put('scarf', { at: add(HOOK, [0, -0.012, 0.03]) }); if (d < 0) things.put('steam', { at: add(MUG, [0.004, 0.1, 0]), rot: quat(Y, f.tick * 0.9) }); }
    else things.put('badge', { at: add(HOOK, [0, -0.028, 0.036]), rot: quat(Z, a.badge + 0.03) });
    things.put('year', { at: YEAR_AT, rot: quat(Z, -0.022) });
    if (!z) things.put('cup', { at: a.cup.at, rot: a.cup.rot }); if (a.pencil) things.put('pencil', { at: a.pencil.at, rot: a.pencil.rot, k: THICK * (a.pencil.k ?? 1), glow: a.pencil.glow }); if (a.stub) things.put('stub', { at: a.stub.at, rot: a.stub.rot, k: 1.2 });
    papers!.show(f, work, home || z ? 99 : w, f.done < 0 ? -1 : d);
    if (wonder && f.beat === KID) { const c = a.actors[1], b = bones(CHILD, c.pose); wonder.show(f, d, [add(c.pos, b.handL.pos), add(c.pos, b.handR.pos)], l.bulb); }
    const end = add(a.cup.at, qrot(a.cup.rot, [0, 0, 0.045 * (a.cup.k ?? 1)]));
    const fades = out ? smooth(2.2, 3.1, f.ended) : 0, away = out ? smooth(2.5, 3.2, f.ended) : 0; // it dawns: what the night showed over there goes with the night
    if (!z) wires.put(end, HERS, 0.003, f.first > 0 ? RED : '#5e1a12', LOOSE); // in the dark there is only one thing to pull
    else if (z.kept[2] && away < 1) { // it goes to her window now, round the back of the globe; in the end it steps back behind the cord
      const shakes = 0.012 * z.taut * Math.sin(f.t * 47) * (0.4 + 0.6 * Math.abs(Math.sin(f.t * 5.3))), loose = Math.max(z.slack, 0.12 * (1 - z.taut)); wires.dim = f.beat === KEEP ? 1 : f.beat > KEEP ? 1 - 0.15 * smooth(0, 1, f.since) : 0.85;
      wires.put(end, HERS, 0.0036 * (1 - away), RED, add(mul(LOOSE, loose), [0, shakes, 0]), 0.001 + 0.22 * z.taut * (1 - fades));
    }
    if (z && z.hers > 0 && away < 1) { things.dim = 1; things.put('hers', { at: HERS, k: 1 - away, glow: 0.001 + 0.62 * z.hers * (1 - fades) }); } // over there somebody is still up
    if (cast) { if (f.first > 0 || z) { const all: Actor[] = a.actors.map((x) => ({ ...x, pos: add(at, x.pos), tint: out ? [dark, dark, dark] : x.tint })); cast.show(f, edge > 0 ? [...all, ...all.map((x, i): Actor => ({ ...x, like: i, ...edged(edge, i ? [1.1, 1.4, 2.1] : [0.7, 1.25, 3.6]) }))] : all); } else cast.batch.count = 0; } // before the light nobody knows that somebody is there
  };
  const china = (f: Frame): void => {
    const l = lampAt(f, 2076), night = 1 - smooth(9.85, 10.85, f.since); // after the last press the window goes out (render/light.ts), and with it whatever still caught its light
    // the planet becomes a globe: the foot, the table and everything on it slide in under it from below, without a sound
    const t = f.beat === 8 ? clamp(f.since / 1.5, 0, 1) : 1, low = -0.62 * (1 - t) ** 4, slid = (p: Vec3): Vec3 => [p[0], p[1] + low, p[2]];
    still.set([{ pos: add(at, [0, low * k, 0]), size: [k, k, k], seed: 0.3 }]);
    // the one thing in this room that asks for a hand: in the dark the cord takes all the light there is, more when it stirs; nobody ever pulls it again
    lamp(f, l, f.beat === 8 ? smooth(0.1, 2.3, f.since) : 1, (0.62 + 4 * Math.min(Math.hypot(...f.cord.swing), 0.12)) * (f.beat === 8 ? smooth(1.6, 3.2, f.since) : 1) * smooth(0, 0.3, night)); things.put('foot', { at: slid([0, 0.74, 0]) });
    things.put('chair', { at: slid([-0.42, 0, SEAT[2] - 0.06]), rot: quat(Y, 0.3), seed: 0.2 }); const small: Vec3 = f.width > f.height ? [0.93, 0, 0.12] : [0.45, 0, 0.7]; things.put('chair', { at: slid(small), rot: quat(Y, f.width > f.height ? -1.15 : Math.PI + 0.7), k: 0.7, seed: 0.6 }); // somebody sat here once, and somebody small
    things.put('plate', { at: slid(YEAR_AT) });
    const stands = slid(add(MUG, [-0.095, 0, 0.09])); things.put('strut', { at: stands, rot: quat(Y, -0.2) }); things.put('tile', { at: stands, rot: qmul(quat(Y, -0.2), quat(X, -0.46)) });
    rim?.set([ // what the window behind us leaves on the sheet of porcelain and the mug (without it they are black), and a thin line of light along their edges: one leans on the other
      { pos: add(at, mul([0.45, 0.98, 0.9], k)), size: [0.28 * k, 0.236 * k, 0.86 * k], tint: [0.66, 0.74, 0.84], glow: 0.001 + 0.12 * smooth(1.8, 3.4, f.since) * night },
      { pos: add(at, mul([0.68, 1.22, -0.02], k)), size: [0.47 * k, 0.476 * k, 0.44 * k], tint: [0.74, 0.84, 0.96], glow: 0.001 + 0.85 * smooth(1.8, 3.4, f.since) * night },
      { pos: add(at, mul([-0.42, 0.9, -0.2], k)), size: [0.34 * k, 0.15 * k, 0.6 * k], tint: [0.62, 0.72, 0.86], glow: 0.001 + 0.3 * smooth(1.8, 3.4, f.since) * night }, { pos: add(at, mul(add(small, [0, 0.36, 0.4]), k)), size: [0.4 * k, 0.33 * k, 0.5 * k], tint: [0.62, 0.72, 0.86], glow: 0.001 + 0.24 * smooth(1.8, 3.4, f.since) * night },
    ]);
  };
  return {
    batches,
    update(f) {
      if (alone(f)) { things.clear(); things.put('bead', { at: LINE }); things.show(); rim?.set([{ pos: add(at, mul(add(LINE, [0.05, 0.035, -0.045]), k)), size: [0.12 * k, 0.06 * k, 0.12 * k], tint: [0.8, 0.88, 1], glow: 0.001 + 0.22 * smooth(4.4, 5.6, f.since) }, { pos: at, glow: 0 }]); }
      if (!when(f)) return;
      things.clear(); marks?.clear(); wires.clear();
      if (now) paper(f); else china(f);
      things.show(); marks?.show(); wires.show();
    },
  };
}

/** Threads and cables: from a to b, hanging through by sag. One tube of length 1, bent on the way to the screen. */
const TUBE = `void act(inout vec3 p, inout vec3 n, inout One i) {
  float t = a_pos.y; vec3 b = i.size, m = b * 0.5 + i.own.xyz, c = 2.0 * t * (1.0 - t) * m + t * t * b, d = normalize(2.0 * (1.0 - t) * m + 2.0 * t * (b - m) + 1e-6);
  float thin = min(1.0, length(i.pos + c - uEye) / 3.0); // a thread stays a thread, even where it passes the lens
  vec3 x = normalize(cross(d, abs(d.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0))), y = cross(d, x), r = x * a_pos.x + y * a_pos.z; p = c + r * i.own.w * thin; n = r; i.size = vec3(1.0);
}`;
class Wires {
  readonly batch: Batch; private list: Inst[] = [];
  constructor(stage: Stage, name: string, private readonly at: Vec3, private readonly scale: number, options: Partial<Batch>) {
    const p = new Paper().ink('#ffffff'), points: Vec3[] = Array.from({ length: 25 }, (_, i) => [0, i / 24, 0]);
    this.batch = stage.batch(name, p.wire(points, 1, 7).mesh(stage.gl), [], { room: 10, act: TUBE, rise: 'none', crooked: 0, boil: 0, ...options });
  }
  /** how much of its red is left */ dim = 1;
  clear(): void { this.list = []; this.dim = 1; }
  put(a: Vec3, b: Vec3, r: number, tone: string, sag: Vec3 = [0, 0, 0], glow?: number): void {
    const k = this.scale, c = [1, 3, 5].map((i) => parseInt(tone.slice(i, i + 2), 16) / 255) as Vec3;
    const d = sub(b, a).map((x) => (Math.abs(x) < 1e-3 ? 1e-3 : x)) as Vec3; // never exactly upright: the paint shop measures the tube with it
    this.list.push({ pos: add(this.at, mul(a, k)), size: mul(d, k), own: [sag[0] * k, sag[1] * k, sag[2] * k, r * k], tint: mul(c, this.dim), seed: 0.5, glow });
  }
  show(): void { this.batch.count = this.list.length; if (this.list.length) this.batch.set(this.list); }
}
