/** Your mother: her room in 2031, her window and yours in 2048, and the red thread between you. */
import { APEX, HOME, HOUSE, Stuff, type Frame, type Inst, type Scene, type Stage } from '../../contracts';
import { Paper } from '../../kit/paper';
import { add, clamp, euler, lerp, mad, mix3, mul, norm, qmul, qrot, quat, rng, smooth, sub, type Quat, type Vec3 } from '../../math';
import { project } from '../../camera';
import { at } from '../../story';
import { across, evening } from './across';
import { lamps } from '../../render/lamps';
import { Things } from '../kitchen/things';
import { evening as night, houses, into, line, says, spill, stub, trio, type Trio } from './call';
import { fronts, FRONTS } from './fronts';
import { crown, INDOORS, indoors, spark, windows, within } from './indoors';
import { createTalkers } from './talking';
import { can, drop, plant, PLANTS, plants, SPOUT, water, watering } from './garden';
import { childAt, createGrown, nearer, stature, topOf } from './grown';
import { aged, BENT, mother, rubber, SHADOW, stand, type Bones, type Pose } from './her';
import { curtain, here, room, WIN } from './room';
import { ARRIVES, bead, built, drawnIn, herLamp, type HerLamp } from './lamp';
import { basis, curve } from './sheet';
import { createTable, hands, stageOf } from './table';
import { depth, slide, threads } from './thread';
import { CALL, CAN_DOWN, CLEAN, FOUND, GROWS, LAID, MARKS, OFFER, STROKES, THROUGH, TURNED } from './times';

/** 0 = a wide screen, 1 = an upright phone: the same measure the camera uses. */
export const tall = (f: Frame): number => clamp((1.15 - f.width / f.height) / 0.65, 0, 1);
/** The clock of what is moved by hand: s stands still until the next picture is due. */
const held = (f: Frame, s: number): number => s - (f.t - f.tick);
const CUP_HIGH = 0.094, X: Vec3 = [1, 0, 0], UP: Vec3 = [0, 1, 0];

/** The things on her sill: one mesh, an instance is one of them (i_own.x). Every cut counts as a piece, and a plant has many. */
const EACH = 64, THING = `void act(inout vec3 p, inout vec3 n, inout One i) { if (floor(a_part / ${EACH.toFixed(1)} + 0.001) != i.own.x) p = vec3(0.0); }`;
const enum Thing { Cup, Eraser, Crumb, Can, Drop, Cable, Plant }
const RUBBER = { long: 0.205, pink: 0.122, high: 0.088, deep: 0.052, tied: 0.172 };
/** What is there by the dozen has a mesh of its own, small as it is; the plants would make it heavy. */
const light = (i: Inst): boolean => { const k = i.own![0]; return k === Thing.Eraser || k === Thing.Crumb || k === Thing.Drop || k === Thing.Cable; };
function things(p: Paper): void {
  p.piece(EACH * Thing.Cup).ink('#eadfc8', Stuff.Paper).turn([[0, 0.003], [0.0265, 0.003], [0.0275, 0], [0.0375, 0.09], [0.0395, 0.0915], [0.0395, CUP_HIGH], [0.0365, CUP_HIGH], [0.027, 0.008], [0, 0.008]], 26);
  p.ink('#b98a5a', Stuff.Paper).turn([[0.0322, 0.038], [0.0355, 0.066]], 26);
  p.piece(EACH * Thing.Can); can(p); for (let k = 0; k < PLANTS; k++) { p.piece(EACH * (Thing.Plant + k)); plant(p, k); }
}
function crumb(p: Paper): void {
  // one of those from school, pink for pencil and blue for ink, as large as they are next to a paper doll: the worn pink end at the origin, the cord of the lamp tied round the blue one
  const { long, pink, high: h, deep } = RUBBER, slant = 0.016;
  p.piece(EACH * Thing.Eraser).ink('#ec8f8b', Stuff.Card).cut(curve([[0, -h * 0.2], [0.012, -h * 0.42], [0.034, -h / 2, 1], [pink - slant, -h / 2, 1], [pink + slant, h / 2, 1], [0.03, h / 2, 1], [0.01, h * 0.4], [0, h * 0.18]], 4, true), deep); p.ink('#f3e9da', Stuff.Card).cut([[pink - slant, -h / 2], [pink + 0.012 - slant, -h / 2], [pink + 0.012 + slant, h / 2], [pink + slant, h / 2]], deep * 0.985);
  p.ink('#4f7fae', Stuff.Card).cut([[pink + 0.012 - slant, -h / 2], [long - slant, -h / 2], [long + slant, h / 2], [pink + 0.012 + slant, h / 2]], deep); p.ink('#c8321f', Stuff.Card).box(0.007, h + 0.007, deep + 0.007, '', [RUBBER.tied, -h / 2 - 0.0035, 0]);
  p.piece(EACH * Thing.Cable).ink('#2b2a29', Stuff.Card).box(0.0096, 1, 0.0096, '', [0, 0, 0]);
  p.piece(EACH * Thing.Crumb).ink('#d8d3ca', Stuff.Paper).wire([[-0.5, 0, 0], [-0.2, 0.1, 0.03], [0.2, 0.08, -0.02], [0.5, -0.06, 0]], 0.17, 5);
  p.piece(EACH * Thing.Drop); drop(p);
}

