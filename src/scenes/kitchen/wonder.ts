/**
 * What comes out of the homework when the lamp explains it: the circle rises from the sheet, falls into halves, quarters, eighths, goes
 * round under the lamp like a merry-go-round. The child throws its questions up into the light, one by one, then by the handful: small paper question marks. They wait round
 * the lamp, and each in turn becomes an answer: the circle, birds, a whale with its calf, a planet with a ring. In the end the light swallows all that are left. It never gets tired.
 * Everything is cut out of paper that shines a little. One mesh, one call; an instance keeps the shape whose number it carries (i_own.x).
 */
import { HOME, Stuff, type Batch, type Frame, type Inst, type Stage } from '../../contracts';
import { Paper } from '../../kit/paper';
import { add, clamp, lerp, mix3, qmul, qrot, quat, smooth, type Quat, type Vec3 } from '../../math';
import { SHEET, TASK } from './places';
import { halfway } from './turn';

type Pt = [number, number];
/** The circle on the homework sheet: from the lower middle of the sheet, radius. */
export const CIRCLE = { at: [-0.105, SHEET.size[1] / 2] as Pt, r: 0.13 };
/** Where it all happens: under the lamp, between the two. The wooden bead of the cord hangs just before its middle: it is the hub of the wheel. */
export const MIDST: Vec3 = [0, 1.505, -0.05];
const N = 8, STEP = (Math.PI * 2) / N, WARM = '#eebf6c', CRUST = '#b9772f', X: Vec3 = [1, 0, 0], Y: Vec3 = [0, 1, 0], Z: Vec3 = [0, 0, 1];
const arc = (r: number, a: number, b: number, n: number): Pt[] => Array.from({ length: n + 1 }, (_, i): Pt => { const t = a + ((b - a) * i) / n; return [Math.sin(-t) * r, Math.cos(t) * r]; });
/** 1 high, its middle at the origin: green, as everything that is the child's. */
export function ask(p: Paper, ink = '#b9d69a'): void {
  const mid: Pt[] = [...Array.from({ length: 10 }, (_, i): Pt => { const a = 3.05 - (i / 9) * 3.75; return [Math.cos(a) * 0.23, 0.2 + Math.sin(a) * 0.23]; }), [0.03, -0.06], [0, -0.2]], side = (s: number): Pt[] => mid.map(([x, y], i): Pt => { const a = mid[Math.max(i - 1, 0)], b = mid[Math.min(i + 1, mid.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - (s * 0.072 * (b[1] - a[1])) / l, y + (s * 0.072 * (b[0] - a[0])) / l]; });
  p.ink(ink); const l = side(-1), r = side(1); for (let i = 0; i + 1 < mid.length; i++) p.cut([l[i], l[i + 1], r[i + 1], r[i]], 0.07); p.put([0, -0.39, 0], [0, 0, 0.2], (q) => q.cut(arc(0.09, 0, Math.PI * 1.9, 9), 0.07));
  }
/** One eighth, its point at the origin, pointing up: radius 1. bites: how much of it somebody has eaten, from the point on. */
function slice(p: Paper, bites: 0 | 1 | 2): void {
  const h = STEP / 2 - 0.02, teeth: Pt[][] = [[[0, 0]], [[-0.133, 0.33], [-0.07, 0.43], [0, 0.365], [0.07, 0.44], [0.133, 0.33]], [[-0.23, 0.58], [-0.14, 0.7], [-0.04, 0.62], [0.06, 0.71], [0.15, 0.63], [0.23, 0.58]]];
  p.ink(WARM).cut([...teeth[bites], ...arc(1, -h, h, 5)], 0.07);
  for (const z of [0.037, -0.037]) p.ink(CRUST).put([0, 0, z], [0, 0, 0], (q) => q.cut([...arc(1.0, -h, h, 5), ...arc(0.92, h, -h, 5)], 0.008));
}
const mirrored = (l: Pt[], f: (p: Pt) => Pt = ([x, y]) => [-x, y]): Pt[] => l.map(f).reverse();
const SHAPES = {
  slice: (p: Paper) => slice(p, 0), bite1: (p: Paper) => slice(p, 1), bite2: (p: Paper) => slice(p, 2),
  /** Wings of 0.17 each, looks towards +z. Its wings are the pieces from 4 on. */
  bird: (p: Paper, id: number) => {
    const wing: Pt[] = [[0, -0.05], [0.07, -0.075], [0.17, -0.06], [0.115, 0.0], [0.05, 0.045], [0, 0.055]];
    p.piece(id + 3).ink('#fbf3df').put([0, 0, 0], [Math.PI / 2, 0, 0], (q) => q.cut(wing, 0.003).cut(mirrored(wing), 0.003));
    p.piece(id).ink('#f0d79b').put([0, 0, 0], [0, -Math.PI / 2, 0], (q) => q.cut([[-0.12, 0.028], [-0.085, 0.002], [-0.04, -0.02], [0.03, -0.018], [0.07, 0.008], [0.115, 0.018], [0.075, 0.034], [0.05, 0.03], [0, 0.008], [-0.06, 0.02]], 0.004));
  },
  /** Seen from the side, 0.62 long, swims towards +x. */
  whale: (p: Paper) => {
    p.ink('#7f9db4').cut([[0.3, -0.005], [0.29, 0.05], [0.245, 0.092], [0.16, 0.115], [0.05, 0.11], [-0.06, 0.083], [-0.16, 0.046], [-0.215, 0.034], [-0.262, 0.1], [-0.325, 0.118], [-0.292, 0.036], [-0.318, -0.038], [-0.25, -0.022], [-0.2, 0.004], [-0.13, -0.022], [-0.04, -0.058], [0.07, -0.08], [0.18, -0.076], [0.255, -0.052]], 0.008);
    for (const z of [0.0062, -0.0062]) {
      p.ink('#f3ead4').put([0, 0, z], [0, 0, 0], (q) => q.cut([[0.292, -0.012], [0.2, -0.002], [0.09, -0.022], [-0.03, -0.034], [-0.13, -0.018], [-0.04, -0.057], [0.07, -0.079], [0.18, -0.075], [0.255, -0.051]], 0.004));
      p.ink('#6c8aa2').put([0, 0, z * 1.5], [0, 0, 0], (q) => q.cut([[0.1, -0.03], [0.055, -0.035], [0.0, -0.115], [-0.02, -0.135], [0.03, -0.125], [0.08, -0.08]], 0.004));
      p.ink('#3a3835').put([0.222, 0.022, z * 1.2], [0, 0, 0], (q) => q.cut(arc(0.0095, 0, Math.PI * 1.96, 9), 0.004));
    }
    p.ink('#cfe0ea', Stuff.Tracing); for (const [x, y, a, s] of [[0.19, 0.17, 0.2, 1], [0.15, 0.2, 0.7, 0.8], [0.235, 0.2, -0.5, 0.8], [0.2, 0.235, 0.1, 0.7]]) p.put([x, y, 0], [0, 0, a], (q) => q.cut([[0, -0.022 * s], [0.01 * s, 0], [0, 0.03 * s], [-0.01 * s, 0]], 0.002));
  },
  planet: (p: Paper) => {
    const R = 0.13, at = (i: number): Pt => { const a = -Math.PI / 2 + (Math.PI * i) / 12; return [Math.cos(a) * R + 1e-4, Math.sin(a) * R]; };
    for (let i = 0; i < 12; i++) p.ink(['#c98b4c', '#e3b06a', '#f0cf95', '#dba05a', '#f4ddb0', '#d8964f'][i % 6]).turn([at(i), at(i + 1)], 20, false);
    p.ink('#fbf0d2').turn([[0.175, 0.003], [0.255, 0.002], [0.255, -0.002], [0.175, -0.003], [0.175, 0.003]], 36, false).ink('#d9a45f').turn([[0.205, 0.0042], [0.222, 0.0042]].map(([a, b]): Pt => [a, b]).reverse(), 36, false);
  },
  ask: (p: Paper) => ask(p),
  moon: (p: Paper) => p.ink('#efe6d0').turn(Array.from({ length: 7 }, (_, i): Pt => { const a = -Math.PI / 2 + (Math.PI * i) / 6; return [Math.cos(a) * 0.03 + 1e-4, Math.sin(a) * 0.03]; }), 12),
} satisfies Record<string, (p: Paper, id: number) => void>;
type Shape = keyof typeof SHAPES;
const NAMES = Object.keys(SHAPES) as Shape[], ROOMY = 16;
const ACT = `void act(inout vec3 p, inout vec3 n, inout One i) {
  float id = floor(a_part / ${ROOMY}.0), sub = a_part - id * ${ROOMY}.0; if (id != i.own.x) { p = vec3(0.0); return; }
  if (id == ${NAMES.indexOf('bird')}.0 && sub > 3.5) { float f = i.own.y, c = cos(f), s = sin(f), g = sign(p.x); vec2 q = vec2(abs(p.x), p.y); p.x = g * (q.x * c - q.y * s); p.y = q.x * s + q.y * c; vec2 m = vec2(n.x * g, n.y); n.x = g * (m.x * c - m.y * s); n.y = m.x * s + m.y * c; }
  if (id == ${NAMES.indexOf('whale')}.0) { float x = min(p.x / i.size.x - 0.05, 0.0); p.y += i.own.y * x * x * 1.1 * i.size.x; }
}`;

/** Seconds after the press: it rises, falls into two, four, eight; goes round; the child takes one; birds; the whale; the planet; home into the light. */
const AT = { glows: 0.2, rises: 0.5, up: 1.1, halves: 1.25, quarters: 1.65, eighths: 2.05, round: 2.4, takes: 3.4, birds: 4.45, whale: 5.45, planet: 6.5, home: 7.45 }, TURN = 1.7, MINE = 4;
/** The questions: when they leave the hand (- the left one of the picture, + the right one), where they wait (from the middle), and when they are answered (0: not any more; the light takes them all). */
const ASKS: [at: number, hand: -1 | 1, x: number, y: number, answered: number][] = [
  [0.2, -1, 0, 0, 0.2], [1.0, -1, 0.44, 0.17, AT.birds - 0.3], [1.4, 1, -0.45, 0.19, AT.whale - 0.3], [1.75, -1, 0.57, -0.03, AT.planet - 0.25], [2.1, 1, -0.54, -0.04, 0], [2.45, -1, 0.31, 0.35, 0], [2.8, 1, -0.31, 0.37, 0],
  ...([[4.85, 0.7, 0.13], [5.4, 0.46, 0.2], [5.95, 0.58, 0.36], [6.5, 0.78, 0.33], [7.0, 0.58, 0.0]] as const).flatMap(([at, x, y], i): [number, -1 | 1, number, number, number][] => [[at, -1, x, y, 0], [at + 0.13, 1, -[0.64, 0.46, 0.56, 0.42, 0.7][i], y + [0.12, 0, 0.02, 0.1, 0.18][i], 0]]),
];
/** The moments at which the child throws: one hand after the other, later both. */
export const THROWS = { left: [0.2, 1.0, 1.75, 2.45], right: [1.4, 2.1, 2.8], both: [4.85, 5.4, 5.95, 6.5, 7.0] }, FLIES = 0.45, FIRST = 0.38;
/** The slice that comes down to the child: where it can be reached, and when the hand is there. Bites follow. */
export const sliceTaken = (_: number): { at: Vec3; takes: number } => ({ at: [0.335, 1.13, 0.03], takes: AT.takes });
/** Where the child's hands are when a question leaves them. */
const RELEASED: [Vec3, Vec3] = [[0.33, 1.235, -0.16], [0.8, 1.325, 0.02]];
/** It is held by the crust, this far from its point. */
export const HOLDS = 0.184;
/** How much it all shines, 0..1: a light for the faces round it. */
export const shining = (e: number): number => smooth(AT.glows, AT.up, e) * (1 - smooth(AT.home, AT.home + 0.35, e));
const pop = (e: number, at: number, take = 0.25): number => { const x = clamp((e - at) / take, 0, 1); return x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 3 * Math.cos(x * 4); };

export class Wonder {
  readonly batch: Batch; private list: Inst[] = [];
  constructor(stage: Stage, options: Partial<Batch>) { const p = new Paper(); NAMES.forEach((n, i) => { p.piece(i * ROOMY); SHAPES[n](p, i * ROOMY); }); this.batch = stage.batch('kitchen2026.wonder', p.mesh(stage.gl), [], { room: 34, act: ACT, rise: 'none', crooked: 0, boil: 0.6, ...options }); }
  private put(shape: Shape, at: Vec3, rot: Quat, k: number, own = 0, glow = 0.3): void { this.list.push({ pos: add(HOME, at), rot, size: [k, k, k], glow, seed: 0.4, own: [NAMES.indexOf(shape), own, 0, 0] }); }
  /** e = seconds after the press (twelve pictures a second), hand = where the child holds its slice (the left one of the picture; and its other hand), light = where the lamp's bulb is. */
  private asks(e: number, hands: [Vec3, Vec3], light: Vec3): void {
    const circle = add(TASK.at, qrot(quat(X, -TASK.tilt), [CIRCLE.at[0], CIRCLE.at[1], 0.03]));
    ASKS.forEach(([at, side, x, y, answered], i) => {
      if (e < at - 0.17) return; const first = i === 0, hand = add(hands[side < 0 ? 0 : 1], [0, 0.075, 0.03]), waits: Vec3 = add(MIDST, [x + 0.012 * Math.sin(e * 3 + i * 2), y + 0.022 * Math.sin(e * 4.1 + i * 1.3), 0.1]), go = clamp((e - at) / (first ? FIRST : FLIES), 0, 1), k = 1 - (1 - go) ** 2;
      let p = e < at ? hand : add(mix3(RELEASED[side < 0 ? 0 : 1], first ? circle : waits, k), [0, (first ? 0.3 : 0.09) * Math.sin(Math.PI * k), 0]), size = first ? 0.3 : 0.22 * lerp(0.5, 1, e < at ? 0 : k), turn = side * (1 - k) * 1.1 + 0.16 * Math.sin(e * 3.3 + i * 1.9), glow = 0.34;
      if (first) { if (go >= 1) return; }
      else if (answered) { const a = clamp((e - answered) / 0.36, 0, 1); if (a >= 1) return; p = mix3(p, add(MIDST, [0, 0, 0.12]), a * a); size *= 1 + 0.8 * a; turn += a * a * 6.28; glow += 0.5 * a; }
      else { const a = clamp((e - AT.home - (i % 5) * 0.045) / 0.32, 0, 1); if (a >= 1) return; p = mix3(p, light, a * a); size *= 1 - 0.75 * a; glow += 0.5 * a; }
      this.put('ask', p, quat(Z, turn), size, 0, glow);
    });
  }
  show(f: Frame, e: number, hands: [Vec3, Vec3], light: Vec3): void {
    const hand = hands[0]; this.list = []; if (e >= 0 && e < AT.home + 0.6) this.asks(e, hands, light); if (e < AT.glows || e > AT.home + 0.5) { this.batch.count = this.list.length; if (this.list.length) this.batch.set(this.list); return; }
    const tilt = quat(X, -TASK.tilt), sheet = add(TASK.at, qrot(tilt, [CIRCLE.at[0], CIRCLE.at[1], 0.014])), k0 = CIRCLE.r, t = f.tick;
    if (e < AT.birds + 0.45) {
      const up = pop(e, AT.rises, AT.up - AT.rises), ring = smooth(AT.round, AT.round + 0.5, e), flip = clamp((e - AT.birds) / 0.4, 0, 1);
      for (let i = 0; i < N; i++) {
        const mid = (i + 0.5) * STEP, out = (a: number, by: number): Vec3 => [-Math.sin(a) * by, Math.cos(a) * by, 0], half = (i < 4 ? 0.5 : 1.5) * Math.PI, quarter = (Math.floor(i / 2) + 0.5) * (Math.PI / 2);
        const apart = add(add(out(half, 0.055 * pop(e, AT.halves)), out(quarter, 0.05 * pop(e, AT.quarters))), out(mid, 0.045 * pop(e, AT.eighths)));
        const flat = halfway(tilt, quat(Z, 0), up), rot0 = qmul(flat, quat(Z, mid)), at0 = add(mix3(sheet, MIDST, up), qrot(flat, apart)), k = lerp(k0, 0.25, up);
        const go = Math.max(e - AT.round, 0), phi = mid + TURN * go * smooth(0, 0.6, go), wheel = qmul(quat(X, -0.62), quat(Z, 0.1 * Math.sin(e * 2))), away = 0.1 + 0.035 * Math.sin(e * 5 + i * 2.4), on = add(MIDST, qrot(wheel, out(phi, away)));
        let at = mix3(at0, on, ring), rot = halfway(rot0, qmul(wheel, quat(Z, phi)), ring), size = lerp(k, 0.235, ring), shape: Shape = 'slice', own = 0;
        if (i === MINE && e > AT.takes - 0.6) { // this one goes to the child
          const go = smooth(AT.takes - 0.6, AT.takes, e), had = e > AT.takes; if (e > AT.takes + 1.35) continue;
          const way = lerp(-2.39, -4.3, smooth(AT.takes + 0.1, AT.takes + 0.4, e)), held = add(had ? hand : sliceTaken(e).at, [Math.sin(way) * HOLDS, -Math.cos(way) * HOLDS, 0.01]); // the crust to the child, then the point to its mouth
          at = had ? held : mix3(at, held, go); rot = halfway(rot, quat(Z, way), go); size = 0.2; shape = e > AT.takes + 1.05 ? 'bite2' : e > AT.takes + 0.6 ? 'bite1' : 'slice';
        } else if (flip > 0) { rot = qmul(rot, quat(Y, Math.PI * 0.5 * flip)); size *= 1 - 0.35 * flip; if (flip >= 1) continue; }
        this.put(shape, at, rot, size, own, 0.15 + 0.4 * (1 - up));
      }
    }
    if (e > AT.birds + 0.3 && e < AT.whale + 0.25) for (let i = 0; i < N; i++) if (i !== MINE) { // the same places in the ring, now with wings
      const x = e - AT.birds - 0.3, phi = (i + 2.5) * STEP + TURN * (e - AT.round - 0.3) + 1.4 * x * x, in_ = 1 - smooth(AT.whale - 0.1, AT.whale + 0.25, e), r = in_ * (1 + 0.12 * Math.sin(x * 5 + i)), w = e * 15 + i * 1.7;
      this.put('bird', add(MIDST, [0.4 * r * Math.cos(phi), -0.04 + 0.13 * Math.sin(phi * 2 + x * 3), 0.2 * r * Math.sin(phi)]), qmul(quat(Y, Math.PI - phi), quat(Z, 0.35)), (0.95 + 0.4 * smooth(0, 0.2, x)) * lerp(0.3, 1, in_), 0.25 + 0.75 * Math.sin(w), 0.22);
    }
    if (e > AT.whale && e < AT.planet + 0.2) {
      const x = e - AT.whale, big = pop(e, AT.whale, 0.35), off = smooth(AT.planet - 0.05, AT.planet + 0.2, e), swims = (late: number): Vec3 => [lerp(-0.16, 0.16, smooth(0, 1.2, x - late)), 0.035 * Math.sin((x - late) * 5), 0], yaw = quat(Y, off * 1.5 + 0.18 * Math.sin(x * 3));
      this.put('whale', add(MIDST, add(swims(0), [0, -0.01, 0])), qmul(yaw, quat(Z, 0.12 * Math.cos(x * 5))), lerp(0.25, 1.08, big), 0.9 * Math.sin(x * 9), 0.2);
      this.put('whale', add(MIDST, add(swims(0.15), [-0.2, -0.2, 0.1])), qmul(yaw, quat(Z, 0.16 * Math.cos(x * 6 - 1))), 0.42 * pop(e, AT.whale + 0.12, 0.35), 0.9 * Math.sin(x * 12), 0.2);
    }
    if (e > AT.planet + 0.1) {
      const x = e - AT.planet, home = smooth(AT.home, AT.home + 0.5, e), k = lerp(0.3, 1.12, pop(e, AT.planet + 0.1, 0.35)) * (1 - 0.93 * home), at = mix3(MIDST, light, home * home), lean = qmul(quat(Z, 0.42 + 0.04 * Math.sin(x * 2)), qmul(quat(X, 0.3), quat(Y, x * 1.6))), a = x * 3.4;
      this.put('planet', at, lean, k, 0, 0.22 + 0.5 * home); this.put('moon', add(at, [0.36 * k * Math.cos(a), 0.09 * k * Math.sin(a + 0.6), 0.24 * k * Math.sin(a)]), quat(Y, t), k, 0, 0.3);
    }
    this.batch.count = this.list.length; if (this.list.length) this.batch.set(this.list);
  }
}
