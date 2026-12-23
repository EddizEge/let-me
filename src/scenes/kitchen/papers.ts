/**
 * The stack of work, and what becomes of it: a year later it is a tower between the parent and the child. When the lamp is allowed to do
 * the paperwork, its sheets rise one after another, fold once down the middle and leave as a flock of birds, in two arms, past both sides of the lens.
 */
import { camera } from '../../camera';
import { HOME, type Batch, type Cam, type Frame, type Inst, type Stage } from '../../contracts';
import { Paper } from '../../kit/paper';
import { add, clamp, cross, lerp, mad, mix3, norm, qmul, quat, rng, smooth, sub, mul, type Quat, type Vec3 } from '../../math';
import { at as beat, BEATS } from '../../story';
import { STACK, TOWER } from './places';
import { halfway, upright } from './turn';

export const COUNT = 44, THICK = 0.013;
const W = 0.31, H = 0.2, TONES = ['#f1e6d0', '#eadfc8', '#f3ead8', '#e6d9bf', '#efe3cd', '#f1e6d0', '#cda873', '#ece1cb', '#f4ecdb', '#aab4b8', '#eee3ce'];
/** Wings: x along the span, folded in the middle. i_own: x = how far the wings are up at the root, y = how much further at the tips, z = how the trailing edge lags, w = 0 a sheet .. 1 a bird (its wings swept back), + 2: a page with writing. */
const WING = `
void act(inout vec3 p, inout vec3 n, inout One i) {
  bool page = i.own.w > 1.5; float bird = i.own.w - (page ? 2.0 : 0.0); if (a_part > 2.5 && !page) { p = vec3(0.0); return; }
  float k = i.size.x; p /= k; // metres of the room
  float s = abs(p.x), f = i.own.x, c = i.own.y / ${(W / 2).toFixed(4)}, w = f + c * s, lag = i.own.z * (0.5 - p.y / ${H.toFixed(3)}) * s;
  p.y = p.y * (1.0 - bird * 0.34 * s / ${(W / 2).toFixed(4)}) - bird * 0.40 * s;
  vec2 q = abs(c) < 0.05 ? vec2(cos(f), sin(f)) * s : vec2(sin(w) - sin(f), cos(f) - cos(w)) / c;
  vec3 o = vec3(sign(p.x) * q.x, p.y, q.y + lag), u = vec3(sign(p.x) * -sin(w), 0.0, cos(w));
  p = (o + u * p.z) * k; n = normalize(u * n.z + vec3(sign(p.x) * cos(w), 0.0, sin(w)) * n.x * sign(p.x) + vec3(0.0, n.y, 0.0));
}`;
function sheet(): Paper {
  const p = new Paper(), x = W / 2, y = H / 2, t = 0.0015, dx = 12, dy = 3;
  p.piece(1).ink('#ffffff').face([-x, -y, t], [x, -y, t], [x, y, t], [-x, y, t], 0, [dx, dy]).face([x, -y, -t], [-x, -y, -t], [-x, y, -t], [x, y, -t], 0, [dx, dy]);
  p.face([-x, -y, -t], [x, -y, -t], [x, -y, t], [-x, -y, t], 1, [dx, 1]).face([x, y, -t], [-x, y, -t], [-x, y, t], [x, y, t], 1, [dx, 1]).face([x, -y, -t], [x, y, -t], [x, y, t], [x, -y, t], 1, [dy, 1]).face([-x, y, -t], [-x, -y, -t], [-x, -y, t], [-x, y, t], 1, [dy, 1]);
  p.piece(3).ink('#a39c8f'); // writing: rows of grey, too far away to read
  for (const [k, z] of [[1, t + 0.0011], [-1, -t - 0.0011]]) for (let r = 0; r < 6; r++) { const v = y - 0.034 - r * 0.0265, a = -x + 0.03, b = r === 5 ? -0.02 : x - 0.03 - (r % 3) * 0.014, h = 0.0075; k > 0 ? p.face([a, v, z], [b, v, z], [b, v + h, z], [a, v + h, z], 0, [8, 1]) : p.face([b, v, z], [a, v, z], [a, v + h, z], [b, v + h, z], 0, [8, 1]); }
  return p;
}