/** Something round whose axis is y. */
const upright = (y: Vec3): Quat => { const z = norm([-y[0] * y[2], -y[1] * y[2], 1 - y[2] * y[2]]), x: Vec3 = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]]; return basis(x, y, z); };

/** Everything about her at one moment of 2031 and after. */
interface Moment { pose: Pose; bones: Bones; things: Inst[]; cup: Vec3; lamp: HerLamp; /** the end of the cord of the lamp */ end: Vec3 }
/** Every Continue has the same small reward: the light swells once, warmly. */
const thanks = (f: Frame): number => (f.done >= 0 && f.done < 0.35 ? Math.sin(Math.PI * (f.done / 0.35) ** 0.6) : 0);
/** How the light that speaks swells behind her: it goes with every syllable. */
export const behind = (f: Frame): number => { const l = lately(f); return l.on * smooth(THROUGH.from - 0.25, THROUGH.to - 0.5, l.since) * (0.72 + 0.5 * f.talk + 0.8 * thanks(f) + 0.5 * smooth(CLEAN - 0.5, CLEAN + 0.3, l.done)); };
/** The hour as the lights know it: they stay on while the camera leaves, and go out slowly. */
const lately = (f: Frame): { since: number; done: number; on: number } => (f.beat === at('mother') ? { since: f.since, done: f.done, on: 1 } : { since: 1e3, done: 1e3, on: f.beat === at('three') && f.done < 0 ? 1 - smooth(0, 0.9, f.since) : 0 });
/** The lamp of this room hangs here until it hangs over her table (table.ts). */
const lampHere = (f: Frame): boolean => f.beat === at('mother') || (f.beat === at('three') && f.since < ARRIVES);
/** We have left: she stands behind her table, between the two of you. */
export const hosts = (f: Frame): boolean => f.beat > at('three') || (f.beat === at('three') && f.since >= LAID.from);
function moment(f: Frame): Moment {
  const wide = 1 - tall(f), live = f.beat === at('mother'), s = f.beat < at('mother') ? 0 : live ? held(f, f.since) : 1e3, d = live ? (f.done < 0 ? -1 : held(f, f.done)) : 1e3, T = f.tick;
  // she waters her plants and hums, puts the can down, stands there; is well, stands a little straighter; turns round, and the child is there
  const can = watering(s, wide), hum = 1 - smooth(CAN_DOWN + 0.2, CAN_DOWN + 1.2, s), tune = Math.sin(T * 5.1), well = smooth(CLEAN + 0.05, CLEAN + 0.5, d), turned = d > TURNED - 0.12, turning = d < TURNED - 0.32 || d > TURNED + 0.06 ? 0 : d < TURNED - 0.2 ? 0.75 : d < TURNED - 0.12 ? 1.45 : d < TURNED - 0.03 ? -1.1 : -0.45;
  const x0 = lerp(-0.335, -0.47, wide), xm = childAt(wide) - lerp(0.39, 0.42, wide), walk = smooth(TURNED - 0.3, TURNED + 0.2, d), top = topOf(d, wide), reach = turned ? smooth(GROWS[2] - 0.05, GROWS[2] + 0.2, d) : 0;
  const pose: Pose = {
    at: here(lerp(x0, xm + 0.03 * reach, walk) + 0.022 * tune * hum, 0.014 * Math.abs(tune) * hum + 0.045 * reach, lerp(0.5, 0.52 + nearer(wide), walk)), turn: turning + 0.03 + (f.beat === at('three') ? 1.25 * smooth(LAID.from - 0.17, LAID.from, f.since) : 0), front: turned ? 1 : undefined,
    lean: turned ? -0.02 - 0.05 * reach - 0.012 * Math.sin(T * 0.9) : BENT + 0.075 * well - 0.045 * can.tip * hum + 0.028 * tune * hum + 0.008 * Math.sin(T * 0.9), nod: turned ? -0.1 + 0.16 * reach + 0.02 * Math.sin(T * 1.3) : -0.02 - 0.115 * tune * hum + 0.05 * well,
    left: { at: [0, 0, 0], elbow: [-1, -0.35, 0.25] }, right: { at: [0, 0, 0], elbow: [0.75, -0.62, 0.1] }, since: d, light: 0, eyes: turning ? undefined : here(0, 1.45, 3.2), cloth: d < 0 ? 1 - smooth(THROUGH.from, THROUGH.to, s) : 0.75 * smooth(TURNED - 0.2, TURNED + 0.3, d), shade: 1 - 0.23 * smooth(TURNED - 0.05, MARKS[0] - 0.1, d),
  };
  const lamp = herLamp(f, wide);
  if (hosts(f)) { // she stands behind her table, between the two of you
    const [l, r] = hands(f), part = stageOf(f), last = part === 2 ? 1 : 0, comes = f.beat === at('three') ? f.since - LAID.from : 1; // she turns away at her window and is there; then the table, and the two of you, and her hands find your shoulders
    Object.assign(pose, { at: here(0.03, 0, 0.84), turn: comes < 0.08 ? 1.2 : comes < 0.16 ? 0.6 : 0, pitch: 0.06, lean: 0.05 * last - 0.03 * Math.sin(T * (part === 1 ? 5.9 : 0.9)), nod: 0.16 * last + 0.05 * Math.sin(T * 1.1), cloth: 0.95, light: 0.12, glow: 0.03, shade: 1 });
    const own = stand(pose), reach = smooth(0.16, 0.42, comes), rest = (side: number): Vec3 => add(own.place([0.05 + side * 0.17, 0.95, 0]), [0, 0, 0.05]); pose.left = { at: mix3(rest(-1), l, reach), elbow: [-0.8, -0.4, 0.3] }; pose.right = { at: mix3(rest(1), r, reach), elbow: [0.8, -0.4, 0.3] };
    return { pose, bones: stand(pose), lamp, end: bead(lamp, 0, T, 0.15), cup: here(lerp(-0.02, 0.02, wide), WIN.y0 + 0.034, 0.1), things: plants(1e3, T, wide, Thing.Plant, [1, 1, 1]) };
  }
  let b = stand(pose);
  const grip = smooth(CAN_DOWN + 0.05, CAN_DOWN + 0.4, s), away = d < 0 ? 0 : smooth(0, 0.5, d - CLEAN), sill = here(x0 + lerp(0.3, 0.34, wide), WIN.y0 + 0.03, 0.27), home = (side: number): Vec3 => add(b.place([0.05 + side * 0.17, 0.93, 0]), [0, 0, 0.05]);
  if (turned) { const lay = smooth(TURNED + 0.05, TURNED + 0.3, d); pose.left = { at: home(-1), elbow: [-0.8, -0.45, 0.3] }; pose.right = { at: mix3(home(1), add(top, [-0.02, 0.012, 0.03]), lay), elbow: stature(d).age < 2 ? [0.1, 0.6, 0.8] : [0.3, -0.7, 0.6] }; }
  else { pose.left.at = home(-1); pose.right.at = mix3(mix3(add(can.at, [0, 0.022, 0.02]), sill, grip), home(1), away); }
  const pour = smooth(STROKES.from[1], CLEAN + 0.25, d) * (1 + 0.8 * Math.exp(-(((d - CLEAN - 0.35) / 0.35) ** 2))); pose.light = lerp(0.85, 0.3, smooth(TURNED, GROWS[0] + 0.9, d)) * pour; pose.glow = (0.02 + 0.075 * behind(f) + 0.05 * well) * (1 - 0.6 * smooth(GROWS[0], MARKS[0], d)); b = stand(pose);
  // the eraser: the lamp lets it down on its cord, rubs, and draws it up again
  const r = rubber(d), out = 1 - (1 - clamp((s - OFFER) / 0.6, 0, 1)) ** 3, back = d < 0 ? 0 : smooth(CLEAN + 0.05, CLEAN + 0.42, d), rubs = d < 0 ? 0 : smooth(-0.02, STROKES.from[0], d), from = add(lamp.eye, [0, -0.05, 0]);
  const hover = add(b.place([SHADOW[0] + 0.19, SHADOW[1] + 0.13, 0.045]), [0.008 * Math.sin(T * 1.7), 0.01 * Math.sin(T * 2.3), 0]), touch = add(b.place([r.at[0], r.at[1], 0.014]), [0, 0, 0.026 + (r.press ? 0 : 0.014)]), tip = mix3(mix3(mix3(from, hover, out), touch, rubs), from, back);
  const whole = Math.min(smooth(0, 0.3, s - OFFER), 1 - smooth(CLEAN + 0.24, CLEAN + 0.42, d)), away2 = sub(lamp.eye, tip), lies = Math.atan2(away2[1], away2[0]), turn = lerp(lies + 0.05 * Math.sin(T * 2.1), 0.82 + r.way * 0.13, rubs * (1 - back)), rot = qmul(quat([0, 0, 1], turn), qmul(quat(UP, -0.22), quat(X, 0.32)));
  const rub: Inst = { pos: tip, rot, size: [whole, whole, whole], own: [Thing.Eraser, 0, 0, 0], seed: 0.5, glow: 0.34 };
  // the cup stands on the sill, on its side of the street
  const cup = here(lerp(-0.02, 0.02, wide), WIN.y0 + 0.034, 0.1), tilt = -0.95 * can.tip, spout = add(can.at, [SPOUT[0] * Math.cos(tilt) - (SPOUT[1] - 0.09) * Math.sin(tilt), SPOUT[0] * Math.sin(tilt) + (SPOUT[1] - 0.09) * Math.cos(tilt), 0]);
  return { pose, bones: b, cup, lamp, end: whole > 0.02 ? add(tip, qrot(rot, [RUBBER.tied * whole, 0, 0])) : drawnIn(s) && d < CLEAN ? lamp.eye : bead(lamp, d < 0 ? s : 0, T, d < 0 ? 0.42 : 0.15), things: [...(whole > 0.02 ? [rub] : []), { pos: cup, rot: upright(norm([-0.62, 0.6, 0.5])), own: [Thing.Cup, 0, 0, 0], seed: 0.05, glow: 0.1 }, { pos: can.at, rot: quat([0, 0, 1], tilt), own: [Thing.Can, 0, 0, 0], seed: 0.6 }, ...plants(s, T, wide, Thing.Plant, can.done), ...(live && d < 0 ? water(s, wide, Thing.Drop, spout, can.tip) : [])] };
}

