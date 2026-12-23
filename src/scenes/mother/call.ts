/**
 * 2048: three houses right in front of the lens. In the middle, lower than the others, you; upper right, large, your mother at the window of 2031; upper left,
 * farther, your child. Two red threads between them, and at every end a paper cup. As long as somebody speaks the houses are placed by the camera, on any screen: they are as large as
 * the picture needs them. When the camera leaves they come down, in the one picture, to where they stand in the city: yours on the spot where one small house burns in 2060 (city/hearth.ts).
 * House metres: x to the right, y up from the floor of the room, z out of the window towards us; the wall is at z = 0.
 */
import { APEX, CENTRE, R as RADIUS, onPlanet, type Cam, type Frame, type Inst } from '../../contracts';
import { camera, glide } from '../../camera';
import { add, clamp, cross, dot, lerp, mad, mix3, mul, norm, qmul, qrot, quat, smooth, sub, type Quat, type Vec3 } from '../../math';
import { at, BEATS } from '../../story';
import { SASH } from './across';
import { MID, WIN } from './room';
import { basis } from './sheet';
import { sing, voice } from './thread';
import { CALL } from './times';
import { whip, type Whip } from './whip';

/** A house in the world: its floor under the window, how it is turned, how long one of its metres is, how many of them the ground is below that floor. */
export interface Place { at: Vec3; rot: Quat; k: number; ground: number }
export const into = (h: Place, p: Vec3): Vec3 => add(h.at, mul(qrot(h.rot, p), h.k));
export interface Trio { hers: Place; yours: Place; kids: Place; white: number; cam: Cam; /** 1 = an upright phone */ tall: number; /** 0 = in front of the lens, 1 = where they stand in the city */ far: number }