interface Leaf { slot: Vec3; lies: Quat; droop: number; tone: Vec3; start: number; time: number; /** which way it goes: on wide screens, on upright ones */ right: [boolean, boolean]; seed: number; r: number[]; plain: boolean }
const hex = (c: string): Vec3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3;
/** How far the stack leans at height h (0..1): it gives way in the middle and hangs over the parent at the top. */
const bow = (h: number): number => -0.028 * Math.sin(Math.PI * h) + 0.07 * h * h;
/** Where the uppermost one ends up when the light comes on: before the parent, upright, between the stack and the child's board. More work. */
const DESK: Vec3 = [-0.32, 0.7445, -0.085], DESKED = Math.PI / 2 + 0.07;
const lying = (turn: number, tilt: number): Quat => qmul(quat([0, 0, 1], -tilt), qmul(quat([0, 1, 0], turn), quat([1, 0, 0], -Math.PI / 2)));
/**
 * 0 = the lowest. Work was laid on it by the armful, and in a hurry. The upper ones go first: a few hesitate, then it is a stream.
 * On a wide screen the way to the right leads past the child in the air: who goes there is through before it flies.
 */
const LEAVES: Leaf[] = (() => {
  const r = rng(77); let left = 0, turn = 0, x = 0, z = 0;
  return Array.from({ length: COUNT }, (_, i): Leaf => {
    if (left-- <= 0) { left = 2 + Math.floor(r() * 5); turn = (r() - 0.5) * 0.5; x = (r() - 0.5) * 0.04; z = (r() - 0.5) * 0.035; }
    const h = (i + 0.5) / COUNT, u = 1 - i / (COUNT - 1), odd = i > 2 && r() < 0.24, out = odd ? 0.03 + r() * 0.04 : 0, way = r() < 0.6 ? 1 : -0.45, lean = (bow(h + 0.02) - bow(h - 0.02)) / (0.04 * COUNT * THICK);
    return {
      slot: [STACK[0] + bow(h) + x + out * way, STACK[1] + (i + 0.5) * THICK, STACK[2] + z + (odd && h > 0.72 ? out * 0.7 : 0)], lies: lying(0.12 + turn + (r() - 0.5) * 0.1 + (odd ? (r() - 0.5) * 0.5 : 0), lean * 0.42), droop: odd ? 0.32 : 0.02 * r(),
      tone: hex(TONES[Math.floor(r() * TONES.length)]), start: 0.45 + 2.2 * u ** 0.8, time: 2.05 + r() * 0.35, right: [i > COUNT - 14 && i % 4 > 0, i > COUNT - 11 && i % 3 > 0 && r() < 2], seed: r(), r: [r(), r(), r(), r(), r(), r()], plain: r() < 0.3,
    };
  });
})();
/** The picture 'work' arrives at. The flock is composed in it: birds keep clear of the words and of the two who are happy. */
let goal: { aspect: number; cam: Cam } | null = null;
function arrived(aspect: number): Cam { if (goal?.aspect !== aspect) goal = { aspect, cam: camera(BEATS, { story: beat('work'), since: 99, beat: beat('work'), pointer: [0, 0] }, aspect) }; return goal.cam; }
type Way = Vec3[];
/** A way across the screen, from beside the lamp to the edge: x, y in 0..1 from the top left, z = distance from the lens (1 = the table). [wide screens, upright ones] */
const RIGHT: [Way, Way] = [
  [[0.69, 0.33, 0.98], [0.725, 0.2, 0.92], [0.79, 0.12, 0.83], [0.89, 0.115, 0.7], [1.0, 0.1, 0.48], [1.35, 0.02, 0.2]],
  [[0.68, 0.4, 0.98], [0.74, 0.29, 0.92], [0.8, 0.2, 0.84], [0.84, 0.145, 0.72], [1.04, 0.12, 0.5], [1.7, 0.02, 0.2]],
], LEFT: [Way, Way] = [
  [[0.525, 0.36, 0.98], [0.47, 0.24, 0.92], [0.36, 0.16, 0.83], [0.2, 0.185, 0.7], [0.03, 0.15, 0.47], [-0.35, 0.04, 0.2]],
  [[0.31, 0.4, 0.98], [0.25, 0.29, 0.92], [0.24, 0.19, 0.83], [0.12, 0.135, 0.7], [-0.08, 0.14, 0.47], [-0.7, 0.02, 0.2]],
];
/** Back from the screen into the room. scatter: every bird has its own lane beside the others. */
function lane(way: [Way, Way], aspect: number, scatter: Vec3 = [0, 0, 0]): Vec3[] {
  const c = arrived(aspect), upright = clamp((1.15 - aspect) / 0.65, 0, 1), side = cross(c.fwd, c.up);
  return way[0].map((a, i) => {
    const q = mix3(a, way[1][i], upright), k = Math.min(1, i / 1.5), z = Math.max((q[2] + scatter[2] * k) * c.dist, 0.4), h = Math.tan((c.fov * Math.PI) / 360) * z;
    return sub(mad(mad(mad(c.eye, c.fwd, z), side, ((q[0] + scatter[0] * k) * 2 - 1 - c.shift[0]) * h * aspect), c.up, (1 - (q[1] + scatter[1] * k) * 2 - c.shift[1]) * h), HOME);
  });
}
/** Smooth way past a row of points; it begins in the first and ends in the last. */
function past(p: Vec3[], k: number): Vec3 {
  const q = [p[0], p[0], ...p, p[p.length - 1], p[p.length - 1]], n = q.length - 3, x = clamp(k, 0, 0.99999) * n, i = Math.floor(x), t = x - i, u = 1 - t, w = [u * u * u, 3 * t * t * t - 6 * t * t + 4, -3 * t * t * t + 3 * t * t + 3 * t + 1, t * t * t];
  return [0, 1, 2].map((a) => (w[0] * q[i][a] + w[1] * q[i + 1][a] + w[2] * q[i + 2][a] + w[3] * q[i + 3][a]) / 6) as Vec3;
}