/** Crumbs of rubber: they jump off under the strokes, fall, and some of them stay on the table. */
const CRUMBS = Array.from({ length: 46 }, (_, i) => { const r = rng(i * 7 + 3); r(); return { k: i % 5, u: r(), x: r() - 0.5, y: r() - 0.5, land: i % 9 < 5, tx: (r() - 0.35) * 0.62, tz: 0.2 + r() * 0.05, long: 0.62 + r() * 0.3, size: 0.0075 + r() * 0.008, turn: r() * 6.28, seed: r() }; });
function crumbs(f: Frame, b: Bones): Inst[] {
  if (f.beat !== at('mother') ? f.beat < at('mother') : f.done < 0) return [];
  const d = f.beat === at('mother') ? held(f, f.done) : 1e3, out: Inst[] = [];
  for (const c of CRUMBS) {
    const t = d - STROKES.from[c.k] - c.u * STROKES.long; if (t < 0) continue;
    const a = b.place([SHADOW[0] + c.x * 0.09, SHADOW[1] - 0.02 + c.y * 0.09, 0.012]), g = 3.4, end = c.land ? here(a[0] + c.tx, WIN.y0 + 0.002, c.tz) : here(a[0] + c.tx * 0.3, 0.032, 0.8 + c.x * 0.1), long = c.land ? c.long : 0.95, u = Math.min(t / long, 1), up = (end[1] - a[1] + 0.5 * g * long * long) / long;
    const p: Vec3 = [lerp(a[0], end[0], u), a[1] + up * t - 0.5 * g * t * t, lerp(a[2], end[2], u)];
    out.push({ pos: u < 1 ? p : end, rot: euler(u < 1 ? t * 9 : 0, c.turn, u < 1 ? c.turn + t * 11 : 0), size: [c.size, c.size, c.size], own: [Thing.Crumb, 0, 0, 0], seed: c.seed });
  }
  return out;
}

