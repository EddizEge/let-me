/**
 * The red threads of 2048. The whole city is tied together, house to house, thousands of them, and what people say to each other runs to and fro on them as little lights. Then every one of them
 * lets go at one end, whips, and is pulled up: a net becomes a harp. All of them run to one point nobody is shown; it is the lamp (LAMP in dawn.ts). On the way to the planet they gather into the
 * one line that hangs out of it, the cord of 2076.
 */
import { camera, project } from '../../camera';
import { APEX, onPlanet, R, S, Stuff, type Batch, type Frame, type Inst, type Stage } from '../../contracts';
import { add, clamp, dot, lerp, mad, mul, norm, qrot, rng, sub, type Vec3 } from '../../math';
import { BEATS } from '../../story';
import { type Home } from './capital';
import { DUSK, flight, LAMP, OUT, PLANET, REST, SWAY, TACTS, turnOf } from './dawn';
import { type Work } from './later';
import { CAPITAL, CITIES, far as apart, FRONT, POLE } from './map';
import { Net } from './net';
import { ALL, APPEAR, HERE, LASTS, RELEASES, ringAt, TEN, WOVEN } from './release';

const SEG = 24, CALL = PLANET - 1, STRANDS = 12, CABLES = 4, CORD = 64, HOOK = 2450;
/** In 'call' they already run together in the picture; the point moves away as fast as the camera does, always above its upper edge. An upright screen sees further up: there it hangs higher (APEX_UP). */
const NEAR_APEX = 300, APEX_UP = 500;
/** What the two houses in front leave free in 'call': shape of the screen; of the city, left, right, top, bottom; of the sky, a height and from where to where. */
const SEEN: { aspect: number; city: number[]; sky: number[] }[] = [
  { aspect: 16 / 9, city: [0.02, 0.31, 0.36, 0.94], sky: [0.16, 0.03, 0.30, 0.58, 0.67] }, { aspect: 0.8, city: [0.005, 0.18, 0.34, 0.9], sky: [0.08, 0.05, 0.58, 0.74, 0.96] }, { aspect: 0.462, city: [0.5, 0.78, 0.33, 0.47], sky: [0.14, 0.05, 0.50, 0.70, 0.96] },
];
/** Where the one line ends above the planet: the scene kitchen draws it on from there as the cord of the lamp. */
export const LINE_END = 0.26 * S - R, LINE_WIDE = 0.0032 * S;

/** Seconds since 'call' began; the flight to the planet goes on counting. */
const clock = (f: Frame): number => (f.beat < CALL ? -1 : f.beat === CALL ? Math.min(f.since, LASTS) : LASTS + flight(f));

