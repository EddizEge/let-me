/** Which light falls on which moment of the story: one look per beat, and what moves in between. A pure function of the frame. */
import { big, COSTS, GLOBE, CENTRE, HOME, R, S, type Frame } from '../contracts';
import { add, clamp, dot, lerp, mad, mix3, mul, norm, smooth, sub, type Vec3 } from '../math';
import { DUSK as FADES, LAMP, lampOver, OUT, planetSun } from '../scenes/city/dawn';
import { coolAt } from '../scenes/cool';
import { houseSun, SWEEP } from '../scenes/house/sun';
import { heeds, lampAt } from '../scenes/kitchen/lamp';
import { SLOTS } from '../scenes/kitchen/places';
import { MIDST, shining } from '../scenes/kitchen/wonder';
import { CLEAN, THROUGH } from '../scenes/mother/times';
import { at, BEATS } from '../story';

/** '#ffc47a' as light, times k. */
export const hex = (c: string, k = 1): Vec3 => [1, 3, 5].map((i) => k * (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2) as Vec3;

export interface Light {
  /** The studio's big soft lamp (sun, moon, window): direction to it, colour x strength, how soft (tangent of half its size); how much of it thin sheets let through; where its shadow map lies and how wide. */
  key: Vec3; keyCol: Vec3; soft: number; through: number; fit: { at: Vec3; r: number };
  /** From above, from below, from the camera; how much of what the things throw at each other counts. A lamp behind the things, for their edges. What porcelain mirrors of the big lamp. */
  up: Vec3; down: Vec3; fill: Vec3; bounce: number; rim: Vec3; rimCol: Vec3; edge: number; box: Vec3;
  /** Behind everything. sky 0: a painted card, back in the middle, back2 in the corners; sky 1: back at the horizon, back1 above it (at rise, radians), back2 on top. sun: glow round the big lamp. haze: how much of it lies over what stands further off than what we look at.
   *  pane: half the width and height of what the glaze mirrors of the big lamp (tangents), 1 = with the cross of a window. */
  back: Vec3; back1: Vec3; back2: Vec3; sky: number; rise: number; sun: number; haze: number; pane: Vec3;
  /** The kitchen lamp: 2026 first, 2076 in the end. axis = where it points, size = how big the glowing thing is, dust = how much of its cone hangs in the air. */
  bulb: Vec3; axis: Vec3; bulbCol: Vec3; bulbR: number; bulbOn: number; bulbSize: number; dust: number;
  /** Its cone: cosine of half its angle where the light is still whole, and where it ends. The lamp narrows it on whomever it means. */
  cone: [number, number];
  /** The light that speaks, about 1: up with every syllable, softly down again. */
  voice: number;
  /** The window as a patch of light on the back wall: the key light only gets in there. on 0..1. */
  gobo: { on: number; at: Vec3; half: [number, number]; soft: number };
  /** Specks of dust in the light of that window. 0..1 */
  motes: number;
  /** The narrator's patch of light: where it rests, how wide, colour x strength; from 0: thrown there from beside the camera, 1: it shines out of the thing itself. */
  cool: { at: Vec3; size: number; col: Vec3; from: number };
  lamp76: Vec3; lamp76R: number; lamp76On: number;
  /** The hook with the badge: outside the cone, but it comes back with the lamp of 2076. */
  isle: { at: Vec3; r: number };
  /** The planet alone in the dark: beyond this distance from its middle nothing is lit. 0 = no such limit. */
  globe: number;
  /** ... or almost nothing: this much of it. */
  outside: number;
  /** The big light as one lamp straight over the planet (2060): the middle of its mouth; cap: the round place it lights, radians from the pole, whole and gone; in the air: how much of it one sees, how wide it leaves the mouth,
   *  how much wider per metre, how far down. on: 0 = light from everywhere on that side. */
  spot: { at: Vec3; cap: [number, number]; air: number; wide: number; opens: number; far: number; on: number };
  /** The bead on the cord of the lamp: it throws no shadow. */
  bead: { at: Vec3; r: number; own: number };
  /** The red thread never quite goes dark. */
  thread: number;
  expose: number; contrast: number; colour: number; bloom: number; halo: number; corners: number;
  /** The words stand on it, and they are cream: how much darker the picture gets towards its top (a phone), towards its left side (a wide screen). */
  words: [number, number];
}

const n3 = (x: number, y: number, z: number): Vec3 => norm([x, y, z]);
const KITCHEN = { // one lamp; dusk in the window behind us; the rest is what the table throws back
  key: n3(0.20, 0.17, 1), keyCol: hex('#5a6e90', 2.3), soft: 0.02, up: [0.130, 0.104, 0.084] as Vec3, down: [0.200, 0.144, 0.100] as Vec3, fill: [0.052, 0.046, 0.046] as Vec3, bounce: 1.35, rim: n3(-0.5, 0.4, -0.6), rimCol: hex('#3a4660', 0.35), edge: 0, box: hex('#4B5C78', 0.5),
  back: hex('#14100D'), back1: hex('#14100D'), back2: hex('#0c0a09'), sky: 0, rise: 0.2, sun: 0, haze: 0, pane: [0.52, 0.38, 0] as Vec3, gobo: 1, dust: 0.026, thread: 0.10, expose: 1.16, contrast: 1.26, colour: 1.10, bloom: 0.050, halo: 0.10, corners: 1,
};
type Look = typeof KITCHEN;
const DARK: Look = { // 2076, nobody has pulled the cord: the window on the wall, thin rims, nothing else
  ...KITCHEN, keyCol: hex('#8FA3B8', 0.52), up: hex('#1b222c', 0.50), down: hex('#12171f', 0.50), fill: hex('#141a22', 0.40), rim: n3(-0.62, 0.42, -0.55), rimCol: hex('#8FA3B8', 1.8), edge: 0.60, box: hex('#a9bdd2', 9),
  back: hex('#07090C'), back2: hex('#050608'), pane: [0.17, 0.14, 1], dust: 0.020, thread: 1.40, expose: 0.92, contrast: 1.24, colour: 1.05, halo: 0, corners: 0.8,
};
const DAY: Look = { // three o'clock, low sun from the left: the only bright day of the piece
  ...KITCHEN, key: n3(-0.86, 0.50, 0.62), keyCol: hex('#FBE3B4', 3.5), soft: 0.055, up: hex('#a9b6c8', 0.85), down: hex('#b0957a', 0.50), fill: hex('#a49c98', 0.30), rim: n3(0.7, 0.3, -0.6), rimCol: hex('#b9c4dc', 0.4), box: hex('#F7D9A0', 2),
  back: hex('#ffdcae', 1.05), back1: hex('#9fb6c8', 0.60), back2: hex('#5f88b0', 0.56), sky: 1, rise: 0.13, sun: 0.02, haze: 0.26, gobo: 0, dust: 0, expose: 1.02, contrast: 1.20, bloom: 0.05, halo: 0.03, corners: 0.6,
}, DUSK: Look = { // and the evening it ends in: whoever is still at home shines like a lantern
  ...DAY, key: n3(-0.90, 0.16, 0.40), keyCol: hex('#e79a6a', 0.50), up: hex('#6f7898', 0.34), down: hex('#6a5a58', 0.22), fill: hex('#6c6880', 0.12), back: hex('#fcb878', 0.62), back1: hex('#94748c', 0.46), back2: hex('#3c4268', 0.50), rise: 0.17, haze: 0.22, expose: 1, contrast: 1.26, bloom: 0.07, halo: 0.07, corners: 0.8,
};
const NIGHT: Look = { // the same house at half past two in the morning: navy, a high moon from the right, and fifty warm rooms
  ...DAY, key: n3(0.52, 0.60, 0.62), keyCol: hex('#93a9e2', 0.34), soft: 0.09, up: hex('#5468a0', 0.19), down: hex('#2c3452', 0.15), fill: hex('#3f4c7c', 0.10), rimCol: hex('#8fa3da', 0.5), edge: 0.3, box: hex('#8fa3d8', 0.8),
  back: hex('#33457c', 0.36), back1: hex('#1b2550', 0.36), back2: hex('#0a1128', 0.45), sun: 0, haze: 0.14, expose: 1.36, contrast: 1.24, bloom: 0.09, halo: 0.09, corners: 0.9,
}, STOP: Look = { // 2038, somebody holds the world: no lamp burns. The moon is all there is, low and cold, and every shadow long
  ...KITCHEN, key: n3(-0.62, 0.27, -0.66), keyCol: hex('#a9c0f0', 2.5), soft: 0.03, up: hex('#3c4e7c', 0.36), down: hex('#161d30', 0.24), fill: hex('#3d5080', 0.44), rim: n3(-0.35, 0.40, -0.85), rimCol: hex('#a9c0f0', 1.9), edge: 1, box: hex('#a9c0f0', 0.8),
  back: hex('#3a4f86', 0.52), back1: hex('#1a2547', 0.7), back2: hex('#0a1020', 0.9), sky: 1, haze: 0.10, gobo: 0, dust: 0, thread: 0.5, expose: 1.18, contrast: 1.26, colour: 0.92, bloom: 0.06, halo: 0.05, corners: 1,
};
const HOPE: Look = { // 2026 once more, and nothing of it has happened: the pool of light of the first evening, warmer, and in the window the first sign of a morning
  ...KITCHEN, keyCol: hex('#7f95bd', 3.1), up: [0.165, 0.128, 0.096], down: [0.262, 0.186, 0.122], fill: [0.092, 0.074, 0.060], bounce: 1.6, rimCol: hex('#d9a066', 0.5), dust: 0.026, expose: 1.26, contrast: 1.27, colour: 1.15, bloom: 0.058, corners: 1,
};
const LOOKS: Record<string, Look> = {
  lamp: KITCHEN, work: KITCHEN,
  kid: { ...KITCHEN, back: hex('#1d2030'), back2: hex('#141622') },
  mother: { // evening sun behind her, through her
    ...KITCHEN, key: n3(-0.42, 0.30, -1), keyCol: hex('#F7D9A0', 4.4), soft: 0.05, up: hex('#5a4a3c', 0.50), down: hex('#4a3626', 0.45), fill: hex('#4a4a58', 0.50), rim: n3(0.6, 0.35, -0.7), rimCol: hex('#F7D9A0', 1.6), edge: 0.7, box: hex('#F7D9A0', 1.5),
    back: hex('#f6cf98', 0.85), back1: hex('#d9a08a', 0.7), back2: hex('#6c6484', 0.6), sky: 1, sun: 0.05, haze: 0.012, gobo: 0, dust: 0, expose: 1.20, bloom: 0.085, halo: 0.09, corners: 0.9 },
  three: DAY,
  shout: { // night in the square
    ...KITCHEN, key: n3(-0.62, 0.60, 0.22), keyCol: hex('#93a8d8', 1.10), soft: 0.09, up: hex('#3d4c70', 0.50), down: hex('#222b40', 0.45), fill: hex('#2a3654', 0.32), rim: n3(0.4, 0.3, -0.8), rimCol: hex('#8fa9da', 0.7), edge: 0.5, box: hex('#8fa3c8', 0.8),
    back: hex('#38466a', 0.70), back1: hex('#1f2740', 0.75), back2: hex('#0c101b', 0.8), sky: 1, haze: 0.13, gobo: 0, dust: 0, thread: 0.3, expose: 1.1, contrast: 1.22, bloom: 0.07, halo: 0.06, corners: 0.9 },
  call: { // dusk over a white city: the last sun comes from the left, low, and rakes the boards of both houses; the shade is lilac
    ...KITCHEN, key: n3(-0.90, 0.36, 0.20), keyCol: hex('#ffcbb0', 2.5), soft: 0.12, up: hex('#9fa8d2', 0.60), down: hex('#a39dbb', 0.34), fill: hex('#a3a8cc', 0.20), rim: n3(0.35, 0.22, -0.9), rimCol: hex('#ffb99c', 1.4), edge: 0.5, box: hex('#ffd0b8', 7), pane: [0.40, 0.30, 0],
    back: hex('#ffc894', 1.60), back1: hex('#d99a90', 0.92), back2: hex('#3e4572', 0.80), sky: 1, rise: 0.18, sun: 0.04, haze: 0.09, gobo: 0, dust: 0, thread: 0.45, expose: 1.0, contrast: 1.27, colour: 1.10, bloom: 0.07, halo: 0.03, corners: 0.8 },
  planet: { // alone in the dark, and warm
    ...KITCHEN, key: n3(-0.62, 0.55, 0.52), keyCol: hex('#fff0dc', 2.15), soft: 0.12, up: hex('#4a5878', 0.22), down: hex('#1a2234', 0.25), fill: hex('#2a3247', 0.10), rim: n3(0.72, 0.14, -0.62), rimCol: hex('#CFE0F5', 1.7), edge: 1, box: hex('#fff6ea', 26),
    back: hex('#0b1220', 0.7), back1: hex('#080c14', 0.7), back2: hex('#05070B', 0.8), pane: [0.26, 0.20, 0], gobo: 0, dust: 0, thread: 0.60, expose: 1.05, contrast: 1.25, bloom: 0.075, halo: 0, corners: 0.6 },
  room: DARK,
  keep: HOPE, end: HOPE,
};

/** What is heard in the light: f.talk only knows the letter that is being said. Quickly up, softly down, and about its own middle, so that nobody's kitchen becomes brighter because somebody talks. A single picture has no past. */
let heard = 0, middle = 0, when = -1;
function speaks(f: Frame): number {
  if (f.index !== when) { const t = f.dt, k = (tau: number): number => 1 - Math.exp(-t / tau); when = f.index; if (t <= 0 || t > 0.4) { heard = f.talk; middle = f.talk > 0 ? 0.45 : 0; } else { heard += (f.talk - heard) * k(f.talk > heard ? 0.035 : 0.15); middle += (heard - middle) * k(0.7); } }
  return 1 + 0.42 * (heard - middle);
}
const between = (a: Look, b: Look, k: number): Look => Object.fromEntries((Object.keys(a) as (keyof Look)[]).map((n) => { const x = a[n], y = b[n]; return [n, typeof x === 'number' ? lerp(x, y as number, k) : mix3(x, y as Vec3, k)]; })) as unknown as Look;

/** After the last pull, seconds (f.ended): the window pales, turns pink, turns gold; then it is day. */
const MORNING = { pales: 1.4, pink: 3.0, gold: 4.4, whole: 6.5 };
/** 2048, everybody talks to the lamp: the same city in the same evening, and nothing warm in it but the windows. */
const ALONE: Look = { ...LOOKS.call, keyCol: hex('#aebfe8', 1.05), up: hex('#7f8fc4', 0.40), down: hex('#5f6a94', 0.24), fill: hex('#7484b4', 0.13), rimCol: hex('#a9bce6', 1.2), box: hex('#b4c4ea', 4), back: hex('#6f7cae', 0.62), back1: hex('#3a4574', 0.62), back2: hex('#161d3c', 0.75), haze: 0.12, expose: 0.94, colour: 0.94, bloom: 0.08, corners: 1 };
/** How much of that evening's warmth is gone, at the two calls it answers and when all threads of the city are cut. */
const [HERS, KIDS, ALL] = BEATS[at('call')].alone ?? [6.2, 12.6, 21], gone = (t: number): number => 0.10 * smooth(HERS, HERS + 0.8, t) + 0.14 * smooth(KIDS, KIDS + 0.8, t) + 0.76 * smooth(ALL + 0.2, ALL + 1.8, t);
/** 2060, seconds: the lamp takes over from the evening; from the last words on its light draws in, ring by ring, upon your house, and is gone. */
const CONE = { from: 1.3, whole: 3.2, draws: FADES[0], gone: OUT }, OVER: Vec3 = [0, LAMP.rim, 0];
/** ... and what is left of its light in the end: a cold line. The room of 2076 begins there. */
const SPENT: Look = { ...LOOKS.planet, keyCol: [0, 0, 0], box: [0, 0, 0], up: hex('#4a5878', 0.022), down: hex('#1a2234', 0.03), fill: hex('#2a3247', 0.012) };

/** 2038: with everything that stops, the sky takes one step from the evening of the city to the night without it (seconds of holding, how much of the way). A pizza is only a pizza. */
const STEPS: [number, number][] = [[0, 0.10], [COSTS.pizza, 0.06], [COSTS.heat, 0.16], [COSTS.trains, 0.18], [COSTS.planes, 0.22], [COSTS.ward, 0.18], [COSTS.mother, 0.10]];

export function lights(f: Frame): Light {
  const s = clamp(f.story, 0, BEATS.length - 1), i = Math.floor(s), k = s - i, look1 = (n: number): Look => { const id = BEATS[Math.min(n, BEATS.length - 1)].id, l = LOOKS[id] ?? KITCHEN; return id === 'planet' ? { ...l, key: planetSun(f) } : f.beat > n && id === 'three' ? DUSK : f.beat > n && id === 'call' ? ALONE : l; }, a = look1(i), b = look1(i + 1), l = between(a, b, k);
  const jump = a.key[0] * b.key[0] + a.key[1] * b.key[1] + a.key[2] * b.key[2] < 0.35, dip = jump ? Math.abs(1 - 2 * k) ** 1.4 : 1; // a lamp that has to go to the other side of the room goes out on the way
  l.key = jump ? (k < 0.5 ? a.key : b.key) : norm(l.key); l.keyCol = mul(l.keyCol, dip); l.box = mul(l.box, dip);
  const name = BEATS[clamp(f.beat, 0, BEATS.length - 1)].id, again = s > at('room') + 0.5 /* 2026 once more: the same table under the same lamp */, end = s > at('planet') + 0.35 && !again, unit = end ? S : 1, D = f.cam.dist, t = f.since;
  let globe = 0, outside = 0, through = 1; const glad = f.done >= 0 && f.done < 0.45 ? Math.sin(Math.PI * (f.done / 0.45) ** 0.7) : 0; // somebody has let it help: once, for a moment, more light
  if (name === 'three') { // late at night; the button lets the day in; then three days cross the house: evening, night, morning
    const last = SWEEP.from + SWEEP.each * (SWEEP.times - 1), stays = smooth(last + 0.16, last + 0.40, f.done), { dir, day } = houseSun(f), low = 1 - Math.abs(day * 2 - 1), moon = f.done < 0 ? 1 : 1 - smooth(0.05, 0.4, f.done), sun = mix3(DAY.keyCol, hex('#f09a58', 2.6), low); // red while it is low, on the way out and in again
    const now: Look = between({ ...between(NIGHT, { ...DAY, back: mix3(DAY.back, hex('#ff9f5e', 0.8), low), back1: mix3(DAY.back1, hex('#b0788a', 0.6), low) }, day), key: moon > 0 ? NIGHT.key : dir, keyCol: moon > 0 ? mul(NIGHT.keyCol, moon) : mul(sun, day) }, DUSK, stays);
    if (stays > 0.5) now.key = DUSK.key;
    Object.assign(l, i >= at('three') ? now : { ...between(a, now, k), key: norm(mix3(a.key, now.key, clamp(k * 1.4, 0, 1))) });
  }
  if (name === 'shout') { // the finger on the card: every lamp goes out, from the middle to the edge (the scene does that), and the moon is left. The button has pressed itself: everything burns, whiter than before
    const more = smooth(0, 0.5, f.done), alone = f.stop * smooth(COSTS.kid, COSTS.kid + 1.2, f.held), dark = smooth(0.1, 0.95, f.stop) * STEPS.reduce((k, [when, x]) => k + x * smooth(when, when + 0.45, f.held), 0); if (dark > 0) { Object.assign(l, between(l, STOP, Math.min(dark, 1))); l.expose *= 1 - 0.16 * f.stop * smooth(0, COSTS.kid, f.held); } // no eye gets used to it
    if (alone > 0) { const k = 1 - 0.45 * alone; l.keyCol = mul(l.keyCol, k); l.up = mul(l.up, k); l.fill = mul(l.fill, k); l.rimCol = mul(l.rimCol, k); l.back = mul(l.back, k); l.back1 = mul(l.back1, k); } // the child calls: the one lantern beside it is all that is warm, and the brightest thing there is
    if (more > 0) { l.up = add(l.up, hex('#dfe6f4', 0.08 * more)); l.fill = add(l.fill, hex('#fff2e2', 0.02 * more)); l.keyCol = mix3(l.keyCol, hex('#eef2fc', 1.25), 0.6 * more); l.expose *= 1 + 0.10 * more; l.contrast += 0.06 * more; l.bloom *= 1 - 0.3 * more; }
  }
  const stays = name === 'three' ? 1 - smooth(0, 1.1, f.since) : 0; // what shone in her room goes on shining while the camera leaves it
  if (stays > 0) { through = 1 + 0.45 * stays; l.fill = add(l.fill, hex('#ffdcae', 0.15 * stays)); }
  if (name === 'mother') { // the light that speaks stands behind her: the room steps back, so that one can look into her. The shadow is gone: the evening comes through her, and the room is there again
    const looks = smooth(THROUGH.from - 0.2, THROUGH.to, t) * (1 - smooth(CLEAN - 0.2, CLEAN + 0.8, f.done)), dim = 1 - 0.38 * looks, well = smooth(CLEAN, CLEAN + 1, f.done);
    through = (1 + 0.45 * smooth(CLEAN - 0.9, CLEAN + 0.35, f.done) + 0.35 * glad) * (0.5 + 0.5 * speaks(f)); l.up = mul(l.up, dim); l.down = mul(l.down, dim); l.fill = add(mul(l.fill, dim), hex('#ffdcae', 0.15 * well)); l.back = mul(l.back, 1 - 0.2 * looks); l.back1 = mul(l.back1, 1 - 0.2 * looks);
  }
  if (name === 'call') { // the white of the signed sheet hides that it is another hour; it goes over into the first light on her house, warm and from everywhere, and then the sun stands where it stays
    const first = smooth(0.05, 0.45, t) * (1 - smooth(0.5, 2.8, t)); Object.assign(l, between(LOOKS.call, ALONE, gone(t)), { rim: l.rim }); l.keyCol = mul(mix3(l.keyCol, hex('#ffd8a8', 2.5), first), 1 + 0.7 * first); l.fill = add(l.fill, hex('#ffe2c6', 0.80 * first)); l.up = add(l.up, hex('#ffe6d4', 0.22 * first)); l.back = mul(l.back, 1 + 0.35 * first);
  }
  if (name === 'planet' && k > 0) { const q = 1 - (1 - k) ** 2.6; l.back = mix3(mix3(a.back, a.back1, q), b.back, q); l.back1 = mix3(mix3(a.back1, a.back2, q), b.back1, q); l.back2 = mix3(a.back2, b.back2, q); } // the evening becomes night before it becomes space
  const spot = { at: OVER, cap: [0.80, 1.06] as [number, number], air: 0, wide: LAMP.r * 0.97, opens: 0.20, far: 2900, on: 0 };
  if (name === 'planet') { // no sun: one lamp. What it does not mean is all but black
    globe = lerp(60, 1.1, smooth(0.6, 4.2, t) ** 0.25) * R; const on = smooth(CONE.from, CONE.whole, t), draws = smooth(CONE.draws, CONE.gone, t), out = 1 - smooth(CONE.gone - 0.1, CONE.gone + 0.35, t), burn = lerp(1, Math.max(lampOver(f), 0.55 * smooth(CONE.from, CONE.whole, t)) * 1.5 * out, on), dim = lerp(1, lerp(0.30, 0.10, draws), on);
    spot.on = on; spot.cap = [lerp(0.80, 0.03, draws), lerp(1.06, 0.10, draws)]; spot.wide = lerp(LAMP.r * 0.97, 130, draws); spot.opens = lerp(0.20, 0.01, draws); spot.air = 0.058 * smooth(2.8, 4.4, t); // (from inside, it would only be fog)
    l.key = norm(mix3(l.key, [0, 0.92, 0.39], on));
    l.keyCol = mix3(l.keyCol, hex('#ffdcae', 1.1), on); l.box = mul(l.box, 1 - 0.85 * on);
    l.keyCol = mul(l.keyCol, burn); l.box = mul(l.box, burn); l.up = mul(l.up, dim); l.down = mul(l.down, dim); l.fill = mul(l.fill, dim);
  }
  if (name === 'room' && t < 3.4) { // out of the dark come a stand, a table, a wall; then the planet's sun is gone and there is only the window
    const sun = 1 - smooth(0.55, 1.85, t), win = smooth(1.75, 3.2, t), P = SPENT; globe = 1.12 * R; outside = 0.17 * smooth(0.05, 0.9, t) + 0.83 * smooth(1.6, 3.2, t);
    Object.assign(l, between(P, DARK, smooth(0.2, 2.4, t))); l.key = win > 0 ? DARK.key : planetSun(f); l.keyCol = win > 0 ? mul(DARK.keyCol, win) : mul(P.keyCol, sun); l.box = win > 0 ? mul(DARK.box, win) : mul(P.box, sun); l.gobo = win > 0 ? 1 : 0;
  }
  if (name === 'room') { const last = 1 - smooth(9.85, 10.85, t); if (last < 1) { for (const n of ['keyCol', 'up', 'down', 'fill', 'rimCol', 'box', 'back', 'back1', 'back2'] as const) l[n] = mul(l[n], last); l.thread *= last; } } // it has pressed itself for the last time: the window goes, too
  const phone = smooth(1.05, 0.85, f.width / f.height), day = name === 'three' ? smooth(0.3, 1.2, f.done) * (1 - smooth(8.2, 9.2, f.done)) : 0, rooms = name === 'three' ? smooth(0, 1.6, f.since) * (1 - smooth(14, 15.6, f.done)) : 0 /* a phone: always rooms behind the words */, near = rooms * (f.done < 0 ? 1 - smooth(4.6, 6.4, f.since) : smooth(6.2, 7.6, f.done)) /* a wide screen: only in our own */, wall = name === 'mother' ? smooth(1.2, 2.4, t) : name === 'three' ? 1 - smooth(0, 1.4, f.since) : 0;
  const tower = name === 'call' ? smooth(0.8, 2, t) * (1 - smooth(16.4, 18, t)) : 0; // white boards behind a long line
  const words: [number, number] = [phone * Math.max(rooms * lerp(0.62, 0.80, day), 0.40 * wall, 0.45 * tower), (1 - phone) * Math.max(0.34 * wall, 0.46 * day, 0.52 * near, 0.62 * tower)];
  const lamp = lampAt(f, end ? 2076 : 2026), pull = f.cord.pull, warm = pull > 0.85 ? 0.10 : pull > 0.6 ? 0.05 : pull > 0.3 ? 0.02 : 0, lit = end ? lamp.on : 0, near4 = name === 'keep' && f.done < 0 ? heeds(f) : [0], means = Math.max(...near4), thing = near4.indexOf(means), wheel = name === 'kid' && f.done > 0 ? shining(f.done) : 0, cool = coolAt(f);
  if (f.beat === 0 && lamp.on < 1) { const d = 1 - lamp.on; l.up = mix3(l.up, [0.042, 0.054, 0.082], d); l.down = mix3(l.down, [0.020, 0.023, 0.032], d); l.fill = mix3(l.fill, [0.028, 0.036, 0.054], d); l.keyCol = mul(l.keyCol, 1 + 0.85 * d); l.thread = lerp(l.thread, 1.2, d); } // before anybody has pulled the cord
  const dawn = f.beat === 0 && f.done < 0 && f.ended >= 0 ? f.ended : -1, gobo = { at: [-0.74, 1.60, -1.6] as Vec3, half: [0.52, 0.66] as [number, number], soft: 0.055 }; let motes = 0;
  if (dawn >= 0) { // the last cord has been pulled, and it does not stay dark. What the window throws on the wall pales, turns pink, turns gold, and as the sun climbs it comes down over the two of them, over the globe and the table
    const pale = smooth(MORNING.pales, MORNING.pink, dawn), pink = smooth(MORNING.pink - 0.5, MORNING.gold, dawn), gold = smooth(MORNING.gold - 0.4, MORNING.whole, dawn), slides = smooth(MORNING.pales + 0.4, MORNING.whole + 1.5, dawn);
    l.key = norm(mix3([0.20, 0.17, 1], [-0.44, 0.27, 1], slides)); l.keyCol = mix3(mix3(mix3(hex('#4a62a0', 1.9), hex('#aebdd6', 2.6), pale), hex('#ffa9a6', 3.8), pink), hex('#ffcbb0', 5.6), gold); l.soft = lerp(0.02, 0.035, slides);
    l.up = mix3([0.036, 0.048, 0.080], [0.200, 0.244, 0.372], Math.max(0.5 * pale, gold)); l.down = mix3([0.018, 0.022, 0.034], [0.200, 0.166, 0.196], Math.max(0.35 * pale, gold)); l.fill = mix3([0.018, 0.026, 0.046], [0.108, 0.112, 0.160], Math.max(0.5 * pale, gold)); l.bounce = lerp(KITCHEN.bounce, 1.9, gold);
    l.rimCol = mix3(l.rimCol, hex('#ffc6b4', 0.7), pink); l.box = mix3(l.box, hex('#ffd9c4', 1.6), pink); l.thread = lerp(1.2, 0.12, pale); l.expose = lerp(KITCHEN.expose, 1.30, gold); l.contrast = lerp(1.26, 1.16, gold); l.colour = lerp(1.10, 1.06, gold); l.bloom = lerp(KITCHEN.bloom, 0.075, gold); l.corners = lerp(1, 0.75, gold);
    gobo.at = [lerp(-0.74, 0.86, slides), lerp(1.60, 0.66, slides), -1.6]; gobo.half = [lerp(0.52, 0.98, slides), lerp(0.66, 0.92, slides)]; gobo.soft = lerp(0.055, 0.075, slides); motes = smooth(MORNING.pink, MORNING.whole, dawn);
  }
  const given = name === 'end' ? smooth(0, 1.2, t) : 0; l.thread = lerp(l.thread, 1.7, given); // the last thing one is to look at: the cord comes down to the hand
  const birds = name === 'work' && f.done >= 0 ? 0.2 * smooth(0.4, 1.5, f.done) * (1 - smooth(4.4, 6, f.done)) : 0; // plainly happy, for a moment
  // it points: the narrower its cone, the more light there is in it and the less everywhere else
  const wide = Math.acos(clamp(lamp.cone[1], -1, 1)), points = (f.beat <= at('mother') || end || again) ? clamp((1.0 - wide) / 0.55, 0, 1) * Math.min(lamp.on, 1) : 0, voice = speaks(f), rest = 1 - 0.42 * points;
  l.up = mul(l.up, rest); l.down = mul(l.down, rest); l.fill = mul(l.fill, rest); l.keyCol = mul(l.keyCol, 1 - 0.35 * points); l.dust *= 1 + 0.9 * points;
  // it looks at us: whatever stands behind us throws its light back on the two at the table, and the air between us must not become fog
  const us = f.beat <= at('kid') || again ? smooth(0.45, 0.93, dot(lamp.down, norm(sub(f.cam.eye, add(HOME, lamp.bulb))))) * Math.min(lamp.on, 1) : 0;
  if (us > 0) { l.fill = add(l.fill, hex('#ffcf96', 0.13 * us)); l.dust *= 1 - 0.62 * us; l.halo += 0.05 * us; }
  const room = (p: Vec3): Vec3 => (end ? big(p) : add(HOME, p)), far = again ? 0 : smooth(at('mother') + 0.2, at('three') - 0.1, s);
  const look: Vec3 = mad(f.cam.eye, f.cam.fwd, D), whole = smooth(at('call') + 0.45, at('planet') - 0.1, s) * (end || again ? 0 : 1);
  return {
    ...l, words, rim: norm(l.rim), through, globe, outside, spot, bead: f.beat >= at('planet') && !again ? { at: big(mix3([0, GLOBE[1] + 0.26, 0], lampAt(f, 2076).bead, name === 'planet' ? 0 : name === 'room' ? smooth(0.1, 2.3, t) : 1)), r: 0.045 * S, own: name === 'room' ? (0.22 + 0.21 * smooth(0.9, 2.4, t)) * (1 - smooth(9.85, 10.85, t)) : 0.03 } : { at: add(HOME, lamp.bead), r: 0.045, own: 0.03 + (f.beat === 0 ? 0.32 * (1 - lamp.on) * (dawn >= 0 ? 1 - smooth(MORNING.pales, MORNING.pink, dawn) : 1) : 0.5 * given) }, fit: { at: mix3(look, CENTRE, whole), r: lerp(D * 1.12, R * 1.3, whole) },
    bulb: room(lamp.bulb), axis: lamp.down, bulbCol: mul([1, 0.73, 0.46], (end ? 7.6 : again ? 11 : 9.4) * (1 + birds) * (1 + 0.45 * points) * voice), cone: lamp.cone, voice, bulbR: 0.95 * unit, bulbSize: (end ? 0.11 : 0.07) * unit, bulbOn: Math.max(lamp.on, end || f.beat === 0 ? warm : 0) * (end ? 1 : 1 - far),
    cool: means > 0.01 ? { at: add(HOME, add(SLOTS[thing], [0, 0.03, 0.10])), size: 0.17, col: hex('#ffd08c', 1.5 * means), from: 1 } // what the lamp bends over
      : wheel > 0 ? { at: add(HOME, add(MIDST, [0, -0.06, 0.12])), size: 0.95, col: hex('#ffd58c', 1.15 * wheel * voice), from: 1 } // what turns in the air shines into their faces
      : cool && cool.on > 0 ? { at: cool.at, size: cool.size, col: hex(name === 'mother' ? '#ffe0ae' : '#fdf3e4', 1.9 * cool.on), from: name === 'shout' ? smooth(0.7, 3.2, f.done) : 0 } : { at: [0, 0, 0], size: 1, col: [0, 0, 0], from: 0 },
    gobo: { on: l.gobo, at: room(gobo.at), half: [gobo.half[0] * unit, gobo.half[1] * unit], soft: gobo.soft * unit }, motes,
    lamp76: big(end ? lamp.bulb : [0, 2, 0]), lamp76R: (lit > 0 ? 2.5 : pull > 0.3 ? 0.82 + 0.03 * Math.floor(pull * 4) : 1) * S, lamp76On: lit > 0 ? clamp(lit * 1.4, 0, 1) : end && pull > 0.3 ? 1 : 0,
    isle: { at: room([-0.74, 1.66, -1.575]), r: end ? 0.34 * S : 1e-3 },
  };
}