/** 2048: her elbows on the sill, her head against the cup, she talks, nods, laughs with her shoulders. Whoever answers, she does not notice. */
function old(f: Frame, now: Trio): { list: Inst[]; cup: Inst; end: Vec3 } {
  const K = 1.5, h = now.hers, k = h.k * K, s = night(f), loud = says.hers(s), laughs = (a: number, b: number): number => smooth(a, a + 0.25, s) * (1 - smooth(b - 0.5, b, s)), laugh = Math.max(laughs(1.3, 2.4), laughs(7.1, 8.8), laughs(10.7, 11.5)), shake = laugh * Math.abs(Math.sin(s * 13.5)), nods = [0.3, 2.5, 4.9, 9.3, 11.6, 14.6];
  /** you sound happy: her hand goes to her heart */ const glad = smooth(6.9, 7.5, s) * (1 - smooth(10.0, 10.8, s)), nod = Math.max(...nods.map((n) => (s > n && s < n + 1.25 ? Math.sin(((s - n) / 1.25) * Math.PI * 2) ** 2 : 0))), sway = Math.max(glad, 1 - smooth(CALL.talk, CALL.talk + 0.6, s));
  const own = (p: Vec3): Vec3 => into(h, [0.17 + p[0] * K, -0.635 + p[1] * K, -0.24 + p[2] * K]), hand: Vec3 = [0, 0, 0];
  const pose: Pose = {
    at: own([0, 0.034 * shake + 0.012 * glad, 0]), k, rot: qmul(h.rot, quat(X, 0.12)), front: -1, lean: 0.09 + 0.006 * Math.sin(s * 0.8) + sway * 0.055 * Math.sin(s * 4.6), nod: 0.16 + 0.08 * nod + 0.05 * loud + 0.1 * glad + sway * 0.08 * Math.sin(s * 4.6 + 0.6), dip: 0.048 * nod + 0.013 * loud, since: -1, light: 0, glow: 0.17,
    left: { at: hand, elbow: hand, rest: into(h, [-0.235, 0.965, 0.13]) }, right: { at: into(h, mix3([0.1, 0.962 + 0.006 * loud, 0.15], [0.2, 1.135 + 0.012 * shake, 0.1], glad)), elbow: hand, rest: into(h, [0.485, 0.965, 0.12]) },
  };
  const ear = stand(pose).ear, to = norm(sub(into(now.yours, [0.45, 1.7, 0.2]), ear)), up = norm(sub(APEX, ear)), way = norm(mix3(to, add(mul(up, 0.75), mul(to, 0.5)), smooth(CALL.snap + 0.35, CALL.tight, s))), end = mad(ear, way, (CUP_HIGH + 0.004) * k);
  pose.left.at = add(mad(end, way, -0.045 * k), qrot(h.rot, [0.004 * k, -0.034 * k, 0.012 * k]));
  return { list: stand(pose).list, cup: { pos: end, rot: upright(mul(way, -1)), size: [k, k, k], own: [Thing.Cup, 0, 0, 0], seed: 0.05, glow: 0.24 }, end };
}
/** Words on their way through a thread, in seconds of the evening: when, from her or it to you or back. */
const WORDS: Record<'hers' | 'kids', [number, 1 | -1][]> = { hers: [[0.15, 1], [0.6, 1], [1.25, -1], [1.7, -1], [3.85, 1], [4.4, 1], [4.95, 1], [5.5, 1]], kids: [[1.35, -1], [1.85, -1], [2.2, 1], [2.65, 1], [10.55, 1], [11.05, 1], [11.55, 1], [12.0, 1]] };