const ACT = `${SWAY}
const float RB = ${R}.0, PULLS[${TACTS.length}] = float[${TACTS.length}](${TACTS.map((t) => t.toFixed(2)).join(', ')});
/** A tight string from a place of the ball (from its middle) to T: it lies on the ball as far as the ball is in its way, and from there it is straight. v = 0 at the foot, 1 in the lamp. */
vec3 string(float v, vec3 F, vec3 T) {
  float r = length(F), D = length(T); vec3 f = F / r, e = T / D; float phi = acos(clamp(dot(f, e), -1.0, 1.0)), rim = acos(r / D), bow = max(phi - rim, 0.0) * r; vec3 m = normalize(f - e * dot(f, e) + 1e-5), q = bow > 0.0 ? (e * cos(rim) + m * sin(rim)) * r : F;
  float str = length(T - q), at = v * (bow + str); if (at < bow) { float w = phi - at / r; return (e * cos(w) + m * sin(w)) * r; } return q + (T - q) * ((at - bow) / str);
}
const vec3 TIP = vec3(0.0, ${LAMP.bulb.toFixed(1)}, 0.0);
float soft(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
/** Place of the point u (0 = the window it stays at, 1 = the end that lets go), relative to that window. s = seconds since it let go. */
vec3 along(float u, One i, vec3 far, vec3 tip, float s) {
  float sag = i.own.y, len = length(far); vec3 rest = far * u - vec3(0.0, sag * 4.0 * u * (1.0 - u), 0.0);
  { float t = uBatch.x - ${ALL.toFixed(2)}; if (t > 0.0 && t < 1.5) rest.y += sin(3.14159 * u) * sin(t * 46.0 + i.own.z * 6.28) * min(len * 0.05, 3.2) * exp(-t * 3.0); } // the press goes through the whole net
  if (s <= 0.0) return rest;
  vec3 hang = far * u * mix(0.55, 0.30, u) - vec3(0.0, min(len * 0.42, 11.0) * u, 0.0), up = tip * u * u;
  float k = clamp((s - (1.0 - u) * 0.16) / 1.02, 0.0, 1.0); k = k * k * (2.2 - 1.2 * k);
  vec3 p = mix(mix(rest, hang, min(1.0, k * 1.9)), up, smoothstep(0.16, 1.0, k)), side = normalize(cross(far, vec3(0.0, 1.0, 0.0)) + 1e-4);
  p += side * sin(u * 9.0 - s * 13.0 + i.own.z * 6.28) * len * 0.10 * u * smoothstep(0.0, 0.25, s) * smoothstep(1.15, 0.45, s);           // it whips while it flies
  return p + side * sin(s * 34.0 + i.own.z * 6.28) * sin(u * 9.0) * 0.9 * exp(-3.2 * max(s - 0.95, 0.0)) * smoothstep(0.8, 1.0, s);          // and hums when it is taut
}
void act(inout vec3 p, inout vec3 n, inout One i) { // pos: the window it stays at; size: from there to the other one; own: lets go, hangs down, a number, appears; rot: foot of its strand, a number of the cable; tint: foot of the cable
  float c = uBatch.x, o = c - ${LASTS.toFixed(2)}, s = (c - i.own.x) * (i.own.x > ${(ALL - 0.1).toFixed(2)} ? 1.75 : 1.0), here = clamp((c - i.own.w) / 0.55, 0.0, 1.0), k = clamp(uStory - ${CALL}.0, 0.0, 1.0), goes = step(1.5, i.own.z), leaves = goes * clamp((s - 0.62) / 0.62, 0.0, 1.0); if (here <= 0.0 || leaves >= 1.0) { p = vec3(0.0); return; } i.own.z = fract(i.own.z);
  float lift = 0.0, cord = 0.0, view = inversesqrt(dot(vec3(uVP[0][1], uVP[1][1], uVP[2][1]), vec3(uVP[0][1], uVP[1][1], uVP[2][1]))), upright = clamp((view - 0.315) / 0.111, 0.0, 1.0), top = mix(${NEAR_APEX}.0, ${APEX_UP}.0, upright);   // view: tangent of half the picture's height
  vec3 A = i.pos, far = i.size, tip = vec3(0.0, top * pow(TIP.y / top, k) + ${(APEX[1] - LAMP.bulb).toFixed(1)} * (o > 0.0 ? smoothstep(${(OUT + 0.38).toFixed(2)}, ${(OUT + 0.75).toFixed(2)}, o) : 0.0), 0.0), a, b; /* the lamp is gone: the cord goes up into the dark, to where the lamp of 2076 will be */ float u = a_pos.x, e = 0.004, w1 = i.rot.w * 0.6, G = soft(2.2 + w1, 4.4 + w1, o), J = soft(-0.1 + w1, 1.8 + w1, o);
  if (o > 0.0) tip.y = max(tip.y, mix(tip.y, ${HOOK}.0, soft(2.0, 3.1, o))); // before the lamp is in the picture nobody sees where they end
  vec3 cable = vec3(i.tint.x, i.rot.y, i.tint.y), blood = vec3(1.0); float ends = i.tint.x, strung = 1.0; vec2 hook = i.tint.yz; i.tint = vec3(1.0);
  vec3 END = vec3(sway(), ${LINE_END.toFixed(1)}, 0.0);
  bool held = i.rot.w > 1.5;
  if (o > -0.1 && held) { // the world hangs on them: their feet walk from the capital out to all the cities, and their other ends spread in the lamp
    float ph = i.rot.w - 2.0, w = soft(0.1 + 0.9 * ph, 2.7 + 1.1 * ph, o), open = soft(1.2, 3.9, o), deep = soft(2.4, 4.4, o), h = floor(uBatch.y * 1e10 / 4096.0) / 2048.0 * 0.5, pl = clamp((o - ends) / 0.62, 0.0, 1.0); if (pl >= 1.0) { p = vec3(0.0); return; } pl *= pl;
    vec3 dA = A + vec3(0.0, RB, 0.0), dC = spin(vec4(0.0, sin(h), 0.0, cos(h)), i.rot.xyz), F = normalize(mix(normalize(dA), dC, w)) * mix(length(dA), RB + 14.0, w), T = vec3(open * hook.x, RB + tip.y, open * hook.y);
    float v = mix(mix(u * u, u, soft(0.0, 1.5, o)), 1.0, pl); a = string(v, F, T) - vec3(0.0, RB, 0.0); b = string(v + 0.01, F, T) - vec3(0.0, RB, 0.0); J = G = 0.0;
    // bright under the lamp, the colour of dried blood on the ground; those behind the world are darker
    float up = smoothstep(-900.0, 1500.0, a.y), pulse = 0.0; for (int k = 0; k < ${TACTS.length}; k++) { float t = o - PULLS[k]; if (t > 0.0 && t < 0.6) { float d = (u - 1.0 + t / 0.35) * 5.0; pulse += exp(-d * d) + 0.35 * exp(-t * 9.0); } }
    strung = mix(1.0, (mix(0.20, 1.7, up * up) + 1.6 * smoothstep(1350.0, 1750.0, a.y)) * mix(0.24, 1.0, smoothstep(-1200.0, 600.0, a.z)), deep) * mix(1.0, mix(0.35, 1.35, i.seed), open) * (1.0 + mix(0.9, 1.7, deep) * pulse) * (1.0 + 2.0 * pl); blood = mix(vec3(1.0), mix(vec3(0.72, 0.36, 0.34), vec3(1.12, 1.25, 1.1), up), deep) * mix(vec3(1.0), vec3(1.1, 1.45, 1.25), min(pulse, 1.0));
  } else if (o > -0.1) { // all of them are taut: threads run together into strands, like the roots of a tree into its trunk; their feet leave the windows; strands become a few cables, and those one line
    lift = soft(1.5 + w1, 2.7 + w1, o); A = mix(A, i.rot.xyz, lift); float t = u * u, d = u * u + 0.01, H = max(tip.y, 1.0), K = soft(1.8 + w1, 3.2 + w1, o), L = soft(2.4 + w1, 3.6 + w1, o);
    #define FOOT(T, P) mix(P, cable, K * mix(smoothstep(0.0, 500.0, (T) * H), 1.0, L))
    #define LINE(T, P) mix(mix(mix(P, tip, G * 0.10), END, G), tip, T)
    a = mix(LINE(t, FOOT(t, A)), LINE(t, FOOT(t, i.rot.xyz)), J * smoothstep(0.0, 130.0, t * H)); b = mix(LINE(d, FOOT(d, A)), LINE(d, FOOT(d, i.rot.xyz)), J * smoothstep(0.0, 130.0, d * H)); cord = smoothstep(60.0, 170.0, t * H) * smoothstep(0.85, 1.0, J);
  } else { u = min(u, here * here * (3.0 - 2.0 * here)); u = mix(u, 1.0, leaves * leaves); a = A + along(u, i, far, tip - A, s); b = A + along(u + e, i, far, tip - A, s); if (u > 0.99) { b = a; a = A + along(u - e, i, far, tip - A, s); vec3 d = b - a; a = b; b = a + d; } }
  if (o > 1.2) { vec4 sc = uVP * vec4(a - uEye, 1.0); vec2 xy = sc.xy / max(sc.w, 1e-3); strung *= mix(1.0, mix(0.10, 1.0, mix(smoothstep(-0.28, -0.10, xy.x), smoothstep(0.54, 0.40, xy.y), upright)), soft(1.2, 2.3, o) * (held ? 1.0 : 1.0 - soft(3.6, 4.4, o))); } // none is bright behind the words
  // what is said runs along it, from the one to the other and back again; when it is tight there is only one direction left
  float word = 0.0; if (i.own.x > ${(ALL - 0.1).toFixed(2)} && o < 1.0) { float m = s <= 0.0 ? abs(mod(c * (0.34 + 0.2 * i.own.z) + i.own.z * 17.0, 2.0) - 1.0) : fract(c * 0.55 + i.own.z * 17.0), d = (a_pos.x - m) * (s <= 0.0 ? max(length(far) / 4.5, 9.0) : 18.0); word = exp(-d * d) * here * (s <= 0.0 ? smoothstep(-0.1, 0.5, sin(c * 0.9 + i.own.z * 40.0)) : 0.5 * smoothstep(0.9, 1.6, s)) * (1.0 - smoothstep(0.0, 1.0, o)); }
  float snap = i.own.x > ${(ALL - 0.1).toFixed(2)} && s > 0.0 ? exp(-s * 6.0) : 0.0; // it tears: for a moment it is all light, so that one sees the ring run
  // those at the back are finer and deeper in colour than those before the lens: one looks through a harp, not at a curtain. None is finer than a pixel (it would break into dots); it is darker instead. The first ten stand out until all have followed
  vec3 v = a - uEye; float tight = i.own.x > ${(ALL - 0.1).toFixed(2)} ? smoothstep(0.3, 1.1, s) : 0.0, high = mod(floor(uBatch.y * 1e10 + 0.5), 4096.0), z = length(v), lead = step(i.own.x, ${(RELEASES[9] + 0.004).toFixed(3)}) * (1.0 - soft(${(ALL + 0.6).toFixed(2)}, ${(ALL + 2.8).toFixed(2)}, c)), back = (1.0 - J) * (1.0 - lead) * soft(0.3, 1.4, z / length(uEye)) * (i.own.x > ${(ALL - 0.1).toFixed(2)} ? mix(0.35, 1.0, tight) : 1.0);
  float wish = 0.00072 * (i.own.x > ${(ALL - 0.1).toFixed(2)} ? mix(1.45, mix(0.62, 0.34, goes), tight) : 1.0) * (1.0 + lead * mix(0.35, 0.8, upright)) * mix(clamp(pow(720.0 / high, 0.45), 0.6, 1.0), 1.08, upright) * (1.0 + 0.25 * J + 0.35 * soft(2.4, 3.6, o)) * mix(1.0, mix(0.55, 1.0, cord), smoothstep(0.15, 0.6, J)) * mix(1.2 - 0.2 * J, 0.6, back), line = max(wish, 1.04 * view / high) * (held ? 1.0 + 1.7 * soft(0.3, 1.8, o) * (1.0 - soft(0.35, 0.92, z / length(uEye))) : 1.0); // (out of focus, before the lens, one pixel would fall to dots)
  float one = smoothstep(0.94, 1.0, G), w = max(0.08, z * mix(line, ${(LINE_WIDE / 2).toFixed(1)} / z, one)); // as thick as the cord of the lamp only when it is one line: before, it is a bundle of fine ones with pointed ends
  v /= z; i.glow *= mix(1.25 - 0.25 * J, 0.55, back) * mix(0.35, 1.0, wish / line) * (1.0 + 0.5 * lead) * (1.0 + 6.0 * word + 5.0 * snap); i.glow *= strung; i.tint = mix(vec3(1.0), vec3(1.2, 2.9, 2.1), min(word * 1.3, 1.0)) * blood; w *= 1.0 + 0.5 * word; vec3 side = normalize(cross(b - a, v) + 1e-6);
  i.pos = a; i.rot = vec4(0.0, 0.0, 0.0, 1.0); p = side * a_pos.y * w * smoothstep(0.0, 0.15, here) * mix(1.0, 0.04 + smoothstep(0.0, 0.16, a_pos.x), lift * (1.0 - one)); n = normalize(side * a_pos.y * 0.8 - v);
}`;