/** What is left of the camera's sway for things this close to the lens: it leans by metres here, and they would be out of the picture. */
const SWAY = 0.05;
/** One of them: the middle of its window and how wide that is (house metres); in the picture (x, y, share of its width, on a wide screen and on an upright one), how far from the lens, how it is turned; in the city: metres along the ground, the length of a house metre, its turn. */
interface Site { c: Vec3; w: number; wide: [number, number, number, number]; high: [number, number, number, number]; yaw: number; from: Vec3; late: number; stand: [number, number]; metre: number; turn: number; ground: number; /** the same while it is still right in front of the lens and its feet are below the picture */ long: number }
/** How much of the way they need for that. */
const SHORT = 0.3;
const SQUARE: Vec3 = [0, (SASH.y0 + SASH.y1) / 2, 0], SITES: Record<'hers' | 'yours' | 'kids', Site> = {
  hers: { c: [-MID, (WIN.y0 + WIN.top) / 2, 0], w: WIN.x1 - WIN.x0, wide: [0.838, 0.35, 0.232, 18.4], high: [0.73, 0.5, 0.43, 18.6], yaw: -0.2, from: [14, -3, 0], late: 0, stand: [50, 188], metre: 5.2, turn: -0.12, ground: 3.6, long: 7 },
  yours: { c: SQUARE, w: SASH.x * 2, wide: [0.55, 0.675, 0.18, 15.9], high: [0.39, 0.765, 0.36, 16.6], yaw: 0.03, from: [0, -14, 0], late: 0.12, stand: [0, 193], metre: 6.6, turn: 0, ground: 2.9, long: 7 },
  kids: { c: SQUARE, w: SASH.x * 2, wide: [0.402, 0.25, 0.115, 20], high: [0.2, 0.31, 0.215, 20.6], yaw: 0.2, from: [-15, 3, 0], late: 0.22, stand: [-42, 186], metre: 6.2, turn: 0.14, ground: 2.9, long: 12 },
};
/** Where the houses are. They come in while the camera is still on its way, stay as long as somebody speaks, and shrink into the city as it leaves. */
export function trio(f: Pick<Frame, 'story' | 'since' | 'beat' | 'width' | 'height' | 'pointer' | 'cam'>): Trio {
  const aspect = f.width / f.height, t = clamp((1.15 - aspect) / 0.65, 0, 1), beat = at('call'), s = f.beat < beat ? 0 : f.beat === beat ? f.since : 1e3, on = { story: f.story, since: f.since, beat: f.beat, pointer: f.pointer }, same = (calm: boolean): boolean => Math.abs(Math.log(camera(BEATS, { ...on, calm }, aspect).dist / f.cam.dist)) < 1e-6;
  // who asked for less motion gets a cut instead of the retreat: the houses have to jump with the camera
  const mid = (CALL.leaves[0] + CALL.leaves[1]) / 2, calm = f.beat === beat && s > CALL.leaves[0] && s < CALL.leaves[1] && !same(false) && same(true), far = f.beat === beat ? (calm ? (s >= mid ? 1 : 0) : glide((s - CALL.leaves[0]) / (CALL.leaves[1] - CALL.leaves[0]))) : f.beat > beat ? 1 : 0, sway = 1 - SWAY * (1 - far);
  const cam = camera(BEATS, { ...on, calm, pointer: [f.pointer[0] * sway, f.pointer[1] * sway] }, aspect), rest = camera(BEATS, { story: beat, since: 9.5, beat, pointer: [0, 0] }, aspect), unit = lerp(cam.dist / rest.dist, 1, far), side = norm(cross(cam.fwd, cam.up)), ty = Math.tan((cam.fov * Math.PI) / 360), tx = ty * aspect;
  const spot = (x: number, y: number, z: number): Vec3 => add(cam.eye, mul(add(cam.fwd, add(mul(side, (x * 2 - 1 - cam.shift[0]) * tx), mul(cam.up, (1 - y * 2 - cam.shift[1]) * ty))), z));
  const up = norm(add(mul([0, 1, 0], 0.4), mul(cam.up, 0.6))), turned = (yaw: number): Quat => { const x = norm(cross(up, mul(cam.fwd, -1))), z = cross(x, up); return qmul(basis(x, up, z), quat([0, 1, 0], yaw)); };
  const place = (o: Site): Place => {
    const [x, y, w, D] = o.wide.map((v, i) => lerp(v, o.high[i], t)), in_ = 1 - (1 - clamp((s - o.late + 0.25) / 1.0, 0, 1)) ** 3, near = add(spot(x, y, D * unit), mul(add(mul(side, o.from[0]), mul(cam.up, o.from[1])), (1 - in_) * unit)), kn = ((w * 2 * tx * D) / o.w) * unit, rot = turned(o.yaw);
    if (far <= 0) return { at: sub(near, mul(qrot(rot, o.c), kn)), rot, k: kn, ground: 30 };
    const q = onPlanet(o.stand[0], o.stand[1], o.ground * o.metre, o.turn), goal = add(q.pos, mul(qrot(q.rot, o.c), o.metre)), look = (p: Vec3): Vec3 => { const v = sub(p, cam.eye), z = dot(v, cam.fwd); return [dot(v, side) / z, dot(v, cam.up) / z, z]; };
    // in the picture it goes evenly from one place to the other, and shrinks as evenly as everything else shrinks in this film
    const a = look(near), b = look(goal), z = Math.exp(lerp(Math.log(a[2]), Math.log(b[2]), far)), k = z * Math.exp(lerp(Math.log(kn / a[2]), Math.log(o.metre / b[2]), far)), c = add(cam.eye, mul(add(cam.fwd, add(mul(side, lerp(a[0], b[0], far)), mul(cam.up, lerp(a[1], b[1], far)))), z));
    const sign = rot.reduce((m, v, i) => m + v * q.rot[i], 0) < 0 ? -1 : 1, r = rot.map((v, i) => lerp(v, sign * q.rot[i], far)), l = Math.hypot(...r), R = r.map((v) => v / l) as unknown as Quat;
    // it is a house, not a tower: soon it is only as tall as it will be down there. The picture does not say how far away a thing is; so it is just as far, and just as much larger, that its feet stand on the ground
    const g = Math.exp(lerp(Math.log(Math.max(o.long, o.ground)), Math.log(o.ground), smooth(0, SHORT, far))), at_ = sub(c, mul(qrot(R, o.c), k)), d = sub(add(at_, mul(qrot(R, [0, -1, 0]), k * g)), cam.eye), v = sub(cam.eye, CENTRE), A = dot(d, d), b_ = dot(v, d), root = b_ * b_ - A * (dot(v, v) - RADIUS * RADIUS);
    const L = (root > 0 ? (-b_ - Math.sqrt(root)) / A : 1) ** smooth(0, 0.1, far);
    return { at: add(cam.eye, mul(sub(at_, cam.eye), L)), rot: R, k: k * L, ground: g + 0.35 * (1 - far) };
  };
  return { hers: place(SITES.hers), yours: place(SITES.yours), kids: place(SITES.kids), white: 0.41 * (1 - smooth(0.1, 0.95, s)), cam, tall: t, far };
}
/** Seconds since 2048 began; it goes on counting. */
export const evening = (f: Pick<Frame, 'beat' | 'since'>): number => (f.beat === at('call') ? f.since : CALL.long + f.since);
/** Who speaks when: from, to. Everybody pauses sometimes. */
type Spans = [number, number][];
const loud = (s: number, seed: number, spans: Spans): number => voice(s + seed) * Math.max(0, ...spans.map(([a, b]) => smooth(a, a + 0.15, s) * (1 - smooth(b - 0.2, b, s))));
export const says = { hers: (s: number): number => loud(s, 91.9, [[-1, 1.3], [3.8, 6.9], [8.6, 10.6], [11.6, 13.6], [15.2, 60]]), yours: (s: number): number => loud(s, 12.4, [[1.2, 2.3]]), kids: (s: number): number => loud(s, 40.3, [[2.1, 3.3], [10.5, 13.4], [14.6, 60]]) };