export function createMother(stage: Stage): Scene {
  const P = (): Paper => new Paper(), gl = stage.gl, inside = (f: Frame): boolean => f.cam.eye[2] > 15 && f.story < at('call'), close = (f: Frame): boolean => inside(f) && f.story < at('three') + 0.4;
  const still = P(); room(still); const walls = stage.batch('her room', still.mesh(gl), [{ pos: here(0, 0, 0), seed: 0.21 }], { rise: 'none', crooked: 0.004, boil: 0.25, when: inside });
  const cloth = P().ink('#f1e6cf', Stuff.Tracing); curtain(cloth, 1, 1.72, 6, 4);
  const curtains = stage.batch('her curtains', cloth.mesh(gl), [{ pos: here(-1.12, 0.495, 0.215), size: [0.31, 1, 1], seed: 0.2, tint: [0.96, 0.93, 0.88] }, { pos: here(0.9, 0.495, 0.215), size: [-0.36, 1, 1], seed: 0.7, tint: [0.96, 0.93, 0.88] }], {
    rise: 'none', crooked: 0.003, boil: 0.5, cast: false, when: close, act: 'void act(inout vec3 p, inout vec3 n, inout One i) { float low = 1.0 - p.y / 1.72; low *= low; p.x += sin(uTick * 0.8 + i.seed * 9.0) * 0.012 * low; p.z += (0.5 + 0.5 * sin(uTick * 1.1 + i.seed * 5.0 + p.x * 4.0)) * 0.05 * low; }',
  });
  const calling = (f: Frame): boolean => f.beat === at('call') /* in 'planet' the three of city/hearth.ts stand on the same spots */, there = (f: Frame): boolean => inside(f) || calling(f);
  const props = P(), bits = P(); things(props); crumb(bits); const small = stage.batch('her things', props.mesh(gl), [], { room: 6, act: THING, rise: 'none', crooked: 0.0012, boil: 1.4, when: there }), tiny = stage.batch('crumbs', bits.mesh(gl), [], { room: 62, act: THING, rise: 'none', crooked: 0.0012, boil: 1.4, when: lampHere }), her = mother(stage, { when: inside }), her48 = aged(stage, { when: calling });
  const pairOf = P(); fronts(pairOf); const two48 = stage.batch('three fronts', pairOf.mesh(gl), [], { room: 3, act: FRONTS, rise: 'none', crooked: 0.0022, boil: 0, cast: false, when: calling }), glow48 = lamps(stage, 'light from three windows', [], { room: 6, when: calling }), folk = P(); indoors(folk); const in48 = stage.batch('behind the windows', folk.mesh(gl), [], { room: 20, act: INDOORS, rise: 'none', crooked: 0.0014, boil: 0.8, cast: false, when: calling });
  const opposite = P(); across(opposite); const street = stage.batch('across', opposite.mesh(gl), [{ pos: HOME, seed: 0.63 }], { rise: 'none', crooked: 0.012, boil: 0.12, cast: false, when: (f) => f.cam.eye[2] > 5.4 && f.story < at('three') + 0.9 });
  const far = P(); evening(far); const sky = stage.batch('evening', far.mesh(gl), [{ pos: HOME, seed: 0.4, glow: 0.1 }], { rise: 'none', crooked: 0, boil: 0, cast: false, when: (f) => f.cam.eye[2] > 5.4 && f.cam.eye[2] < HOUSE.open });
  const talkers = createTalkers(stage, calling), red = threads(stage, 'thread', 130, { when: (f) => (f.cam.eye[2] > 5.2 && lampHere(f)) || f.beat === at('call') || (f.beat === at('planet') && f.since < 1.15) });
  const evenings = createTable(stage), grown = createGrown(stage, (f) => f.cam.eye[2] > 15 && f.story < at('shout')), glow = lamps(stage, 'the light behind her', [], { room: 5, when: lampHere }), shade = new Things(stage, 'her lamp shade', [0, 0, 0], 1, { when: lampHere });
  return {
    batches: [sky, street, walls, curtains, small, tiny, shade.batch, ...grown.batches, ...her.batches, glow, two48, in48, talkers.batch, her48, red.batch, glow48, ...evenings.batches],
    update(f) {
      evenings.update(f);
      if (f.beat === at('call') || f.beat === at('planet')) {
        const now = trio(f), mum = old(f, now), g = windows(f), s = night(f), away = f.beat === at('call') ? 0 : f.since, left = 1 - smooth(0.2, 0.9, away), they = talkers.show(f, now, g); two48.set(houses(now, g)); two48.count = 3; her48.set(mum.list); her48.count = mum.list.length;
        const out = spill(now, g); glow48.set(out); glow48.count = out.length; small.set([mum.cup, ...[they.mine, they.mine2, they.kids].map((c, i): Inst => ({ pos: c.end, rot: upright(mul(c.way, -1)), size: [c.k, c.k, c.k], own: [Thing.Cup, 0, 0, 0], tint: i < 2 ? mix3([1, 1, 1], [0.62, 0.8, 1.05], g.cold) : undefined, seed: 0.05, glow: 0.24 }))]); small.count = 4;
        // in front of every board of the houses: each point goes along its own ray until it is as near as the nearest of them
        const front = Math.min(depth(they.mine.end, f.cam), depth(they.kids.end, f.cam), depth(mum.end, f.cam)) * 0.86, before = (l: Vec3[], both: boolean): Vec3[] => slide(l, f.cam, (z, u) => lerp(z, Math.min(z, front), smooth(0, 0.05, u) * (both ? smooth(1, 0.95, u) : 1)));
        const hers = before(line(f, now, 'hers', mum.end, they.mine.end), s < CALL.snap), kids = before(line(f, now, 'kids', they.kids.end, they.mine2.end), s < CALL.snap2), lines = [hers, kids]; if (s >= CALL.snap) lines.push(stub(f, now, they.mine.end, they.mine.way, s - CALL.snap, 1)); if (s >= CALL.snap2) lines.push(stub(f, now, they.mine2.end, they.mine2.way, s - CALL.snap2, 2.6));
        const beads: Inst[] = []; for (const [l, w, cut] of [[hers, WORDS.hers, CALL.snap], [kids, WORDS.kids, CALL.snap2]] as const) if (s < cut) for (const [t0, way] of w) { const u = (s - t0) / 0.62; if (u <= 0 || u >= 1) continue; const x = (way > 0 ? u : 1 - u) * (l.length - 1), i = Math.min(Math.floor(x), l.length - 2), p = mix3(l[i], l[i + 1], x - i); beads.push(spark(now, mad(p, f.cam.fwd, -0.02 * depth(p, f.cam)), 0.05 * now.hers.k * Math.sin(Math.PI * u) ** 0.4 * (depth(p, f.cam) / depth(mum.end, f.cam)))); }
        const who = [...within(f, now), crown(they.crown), ...beads]; in48.set(who); in48.count = who.length;
        const flies = (c: number): number => smooth(c, c + 0.1, s) * (1 - smooth(c + 1.0, c + 1.5, s)); red.show(lines, f, 0.85 * left, (1.35 + 0.8 * Math.max(flies(CALL.snap), flies(CALL.snap2))) * left * lerp(1, 0.7, now.far),
          // on an upright phone the words stand in the sky, right above the houses: there the threads are lost in the night; when the camera leaves they grow up out of the picture
          now.tall > 0 && now.far < 1 ? (p) => now.tall * smooth(0.25, 0.185, project(f.cam, p, f.width / f.height)[1] + 5 * now.far) : undefined); return;
      }
      if (f.cam.eye[2] < 5.2 || f.story > at('call')) return;
      const m = moment(f), wide = 1 - tall(f), d = f.beat > at('mother') ? 1e3 : f.done < 0 ? -1 : held(f, f.done); her.show(m.bones.list); if (f.story < at('shout')) grown.show(f, d, wide, !hosts(f));
      const L = m.lamp, drop = sub(L.neck, L.hook), cable: Inst = { pos: L.neck, rot: upright(norm(mul(drop, -1))), size: [1, Math.hypot(...drop), 1], own: [Thing.Cable, 0, 0, 0], seed: 0.3 };
      if (lampHere(f)) { shade.clear(); shade.put('shade', { at: built(L), rot: L.rot }); shade.put('bulb', { at: built(L), rot: L.rot, glow: L.on * 1.1 }); if (m.end === L.eye || !m.things.some((i) => i.own![0] === Thing.Eraser)) shade.put('bead', { at: m.end }); shade.show(); }
      const list = [...m.things, ...(lampHere(f) ? [cable] : []), ...crumbs(f, m.bones)], few = list.filter((i) => !light(i)), many = list.filter(light); small.set(few); small.count = few.length; tiny.count = many.length; if (many.length) tiny.set(many);
      // the light that speaks: what comes out of its shade; what goes through her; and later it is in the whole room, and shines on both of them
      const on = behind(f), l = lately(f), way = 1 - (1 - clamp((l.since - THROUGH.from + 0.25) / 1.1, 0, 1)) ** 3, gone = f.beat === at('three') ? smooth(0, ARRIVES, f.since) : 0, q = L.rot.map((v, i) => lerp(v, i > 2 ? 1 : 0, gone)), ql = Math.hypot(...q), straight = q.map((v) => v / ql) as unknown as Quat, shines: Inst[] = [
        { pos: L.bulb, rot: straight, size: mix3([1.5, 1.7, 1.5], [1.32, 2.42, 2.75], gone), tint: mix3([1, 0.8, 0.54], [1, 0.79, 0.54], gone), glow: lerp(0.15 * L.on, 0.7, gone), seed: 0.4, own: [1, 1.38 * gone, 0.76, 0.385] }];
      if (on > 0.002) shines.push({ pos: here(lerp(0.3, lerp(-0.3, -0.38, wide), way), lerp(1.6, 1.3, way), -0.62), size: [0.97, 1.25, 1.55], tint: [1, 0.82, 0.55], glow: 0.55 * on * (1 - 0.72 * smooth(TURNED, TURNED + 0.7, l.done)), seed: 0.5 });
      if (l.done > CLEAN) shines.push({ pos: here(lerp(-0.05, 0.25, wide), 2.0, 1.9), size: [1.5, 1.95, 1.95], tint: [1, 0.84, 0.62], glow: 0.25 * l.on * smooth(CLEAN + 0.2, TURNED + 0.4, l.done) * (0.85 + 0.3 * f.talk), seed: 0.6 });
      if (l.done > GROWS[0] - 0.12) { const y = stature(Math.min(l.done, 90)).top + 0.26, z = 1.06 + nearer(wide); shines.push({ pos: here(childAt(wide) + 0.06, y, z), size: [0.31, y - 0.1, 0.62], tint: [1, 0.9, 0.7], glow: 0.42 * l.on * smooth(GROWS[0], GROWS[0] + 0.4, l.done) * (0.85 + 0.3 * f.talk), seed: 0.7 }); } // the lamp has turned to the child: crown and face are the brightest place in the room (a box as narrow as the child)
      if (lampHere(f)) { glow.set(shines); glow.count = shines.length; }
      // (the thread from her cup to your window is not told yet: out there in the dusk it only looked like a piece of string that somebody had forgotten)
      if (lampHere(f)) red.show([[L.top, L.rim, L.eye, mix3(L.eye, m.end, 0.5), m.end]], f, 0.55, 1.05 + 0.4 * tall(f));
    },
  };
}

/** The narrator's light on her: from FOUND on it looks for the place, half a second long, and rests there until the place is clean. */
export function motherLight(f: Frame): { at: Vec3; size: number; on: number } | null {
  const s = f.since - FOUND; if (s < 0 || f.done > CLEAN + 0.8) return null;
  const b = moment(f).bones, goal = b.place([SHADOW[0], SHADOW[1], 0.004]), k = 1 - (1 - clamp(s / 0.6, 0, 1)) ** 3, from = b.place([0.36, 1.46, 0.004]), lost = 1 - k;
  return { at: add(mix3(from, goal, k), [Math.sin(s * 9) * 0.05 * lost, Math.sin(s * 2.3) * 0.0015, 0]), size: 0.075 + 0.05 * lost, on: smooth(0, 0.15, s) * (1 - smooth(CLEAN + 0.1, CLEAN + 0.8, f.done)) };
}