/** A window of a home, on the side that looks towards another place. */
function windowOf(h: Home, to: Vec3, up: number): Vec3 {
  const at = onPlanet(Math.cos(h.w) * h.r, Math.sin(h.w) * h.r, h.high * up), out = norm(qrot(at.rot, [Math.cos(h.w), 0, Math.sin(h.w)])), side = norm(qrot(at.rot, [-Math.sin(h.w), 0, Math.cos(h.w)])), d = sub(to, at.pos), a = d[0] * out[0] + d[1] * out[1] + d[2] * out[2], b = d[0] * side[0] + d[1] * side[1] + d[2] * side[2], k = Math.min(h.deep / 2 / Math.max(1e-3, Math.abs(a)), h.half / Math.max(1e-3, Math.abs(b)));
  return add(add(at.pos, mul(out, a * k)), mul(side, b * k));
}

/** Seconds of 'planet' at which the lights of a city go out (as ends() in roll.ts): then its strings are pulled up. */
function ends(d: Vec3): number {
  const a = Math.acos(clamp(d[1], -1, 1)) / 2.1, w = Math.atan2(d[0], d[2]), land = Math.floor((1 - a) * 5.5 + 0.9 * Math.sin(w * 2.3 + 1) + 0.55 * Math.sin(w * 5.1 + a * 7)); return lerp(DUSK[0], DUSK[1] - 0.8, clamp(land / 5, 0, 1)) + 0.05;
}