/** What becomes of a thread: worked out once for this screen, from the resting cups. (Your child's hangs almost straight down: without a jerk to the side nobody sees that it has let go.) */
const known: Record<string, Whip> = {};
/** The thread from her or its cup (end) to yours, s seconds of the evening: it hangs, it is tight while somebody speaks, it lets go of your cup at snap and is pulled up. */
export function line(f: Frame, now: Trio, who: 'hers' | 'kids', end: Vec3, yours: Vec3): Vec3[] {
  const h = now[who], u = h.k, s = evening(f), snap = who === 'hers' ? CALL.snap : CALL.snap2, t = (s - snap) * 1.25, up = norm(add(norm(sub(APEX, end)), qrot(h.rot, [0, 0, 0.09]))), v = says[who](s) + (t < 0 ? says.yours(s) : 0);
  const shiver = (x: number, k: number): Vec3 => mul(add(mul(qrot(h.rot, [0, 1, 0]), sing(f.t, x, 1)), mul(qrot(h.rot, [1, 0, 0]), sing(f.t + 0.7, x, 0.5))), k * u);
  if (t < 0) { const tight = Math.max(1 - smooth(CALL.talk, CALL.talk + 0.6, s), smooth(-3.2, -2.6, t / 1.25)), sag = lerp(0.62, 0.05, tight), down = mul(now.cam.up, -4 * sag * u); return Array.from({ length: 37 }, (_, i) => { const x = i / 36; return add(add(mix3(end, yours, x), mul(down, x * (1 - x))), shiver(x, 0.004 + 0.065 * v)); }); }
  if (now.far > 0) return [0, 3, 6, 9, 12, 15, 18, 22, 26, 30, 36, 44, 60, 120, 300, 800, 2400, 6000].map((d) => mad(end, up, (d * u) / 2.4)); // the camera leaves, and it is one of many, up to where they all meet
  const key = `${who}${f.width}x${f.height}`, flight = (known[key] ??= whip(end, yours, up, u, 16, who === 'hers' ? undefined : mul(norm(cross(now.cam.fwd, now.cam.up)), now.tall > 0.5 ? 6 : -13))), tied = flight(0), long = flight.long, taut = smooth(long - 0.45, long - 0.05, t), move = sub(end, tied[0]), move2 = sub(yours, tied[tied.length - 1]), ring = 0.03 * Math.exp(-Math.max(0, t - long + 0.4) * 3.2) + 0.0035 + 0.014 * v;
  return flight(t).map((q, i, l) => { const x = i / (l.length - 1), y = add(q, mix3(move, move2, x)); return mix3(y, add(mad(end, up, 30 * x), shiver(Math.min(1, x * 1.6), ring)), taut); });
}
/** What still hangs from your cup when the thread has let go: a hand's breadth, swinging. dir = the way it left the cup. */
export function stub(f: Frame, now: Trio, end: Vec3, dir: Vec3, since: number, seed: number): Vec3[] {
  const k = now.yours.k, up = qrot(now.yours.rot, [0, 1, 0]), side = qrot(now.yours.rot, [1, 0, 0]), out = qrot(now.yours.rot, [0, 0, 1]), a = Math.exp(-since * 0.9) * Math.sin(since * 7.4 + seed) * 0.9 + 0.05 * Math.sin(f.tick * 1.3 + seed);
  const l: Vec3[] = [end]; for (let i = 1; i <= 12; i++) { const u = i / 12, w = Math.exp(-u * 7), b = a * u + 0.5 * Math.sin(u * 5 + seed) * u; l.push(add(l[i - 1], mul(norm(add(mul(dir, w), add(mul(up, -(1 - w) * Math.cos(b)), add(mul(side, (1 - w) * Math.sin(b)), mul(out, 0.05))))), 0.046 * k))); } return l;
}
/** How bright each window is and how cold yours has become (indoors.ts). */
export interface Glow { hers: number; yours: number; kids: number; cold: number }
const of = (h: Place, whose: number, white: number, bright: number, w: number, seed: number): Inst => ({ pos: h.at, rot: h.rot, size: [h.k, h.k, h.k], own: [whose + h.ground / 64, white, bright, w], seed });
export const houses = (now: Trio, g: Glow): Inst[] => { const more = 1 + 1.5 * now.far; return [of(now.hers, 0, now.white, g.hers * more, now.tall, 0.3), of(now.yours, 1, now.white, g.yours * more, g.cold, 0.6), of(now.kids, 1, now.white, g.kids * more, 0, 0.45)]; }; // from afar each is a point of light
/** What falls out of the windows: on the sills, the flowers, the wall around them (lamps for render/lamps.ts). */
export const spill = (now: Trio, g: Glow): Inst[] => { const WARM: Vec3 = [1, 0.74, 0.44], COLD = mix3(WARM, [0.55, 0.76, 1], g.cold); return ([[now.hers, [-MID, 1.5, 0.42], [2.3, 1.9, 1.3], 0.23 * g.hers, WARM], [now.hers, [-MID, 1.12, 0.02], [1.1, 0.5, 0.5], 0.23 * g.hers, WARM], [now.yours, [0, 1.55, 0.42], [2.0, 1.8, 1.3], 0.25 * g.yours, COLD], [now.yours, [0, 1.2, 0.02], [0.9, 0.5, 0.4], 0.2 * g.yours, COLD], [now.kids, [0, 1.55, 0.42], [2.0, 1.8, 1.3], 0.25 * g.kids, WARM], [now.kids, [0, 1.2, 0.02], [0.9, 0.5, 0.4], 0.2 * g.kids, WARM]] as [Place, Vec3, Vec3, number, Vec3][])
  .filter((l) => l[3] > 0.002).map(([h, p, s, b, tint]) => ({ pos: into(h, p), rot: h.rot, size: mul(s, h.k), tint, glow: b * (1 - now.white / 0.41), seed: 0.5 })); };