interface Flap { at: Vec3; rot: Quat; own: [number, number, number, number]; thick: number }
/** A year later it has grown, and stands in the middle of the table. */
const TALL = 1.34, tower = (p: Vec3): Vec3 => [TOWER[0] + (p[0] - STACK[0]) * 1.2, STACK[1] + (p[1] - STACK[1]) * TALL, TOWER[2] + (p[2] - STACK[2])];
/** The one the parent is writing on: it goes, too. */
const PAGE: Leaf = { ...LEAVES[COUNT - 2], slot: [-0.36, 0.7445, -0.15], lies: lying(Math.PI / 2 + 0.05, 0), start: 0.32, right: [false, false], plain: false, droop: 0 };
/** One leaf in flight: it closes like a book that has been read, opens again as wings, and follows the others. */
function fly(l: Leaf, s: number, aspect: number): Flap | null {
  const wide = aspect > 0.7, right = l.right[wide ? 0 : 1], x = (s - l.start) / (wide && right ? 1.8 : l.time); if (x >= 1) return null;
  const [a, b, c, d, e, g] = l.r, up = 0.1 + 0.1 * c, slot = l === PAGE ? l.slot : tower(l.slot), out = lane(right ? RIGHT : LEFT, aspect, [(a - 0.5) * 0.17, (d - 0.5) * 0.15, (g - 0.5) * 0.2]), way = l === PAGE ? [slot, add(slot, [-0.12, 0.05, 0.22]), add(slot, [-0.34, 0.24, 0.3]), ...out.slice(2)] : [slot, add(slot, [(right ? 0.16 : -0.16) + (b - 0.5) * 0.2, up, 0.08 + (e - 0.4) * 0.3]), ...out]; // the one under the pencil goes first, and round the writer
  const at = (q: number): Vec3 => past(way, q), k = x * (0.74 + 0.26 * x), here = at(k), speed = norm(sub(at(Math.min(k + 0.015, 1)), at(Math.max(k - 0.015, 0)))), bank = sub(norm(sub(at(Math.min(k + 0.07, 1)), at(Math.min(k + 0.04, 1)))), speed), see = norm(sub(sub(arrived(aspect).eye, HOME), here));
  const free = smooth(0.04, 0.2, x), w = (s - l.start) * (1.9 + 0.9 * c) * Math.PI * 2 + a * 6, beats = 1 - smooth(0.35, 0.8, Math.sin(s * 1.7 + g * 9) * 0.5 + 0.5) * 0.6, close = Math.sin(Math.PI * clamp(x / 0.17, 0, 1));
  const ahead = norm(add(mul(speed, 0.8), add(mul(see, 0.5), [0, 0.12 + 0.2 * Math.sin(w + 1), 0]))), back = norm(add([0, 1, 0], add(mul(bank, 2.2), mul(see, lerp(-0.15, 0.6, e))))); // half turned to us, so that both wings are seen
  return { at: here, rot: halfway(l.lies, upright(ahead, back), free), own: [lerp(0, 0.42 + 0.62 * Math.sin(w) * beats, free) + close * 0.8, lerp(-l.droop, -0.5 * Math.cos(w) * beats - 0.1, free) - close * 0.3, 0.45 * Math.cos(w + 0.6) * free, free + (l.plain ? 0 : 2)], thick: l === PAGE ? 1 : lerp((THICK * TALL) / 0.003, 1, smooth(0, 0.1, x)) };
}