/** Where in the lamp the strings of a city are tied (x, z). They hang like a curtain that has been opened: none passes before the three houses and the bead. null: there is no way round them. */
function hookFor(d: Vec3): [number, number] | null {
  const w = Math.atan2(d[0], d[2]) + REST, chance = Math.abs(Math.sin(d[0] * 917.3 + d[1] * 411.7) * 437.5) % 1, side = Math.sin(w) < 0 ? -1 : 1, away = Math.abs(Math.atan2(Math.sin(w), Math.cos(w)));
  for (let go = 0; go < 5; go++) {
    const a = side * lerp(0.80 + go * 0.17, Math.PI, away / Math.PI), wide = Math.min(1090, 640 + 450 * chance + go * 60), T: Vec3 = [Math.sin(a) * wide, R + HOOK, Math.cos(a) * wide]; let free = true;
    for (const turn of [0.20, 0.42]) { const c = Math.cos(turn), s = Math.sin(turn), f: Vec3 = [d[0] * c + d[2] * s, d[1], d[2] * c - d[0] * s], D = Math.hypot(...T), e = mul(T, 1 / D), phi = Math.acos(clamp(dot(f, e), -1, 1)), rim = Math.acos(R / D), m = norm(sub(f, mul(e, dot(f, e)))), q = phi > rim ? mul(add(mul(e, Math.cos(rim)), mul(m, Math.sin(rim))), R) : mul(f, R);
      for (let i = 0; i <= 40 && free; i++) { const p = add(q, mul(sub(T, q), i / 40)), y = p[1] - R - 0.09 * p[2], x = p[0] * (1 + p[2] / 11000); if (p[2] > 60 && Math.hypot((x - 75) / 600, (y - 250) / 430) < 1) free = false; } }
    if (free) return [T[0], T[2]];
  }
  return null;
}

export interface Threads { batch: Batch; update(f: Frame): void }
export function* createThreads(stage: Stage, homes: Home[]): Work<Threads> {
  const r = rng(2048), net = new Net(), mid = (h: Home): Vec3 => onPlanet(Math.cos(h.w) * h.r, Math.sin(h.w) * h.r, 0).pos, seen = homes.map((h) => ({ h, p: mid(h) })).filter(({ p }) => p[2] < 560 && Math.abs(p[0]) < 70 + (640 - p[2]) * 0.62);
  net.paint('#d23a24', Stuff.Light); const rows = Array.from({ length: SEG + 1 }, (_, i) => [-1, 1].map((s) => net.at([i / SEG, s, 0], [0, 1, 0], [i, s, 0, 0]))); for (let i = 0; i < SEG; i++) net.quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]);
  // who talks to whom: each house to two or three near ones, in different directions, and some to one far across the roofs. When all is over one thread is left to every house (own.z below 1): the one to the lamp
  const list: Inst[] = [], tied = new Set<number>(), own = new Set<number>(), tie = (i: number, j: number): void => {
    const a = seen[i], b = seen[j], key = Math.min(i, j) * 4096 + Math.max(i, j); if (tied.has(key)) return; tied.add(key); const A = windowOf(a.h, b.p, 1 + (2 + r() * 4) / a.h.high), B = windowOf(b.h, a.p, 1 + (2 + r() * 4) / b.h.high), size = sub(B, A), len = Math.hypot(...size); if (len < 7) return;
    const m = mad(A, size, 0.5), far = Math.hypot(m[0] - HERE[0], m[2] - HERE[1]); list.push({ pos: A, size, glow: 0.10, own: [ALL + ringAt(far) + (r() - 0.5) * 0.07, len * (0.02 + r() * 0.035), r() * 0.98 + (own.has(i) ? 2 : 0), WOVEN + far / 420 + r() * 0.5] }); own.add(i);
  };
  for (let i = 0; i < seen.length; i++) {
    if (i % 25 === 0) yield; const a = seen[i], all: { j: number; l: number; w: number }[] = []; for (let j = 0; j < seen.length; j++) { const x = seen[j].p[0] - a.p[0], z = seen[j].p[2] - a.p[2], l = x * x + z * z; if (j !== i && l < 48400) all.push({ j, l: Math.sqrt(l), w: Math.atan2(z, x) }); }
    all.sort((x, y) => x.l - y.l); const ways: number[] = []; for (const o of all) { if (ways.length >= 3 || o.l > 90) break; if (ways.some((w) => Math.cos(w - o.w) > 0.3)) continue; ways.push(o.w); tie(i, o.j); }
    const away = all.filter((o) => o.l > 95); if (away.length && r() < 0.8) tie(i, away[Math.floor(r() * away.length)].j);
  }
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } yield; // weak machines draw the first part of them: it has to be everywhere
  // neighbours run together: each thread knows the foot of its strand, each strand its cable
  const herd = function* (all: Vec3[], n: number): Work<{ feet: Vec3[]; of: number[] }> {
    const feet = Array.from({ length: Math.min(n, all.length) }, (_, i) => all[Math.floor((i * all.length) / n)]), of = all.map(() => 0);
    for (let go = 0; go < 9; go++) { yield; all.forEach((p, i) => { let best = 1e9; feet.forEach((c, j) => { const d = Math.hypot(p[0] - c[0], (p[2] - c[2]) * 0.6); if (d < best) { best = d; of[i] = j; } }); }); feet.forEach((c, j) => { const own = all.filter((_, i) => of[i] === j); if (own.length) feet[j] = c.map((_, k) => own.reduce((s, p) => s + p[k], 0) / own.length) as Vec3; }); }
    return { feet, of };
  };
  // the first ones to go are well in sight, on every shape of screen: beside the two houses that stand before the lens, and then high in the free sky, not too near to each other
  const views = SEEN.map(({ aspect, city, sky }) => ({ cam: camera(BEATS, { story: CALL, since: TEN, beat: CALL, pointer: [0, 0] }, aspect), aspect, city, sky, up: lerp(NEAR_APEX, APEX_UP, clamp((1.15 - aspect) / 0.65, 0, 1)) }));
  const slack = (t: Inst, v: (typeof views)[number]): number => { const d = t.size as Vec3, [x0, x1, y0, y1] = v.city; let k = 0; for (const u of [0, 0.25, 0.5, 0.75, 1]) { const q = project(v.cam, add(t.pos, [d[0] * u, d[1] * u - t.own![1] * 4 * u * (1 - u), d[2] * u]), v.aspect); if (q[2] > 0 && q[0] > x0 && q[0] < x1 && q[1] > y0 && q[1] < y1) k++; } return k / 5; };
  const risen = (t: Inst, v: (typeof views)[number]): number => { const p = project(v.cam, t.pos, v.aspect), q = project(v.cam, [0, v.up, 0], v.aspect), k = (v.sky[0] - p[1]) / (q[1] - p[1]), x = lerp(p[0], q[0], k); return p[2] > 0 && k > 0 && k < 1 && v.sky.slice(1).some((_, i, l) => i % 2 === 0 && x > l[i] && x < l[i + 1]) ? x : NaN; }; // where it crosses the free sky
  const marks: { t: Inst; x: number[]; k: number[] }[] = []; for (const [i, t] of list.entries()) { if (i % 60 === 0) yield; const k = views.map((v) => slack(t, v)); if (k.some((x) => x > 0.5)) marks.push({ t, x: views.map((v) => risen(t, v)), k }); }
  const first: Inst[] = [], taken: number[][] = views.map(() => []);
  for (const v of [0, 1, 2, 0, 2, 1, 0, 2, 1, 0]) {
    let best: (typeof marks)[number] | null = null, most = -1; for (const m of marks) { if (first.includes(m.t) || Number.isNaN(m.x[v])) continue; const k = m.k[v] + 1.6 * Math.min(1, ...taken[v].map((x) => Math.abs(x - m.x[v]) / 0.16)) + 0.3 * m.x.filter((x) => !Number.isNaN(x)).length; if (k > most) { most = k; best = m; } }
    if (best) { first.push(best.t); best.x.forEach((x, i) => { if (!Number.isNaN(x)) taken[i].push(x); }); }
  }
  first.forEach((t, i) => { t.own![0] = RELEASES[i]; t.own![2] %= 1; t.own![3] = APPEAR + r() * 0.9; list.splice(list.indexOf(t), 1); list.unshift(t); });
  // in 2060 the world hangs on them. Those of the houses next to yours become the one cord with the bead; the others go to the cities, a few to each: who stands on the left goes to the left
  const stay = list.filter((t) => t.own![2] < 1.5), here = (t: Inst): number => Math.hypot(t.pos[0] - HERE[0], t.pos[2] - HERE[1]), cord = stay.filter((t) => t.pos[2] < 150).sort((x, y) => here(x) - here(y)).slice(0, CORD), rest = stay.filter((t) => !cord.includes(t)), round = (x: number, z: number): number => Math.atan2(x, z);
  const strands = yield* herd(cord.map((t) => t.pos), STRANDS), cables = yield* herd(strands.feet, CABLES), phase = cables.feet.map(() => r());
  cord.forEach((t, i) => { const j = strands.of[i], k = cables.of[j], c = strands.feet[j], d = cables.feet[k]; t.rot = [c[0], c[1], c[2], phase[k]]; t.tint = [d[0], d[2], 0]; });
  const towns: { d: Vec3; r: number; ends: number; hook: [number, number] }[] = [];
  for (const c of CITIES) { const l = apart(c.d, POLE); if (l < CAPITAL + c.r * 0.6 || (dot(c.d, FRONT) < 0.05 && l > 2300)) continue; const h = hookFor(c.d); if (h) towns.push({ d: c.d, r: c.r, ends: ends(c.d), hook: h }); }
  for (let i = 0; i < 9; i++) { const w = Math.PI + (i - 4) * 0.36, a = 0.30 + 0.08 * (i % 2), d: Vec3 = [Math.sin(w) * Math.sin(a), Math.cos(a), Math.cos(w) * Math.sin(a)], h = hookFor(d); if (h) towns.push({ d, r: 40, ends: DUSK[1] - 0.75 + 0.05 * i, hook: h }); } // and some from the far side of the capital
  towns.sort((x, y) => round(x.d[0], x.d[2]) - round(y.d[0], y.d[2])); rest.sort((x, y) => round(x.pos[0], x.pos[2]) - round(y.pos[0], y.pos[2]));
  rest.forEach((t, i) => { const c = towns[Math.min(towns.length - 1, Math.floor((i * towns.length) / rest.length))], w = r() * 6.2832, l = (c.r * 0.42 * Math.sqrt(r())) / R, d = norm(add(c.d, [Math.cos(w) * l, 0, Math.sin(w) * l])); t.seed = c.hook[0] % 1 < 0 ? (c.hook[0] % 1) + 1 : c.hook[0] % 1; t.rot = [d[0], d[1], d[2], 2 + r() * 0.98]; t.tint = [c.ends + r() * 0.12, c.hook[0] + (r() - 0.5) * 36, c.hook[1] + (r() - 0.5) * 36]; });
  for (const t of list) if (!t.rot) { t.rot = [0, 0, 0, 0]; t.tint = [0, 0, 0]; }
  const batch = stage.batch('threads', net.mesh(stage.gl), list, { rise: 'none', crooked: 0, cast: false, act: ACT, when: (f) => f.beat >= CALL && f.beat <= PLANET && clock(f) > APPEAR });
  return { batch, update(f) { const low = f.quality === 'low'; batch.boil = clock(f); batch.crooked = (Math.min(4095, f.height) + 4096 * Math.round(turnOf(f) * 2048)) * 1e-10; batch.count = Math.min(list.length, low ? 900 : f.quality === 'medium' ? 1700 : 1e9); } }; // crooked: here only the height of the picture in pixels and how far the planet has turned, so small that they bend nothing
}