/** The click of the lamp stirs the air: the uppermost sheet of the stack goes up, slides down from side to side and lies before the parent. s = seconds since the light. */
function settle(l: Leaf, s: number): Flap {
  const k = clamp((s - 0.06) / 1.5, 0, 1), [x, y, z] = l.slot, sway = Math.sin(k * Math.PI * 2.9 - 0.5) * (1 - k) * smooth(0, 0.14, k), loose = smooth(0, 0.12, k) * (1 - smooth(0.82, 1, k));
  const at = past([[x, y, z], [x + 0.02, y + 0.15, z + 0.08], [x + 0.15, y + 0.22, z + 0.22], [-0.2, 1.36, 0.16], [-0.25, 1.17, 0.18], [-0.4, 1.02, 0.17], [-0.34, 0.88, 0.08], [-0.32, 0.79, -0.05], DESK], k ** 0.8), room = k < 0.4 ? 1 : clamp((at[1] - DESK[1]) / 0.2, 0, 1); // it flattens out on the last of the air under it
  return { at, rot: qmul(quat([0, 0, 1], clamp(sway * 0.75, -room, room)), qmul(quat([1, 0, 0], Math.min(loose * (0.62 + 0.25 * sway), room)), halfway(l.lies, lying(DESKED, 0), smooth(0.05, 0.72, k)))), own: [loose * 0.1, loose * (0.32 - 0.5 * sway) - 0.02, loose * 0.2 * sway, 2], thick: lerp(THICK / 0.003, 1, smooth(0, 0.1, k)) };
}

export class Papers {
  readonly batch: Batch;
  constructor(stage: Stage, name: string, private readonly at: Vec3, private readonly scale: number, options: Partial<Batch>) { this.batch = stage.batch(name, sheet().mesh(stage.gl), [], { room: COUNT + 3, act: WING, rise: 'none', crooked: 0.0012 * scale, boil: 0, ...options }); }
  private inst(at: Vec3, rot: Quat, own: Flap['own'], thick: number, tint: Vec3, seed: number): Inst { const k = this.scale; return { pos: add(this.at, mul(at, k)), rot, size: [k, k, k * thick], own, tint, seed }; }
  /**
   * high: the tower of 'work' (otherwise the stack at the left end of the table). s = seconds of wind (< 0 = nobody touches it, > 60 = all gone);
   * lit = seconds since the light came on (-1 = it is still dark, and all lie on the stack).
   */
  show(f: Frame, high: boolean, s: number, lit = -1): void {
    const list: Inst[] = [], step = Math.round(f.tick * 12), aspect = f.width / f.height, all = high ? [...LEAVES, PAGE] : LEAVES, top = all.filter((l) => l.start > s).length - 1;
    if (s < 60) all.forEach((l, i) => {
      const flight = s > l.start ? fly(l, s, aspect) : !high && lit >= 0 && i === COUNT - 1 ? settle(l, lit) : null;
      if (flight) { list.push(this.inst(flight.at, flight.rot, flight.own, flight.thick, l.tone, l.seed)); return; }
      if (s > l.start) return;
      const own = l === PAGE, stir = s > 0.05 && !own ? clamp(1 - (top - i) / 3, 0, 1) * (0.5 + 0.5 * Math.sin(step * 2.4 + i)) : 0, jig = (n: number): number => { const q = Math.sin((step + i * 7.7 + n) * 12.9898) * 43758.5453; return (q - Math.floor(q) - 0.5) * f.hand; }, at = high && !own ? tower(l.slot) : l.slot;
      list.push(this.inst([at[0] + jig(1) * 0.0006, at[1], at[2]], qmul(quat([0, 1, 0], jig(2) * 0.004), l.lies), [stir * 0.22, stir * 0.5 - l.droop, stir * 0.3, own ? 2 : 0], own ? 1 : (THICK / 0.003) * 0.94 * (high ? TALL : 1), l.tone, l.seed));
    });
    this.batch.count = list.length; if (list.length) this.batch.set(list);
  }
}
