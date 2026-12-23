/**
 * Your mother: a flat puppet of tracing paper, 1.52 m, bent by fifteen degrees, a small knot of hair. The light comes
 * through her. She has two sheets: her back, as we see her at her window, with the ribs in pencil and the grey print of a thumb in one lung,
 * and her front, for when she turns to us and for 2048. No face on either.
 * Her own metres: feet at y = 0, flat in x and y; what we see of a sheet is its +z side.
 */
import { Stuff, type Batch, type Inst, type Stage } from '../../contracts';
import { Paper, type Colour } from '../../kit/paper';
import { add, clamp, len, mad, mix3, mul, norm, qmul, qrot, quat, rng, smooth, sub, type Quat, type Vec3 } from '../../math';
import { across, curve, hanging, pencil, steps, weave, type Knot, type P2 } from './sheet';
import { STROKES } from './times';

/** Joints, and the middle of the shadow in her lung. */
export const HIP: P2 = [0.02, 0.8], NECK: P2 = [0.142, 1.276], SHOULDER: { left: P2; right: P2 } = { left: [-0.083, 1.172], right: [0.226, 1.164] }, SHADOW: P2 = [0.142, 1.06];
/** The same joints on the sheet that faces us: she is bent towards us, so her head sits low in front of her shoulders. */
const MIDDLE = 0.05, FACE: { neck: P2; left: P2; right: P2; ear: [number, number] } = { neck: [MIDDLE, 1.215], left: [MIDDLE - 0.142, 1.156], right: [MIDDLE + 0.142, 1.156], ear: [0.106, 0.094] };
const UPPER = 0.215, FORE = 0.2, PALM = 0.045, LEAN = 0.24;
export const EAR: Vec3 = [0.284, 1.352, 0];
/** A single sheet lets all the light through, two sheets less, three little. */
const TRACING = '#efe7d6', TWO = 0.86, THREE = 0.7, SOFT: Vec3 = [0.36, 0.325, 0.28], SPINE = (y: number): number => 0.05 + (y - 1.08) * 0.24 + 0.35 * Math.max(0, y - 1.1) ** 2;
/** Nothing cut from a roll lies perfectly flat. */
const lie = (x: number, y: number): number => -0.28 * (x - 0.02 - (y - 0.8) * 0.2) ** 2;

/** The five strokes of the eraser over the shadow: from, to (relative to its middle). */
const TILT = 0.45, zig = (k: number): [P2, P2] => { const s = k % 2 ? -1 : 1, at = (x: number, y: number): P2 => [x * Math.cos(TILT) - y * Math.sin(TILT), x * Math.sin(TILT) + y * Math.cos(TILT)]; return [at(-0.05 * s, 0.05 - k * 0.0235), at(0.05 * s, 0.038 - k * 0.0235)]; };
/** Where the eraser is, done seconds after the click, and how hard it is pressed. */
export function rubber(done: number): { at: P2; press: number; way: number } {
  const k = clamp(Math.floor((done - STROKES.from[0]) / 0.32), 0, 4), [a, b] = zig(k), u = smooth(0, STROKES.long, done - STROKES.from[k]);
  return { at: [SHADOW[0] + a[0] + (b[0] - a[0]) * u, SHADOW[1] + a[1] + (b[1] - a[1]) * u], press: u < 1 ? 1 : 0, way: k % 2 ? -1 : 1 };
}
const v2 = (q: P2): string => `vec2(${q[0].toFixed(5)}, ${q[1].toFixed(5)})`;
const RUBBED = `
const vec2 STROKE[10] = vec2[10](${[0, 1, 2, 3, 4].flatMap(zig).map(v2).join(', ')});
float grain(vec2 q) { return hash1(floor(q.x * 420.0) * 1.7 + floor(q.y * 420.0) * 91.3); }
/** How far the place q of her chest has been rubbed clean, s seconds after the click. */
float rubbed(vec2 q, float s) {
  float r = 0.0; q -= ${v2(SHADOW)};
  for (int k = 0; k < 5; k++) {
    float u = clamp((s - ${STROKES.from[0].toFixed(2)} - float(k) * 0.32) / ${STROKES.long.toFixed(2)}, 0.0, 1.0); if (u <= 0.0) break; u = u * u * (3.0 - 2.0 * u);
    vec2 a = STROKE[k * 2], e = (STROKE[k * 2 + 1] - a) * u, d = q - a; float h = clamp(dot(d, e) / max(dot(e, e), 1e-7), 0.0, 1.0);
    r = max(r, 1.0 - smoothstep(0.0150, 0.0215, length(d - e * h) + (grain(q) - 0.5) * 0.006));
  }
  return r;
}`;
/**
 * i_own: x = which piece (0 her back, 1 its head, 2 upper arm, 3 forearm, 4 her front, 5 its head), y = lean, z = seconds since the click, w = light that comes through the
 * clean place; w < 0: the year is 2048, nothing is drawn on her any more. Before the click z = -1 - how much of her is still dress and skin: 1 = nobody can look inside, 0 = tracing paper.
 * Marks in a_uv.z: -1 the paper over the shadow, -2 the print, -3 and -4 pencil, -5 a hand: whatever it holds stands between it and the light, so it has a little of its own; -6 bones.
 */
const ACT = (`${RUBBED}
void act(inout vec3 p, inout vec3 n, inout One i) {
  if (floor(a_part / 32.0 + 0.01) != i.own.x) { p = vec3(0.0); return; }
  float mark = a_uv.z, cloth = clamp(-1.0 - i.own.z, 0.0, 1.0); if (mark < -4.5 && mark > -5.5) { i.glow += 0.2; i.tint = mix(i.tint, vec3(1.0, 0.92, 0.82), 0.8); } if (i.own.w < 0.0) { if (mark < -1.5) p = vec3(0.0); }
  else if (mark < -5.5) { float y = a_pos.y, x = abs(a_pos.x - 0.05 - (y - 1.08) * 0.24); p.z -= 1.0 - cloth < 0.04 + clamp((1.262 - y) * 1.45 + x * 2.3, 0.0, 0.94) ? 0.0055 : 0.0; } // drawn from the spine outwards, from the neck down; what is not there yet lies right behind the sheet, farther back it would throw a shadow on it
  else if (mark < -0.5 && mark > -2.5) {
    vec2 q = a_pos.xy; if (i.own.x > 3.5) q.x = %s - q.x; float g = grain(q * 1.3 + 5.0); vec2 d = (q - ${v2(SHADOW)}) * mat2(0.94, -0.34, 0.34, 0.94) / vec2(0.049, 0.064); float rub = i.own.x > 3.5 ? exp(-dot(d, d) * 0.95) * 0.62 : rubbed(q, i.own.z);
    if (mark < -1.5) p.z -= rub > 0.35 || cloth > 0.04 + 0.4 * g ? 0.0075 : 0.0;
    else { rub = max(rub, smoothstep(0.02, 0.45, cloth)); float dust = i.own.x > 3.5 ? 0.0 : exp(-dot(d, d) * 1.1) * (1.0 - rub); i.tint *= mix(vec3(1.0), vec3(0.34, 0.32, 0.36), min(dust * (0.85 + 0.45 * g), 1.0)); i.tint *= mix(vec3(1.0), vec3(1.03, 1.05, 1.06) * (0.93 + 0.14 * g), rub); i.glow += rub * i.own.w * (0.86 + 0.28 * g); }
  }
  if (i.own.x < 0.5 || i.own.x > 3.5 && i.own.x < 4.5) { float a = i.own.y * smoothstep(0.70, 1.04, a_pos.y), c = cos(a), s = sin(a); vec2 h = ${v2(HIP)}, d = a_pos.xy - h; p.xy = (h + vec2(d.x * c - d.y * s, d.x * s + d.y * c)) * i.size.xy; }
  if (cloth > 0.0) i.glow += 0.045 * cloth * smoothstep(0.96, 0.8, a_pos.y) * step(abs(i.own.x), 0.5); n.x *= sign(i.size.x); // her skirt, below the light of the window
}`).replace('%s', (2 * MIDDLE).toFixed(3));

/** What light makes of one sheet: most of it comes through in the middle, less towards the edges, less where the wall stands behind her. */
const GLOW = (x: number, y: number): number => 1 - 0.2 * smooth(0.05, 0.2, Math.abs(x - 0.03 - (y - 0.95) * 0.24)) - 0.2 * smooth(1.02, 0.84, y);
function body(p: Paper): void {
  const r = rng(31), left = across(curve([[-0.245, 0.1], [-0.234, 0.3], [-0.195, 0.6], [-0.156, 0.82], [-0.138, 0.93], [-0.152, 1.05], [-0.142, 1.152], [-0.098, 1.232], [-0.01, 1.288], [0.082, 1.306]], 8)), right = across(curve([[0.285, 0.1], [0.274, 0.3], [0.238, 0.6], [0.204, 0.82], [0.196, 0.93], [0.236, 1.03], [0.268, 1.13], [0.268, 1.19], [0.226, 1.24], [0.2, 1.306]], 8));
  const lead = (l: P2[], o: Partial<Parameters<typeof pencil>[2]> = {}): void => pencil(p, l, { r, lie, mark: -3, ink: SOFT, ...o });
  p.ink(TRACING, Stuff.Tracing); weave(p, { rows: [...steps(0.1, 0.86, 24).slice(0, -1), ...steps(0.86, 1.306, 72)], cols: 46, left, right, lie, tone: (x, y) => GLOW(x, y) * (y < 0.903 ? TWO : 1) });
  weave(p, { rows: steps(SHADOW[1] - 0.082, SHADOW[1] + 0.082, 62), cols: 58, left: () => SHADOW[0] - 0.075, right: () => SHADOW[0] + 0.075, lie: (x, y) => lie(x, y) + 0.0009, rim: false, tone: GLOW, mark: -1 });
  // the spine and nine pairs of ribs: where there is bone, less light comes through; a fine line runs along it
  for (let y = 0.912; y < 1.262; y += 0.0232) {
    const x = SPINE(y), w = 0.0118; lead([[x - w, y], [x + w, y + 0.002]], { wide: 0.0135, dark: 0.2, gap: 0, ends: 0, wander: 0.0004, cell: 0.004, up: 0.0017, mark: -6 });
    lead([[x - w, y + 0.0066], [x, y + 0.005], [x + w, y + 0.0078]], { wide: 0.0026, dark: 0.62, gap: 0.05, mark: -6 }); lead([[x - w, y - 0.006], [x + w, y - 0.0048]], { wide: 0.002, dark: 0.4, gap: 0.15, mark: -6 });
  }
  [0.082, 0.126, 0.158, 0.178, 0.186, 0.18, 0.164, 0.14, 0.106].forEach((w, k) => {
    for (const s of [-1, 1]) {
      const y0 = 1.214 - k * 0.0334, x0 = SPINE(y0), reach = w * (s < 0 ? 1.02 : 0.98), drop = 0.05 + k * 0.0078, end = 1.8 - k * 0.05;
      const rib = (up: number, from: number, to = end): P2[] => steps(from, to, 24).map((a): P2 => [x0 + s * (0.014 + (reach - 0.014 + up * 0.35) * Math.sin(a)), y0 + up * (1 - 0.25 * a) + 0.013 * Math.sin(a * 1.7) - drop * (1 - Math.cos(a))]);
      lead(rib(0, 0.02), { wide: 0.0128, dark: 0.2, gap: 0, ends: 0.1, wander: 0.0008, up: 0.0016, mark: -6 }); lead(rib(0.0058, 0.04, end - 0.05), { wide: 0.0031, dark: 0.72, gap: 0.05, ends: 0.14, mark: -6 }); lead(rib(-0.0062, 0.16, end - 0.12), { wide: 0.0022, dark: 0.42, gap: 0.16, mark: -6 });
    }
  });
  // what the hand drew before the scissors came: her outline, a little inside the cut; a collar; the band of her apron
  for (const [side, s] of [[left, 1], [right, -1]] as const) lead(steps(0.83, 1.29, 60).map((y): P2 => [side(y) + s * 0.006, y]), { wide: 0.0032, dark: 0.55, gap: 0.14, wander: 0.0012 });
  lead(curve([[0.004, 1.275], [0.075, 1.262], [0.15, 1.256], [0.214, 1.262]], 10), { wide: 0.0036, dark: 0.66 }); lead(curve([[-0.022, 1.264], [0.07, 1.244], [0.15, 1.238], [0.226, 1.238]], 10), { wide: 0.0026, dark: 0.45, gap: 0.15 });
  lead(curve([[-0.142, 0.904], [0.03, 0.895], [0.197, 0.905]], 10), { wide: 0.0036, dark: 0.6, gap: 0.1 }); lead(curve([[-0.146, 0.872], [0.03, 0.862], [0.2, 0.872]], 10), { wide: 0.0026, dark: 0.42, gap: 0.2 });
  // the print of a thumb: whorls round a middle that is not quite the middle
  const cs = Math.cos(-0.35), sn = Math.sin(-0.35);
  for (let k = 0; k < 9; k++) {
    const q = (k + 0.55) / 9, off = 0.012 * (1 - q), open = k > 5 ? 0.5 + r() * 0.5 : 0, from = k > 5 ? -1.1 + r() * 0.4 : r() * 6.28;
    lead(steps(from, from + 6.28 - open, 40).map((a): P2 => { const m = 1 + 0.07 * Math.sin(a * 2 + 0.6) + 0.05 * Math.sin(a * 3 + k * 0.35), x = 0.041 * q * Math.cos(a) * m, y = 0.054 * q * Math.sin(a) * m - off; return [SHADOW[0] + x * cs - y * sn, SHADOW[1] + x * sn + y * cs]; }), { wide: 0.0042, dark: k > 6 ? 0.5 : 0.72, gap: k > 6 ? 0.34 : 0.13, ends: 0.05, cell: 0.0026, up: 0.0032, mark: -2, wander: 0.0008, ink: [0.33, 0.32, 0.325], paper: [0.72, 0.70, 0.67] });
  }
}

function head(p: Paper): void {
  const r = rng(77), cx = 0.198 - NECK[0], cy = 1.368 - NECK[1], a = 0.099, b = 0.113, wide = (y: number, g = 0): number => (a + g) * Math.sqrt(Math.max(0, 1 - ((y - cy) / (b + g)) ** 2));
  const rows = (g: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => cy - (b + g) * Math.cos((Math.PI * i) / n));
  p.ink(TRACING, Stuff.Tracing); weave(p, { rows: rows(0, 30), cols: 18, left: (y) => cx - wide(y), right: (y) => cx + wide(y), tone: () => 0.95 });
  // hair, combed back round the head into a small knot
  const line = across(curve([[0.026, -0.018], [0.058, 0.022], [0.094, 0.052], [0.107, 0.088], [0.117, 0.125], [0.141, 0.163], [0.144, 0.215]], 6)), z = 0.0036, A = 2.66, knot: P2 = [cx + Math.cos(A) * a * 1.22, cy + Math.sin(A) * b * 1.18], kr = 0.044;
  weave(p, { rows: rows(0.005, 30).slice(1), cols: 20, left: (y) => cx - wide(y, 0.005), right: (y) => Math.max(cx - wide(y, 0.005) + 0.002, Math.min(line(y), cx + wide(y, 0.005))), lie: () => z, tone: () => THREE });
  for (let i = 0; i < 27; i++) { // from the brow over the crown, from the temple across, from the nape upwards
    const t = (i + r() * 0.6) / 26.6, y0 = 0.196 - t * 0.208, x0 = Math.min(line(y0), cx + wide(y0, 0.002)) - 0.002, aim = 0.9 - t * 2.1, e: P2 = [knot[0] + Math.cos(aim) * kr * 0.55, knot[1] + Math.sin(aim) * kr * 0.55], d: P2 = [e[0] - x0, e[1] - y0], l = Math.hypot(...d), bow = 0.034 - 0.074 * t + 0.01 * Math.sin(i * 2.3);
    pencil(p, steps(0, 1, 18).map((u): P2 => { const k = 4 * u * (1 - u) * bow; return [x0 + d[0] * u + (d[1] / l) * k, y0 + d[1] * u - (d[0] / l) * k]; }), { r, lie: () => z, wide: 0.0025 + r() * 0.0016, dark: 0.42 + r() * 0.34, gap: 0.09, mark: -3, wander: 0.001, ink: SOFT });
  }
  pencil(p, steps(-0.012, 0.185, 30).map((y): P2 => [Math.min(line(y), cx + wide(y, 0.003)) + Math.sin(y * 160) * 0.0012, y]), { r, lie: () => z, wide: 0.0034, dark: 0.6, mark: -3, ink: SOFT });
  p.ink(TRACING, Stuff.Tracing).put([0, 0, 0.0084], [0, 0, 0], () => weave(p, { rows: Array.from({ length: 19 }, (_, i) => knot[1] - kr * Math.cos((Math.PI * i) / 18)), cols: 12, left: (y) => knot[0] - Math.sqrt(Math.max(0, kr * kr - (y - knot[1]) ** 2)), right: (y) => knot[0] + Math.sqrt(Math.max(0, kr * kr - (y - knot[1]) ** 2)), tone: () => 0.62 }));
  for (let i = 0; i < 9; i++) { const q = 0.16 + i * 0.094, w0 = r() * 6.28, w1 = w0 + 3 + r() * 2.4; pencil(p, steps(w0, w1, 26).map((w): P2 => [knot[0] + Math.cos(w) * kr * q * (1 + 0.07 * Math.sin(w * 2 + 1)) + 0.004 * (1 - q), knot[1] + Math.sin(w) * kr * q * (1 - 0.05 * Math.sin(w * 2))]), { r, lie: () => 0.0089, wide: 0.003, dark: 0.5 + r() * 0.25, gap: 0.08, mark: -3, ink: SOFT }); }
  for (const [x, y, u, v] of [[-0.052, 0.02, -0.074, -0.006], [0.018, -0.012, 0.012, -0.036], [0.075, 0.205, 0.105, 0.222]] as const) pencil(p, curve([[x, y], [(x + u) / 2 - 0.006, (y + v) / 2 - 0.002], [u, v]], 8), { r, lie: () => z, wide: 0.0022, dark: 0.5, mark: -3, ends: 0.4, ink: SOFT }); // what would not stay in the knot
  pencil(p, steps(-0.9, 1.9, 24).map((w): P2 => [cx + Math.cos(w) * (a - 0.006), cy + Math.sin(w) * (b - 0.006)]), { r, wide: 0.0036, dark: 0.5, gap: 0.2, mark: -3 }); // the cheek
}
/** Half the width of her front at the height y. */
const HALF = across(curve([[0.232, 0.1], [0.22, 0.3], [0.188, 0.6], [0.158, 0.82], [0.147, 0.9], [0.16, 1.0], [0.176, 1.08], [0.18, 1.135], [0.158, 1.19], [0.11, 1.232], [0.03, 1.256]], 8));
/** Tracing paper lets the light through (2031); behind her lit window everything is painted light (2048). */
interface Look { hair: Vec3; base: Colour; dress: Colour; sleeve: Colour; hand: Colour; stuff: Stuff; ink: Vec3; paper: Vec3; light: (x: number, y: number) => number; shawl: boolean }
const PAPER: Look = { hair: [0.69, 0.66, 0.57], base: TRACING, dress: TRACING, sleeve: TRACING, hand: [0.9, 0.84, 0.72], stuff: Stuff.Tracing, ink: SOFT, paper: [0.9, 0.86, 0.78], light: () => 1, shawl: false };
const PAINTED: Look = { hair: [0.97, 0.95, 0.92], base: [1, 0.8, 0.62], dress: [0.82, 0.47, 0.5], sleeve: [0.88, 0.54, 0.56], hand: [1, 0.78, 0.6], stuff: Stuff.Light, ink: [0.42, 0.27, 0.16], paper: [0.96, 0.82, 0.6], light: (x, y) => 0.62 + 0.38 * smooth(0.85, 1.35, y + 0.35 * x), shawl: true };
function front(p: Paper, k: Look): void {
  const r = rng(63), round = (x: number, y: number): number => -0.4 * (x - MIDDLE) ** 2 - 0.02 * Math.max(0, y - 1.12), c = MIDDLE, lead = (l: P2[], o: Partial<Parameters<typeof pencil>[2]> = {}): void => pencil(p, l, { r, lie: round, mark: -4, ink: k.ink, paper: k.paper, stuff: k.stuff === Stuff.Light ? Stuff.Light : undefined, ...o });
  const tone = (x: number, y: number): number => (1 - 0.2 * smooth(0.06, 0.18, Math.abs(x - c)) - 0.2 * smooth(1.0, 0.82, y)) * (y < 0.893 ? TWO : 1) * k.light(x, y);
  p.ink(k.dress, k.stuff); weave(p, { rows: [...steps(0.1, 0.86, 18).slice(0, -1), ...steps(0.86, 1.256, 44)], cols: 30, left: (y) => c - HALF(y), right: (y) => c + HALF(y), lie: round, tone });
  if (!k.shawl) { // the place that was rubbed clean shines through
    weave(p, { rows: steps(SHADOW[1] - 0.082, SHADOW[1] + 0.082, 40), cols: 38, left: () => 2 * c - SHADOW[0] - 0.075, right: () => 2 * c - SHADOW[0] + 0.075, lie: (x, y) => round(x, y) + 0.0009, rim: false, tone, mark: -1 });
  }
  for (const s of [-1, 1]) lead(steps(0.83, 1.245, 50).map((y): P2 => [c + s * (HALF(y) - 0.006), y]), { wide: 0.0034, dark: 0.55, gap: 0.14, wander: 0.0012 });
  lead(curve([[c - 0.144, 0.9], [c, 0.892], [c + 0.144, 0.901]], 10), { wide: 0.0038, dark: 0.6, gap: 0.1 }); lead(curve([[c - 0.147, 0.87], [c, 0.861], [c + 0.147, 0.871]], 10), { wide: 0.0026, dark: 0.42, gap: 0.2 });
  if (k.shawl) { // a crocheted shawl, crossed over her chest
    for (const s of [1, -1]) {
      const edge = curve([[s * 0.03, 1.252], [s * 0.11, 1.236], [s * 0.166, 1.186], [s * 0.196, 1.12], [s * 0.2, 1.02], [s * 0.168, 0.93]], 8), inner = curve([[s * 0.03, 1.252], [s * 0.012, 1.2], [-s * 0.02, 1.13], [-s * 0.05, 1.05], [-s * 0.075, 0.97], [-s * 0.09, 0.9]], 8), n = edge.length, z = s > 0 ? 0.006 : 0.0095, at = (u: number, v: number): P2 => { const i = Math.min(n - 1, Math.round(u * (n - 1))), a = inner[i], b = edge[i]; return [c + a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v]; };
      for (let i = 0; i < 30; i++) for (let j = 0; j < 12; j++) { const q = [at(i / 30, j / 12), at((i + 1) / 30, j / 12), at((i + 1) / 30, (j + 1) / 12), at(i / 30, (j + 1) / 12)], m = q[0], l = (0.66 + 0.025 * ((i + j) % 2) - (j < 1 || j > 10 || i > 27 ? 0.16 : 0)) * k.light(m[0], m[1]); p.ink([l * 1.16, l * 0.74, l * 0.76], k.stuff); const v = (s > 0 ? q : [...q].reverse()).map((g) => p['vert']([g[0], g[1], round(g[0], g[1]) + z], [0, 0, 1], 0, g[0], g[1], -4, -4)); p['idx'].push(v[0], v[2], v[1], v[0], v[3], v[2]); }
      for (const v of [0.02, 0.98]) lead(steps(0, 1, 30).map((u) => at(u, v)), { up: z + 0.002, wide: 0.004, dark: 0.6, gap: 0.04 });
    }
  } else { // a round collar, a row of buttons
    for (const s of [-1, 1]) lead(curve([[c + s * 0.004, 1.17], [c + s * 0.045, 1.158], [c + s * 0.088, 1.184], [c + s * 0.104, 1.226]], 8), { wide: 0.0036, dark: 0.62 });
    lead([[c + 0.004, 1.168], [c + 0.006, 0.9]], { wide: 0.0026, dark: 0.42, gap: 0.12 }); for (const y of [1.12, 1.045, 0.97]) lead(steps(0, 6.5, 14).map((a): P2 => [c - 0.012 + Math.cos(a) * 0.0075, y + Math.sin(a) * 0.0075]), { wide: 0.0032, dark: 0.7, gap: 0, ends: 0, cell: 0.003 });
  }
}
/** Her head from the front, low between her shoulders; hair parted in the middle, the knot behind. Origin: the neck. */
function face(p: Paper, k: Look): void {
  const r = rng(78), cy = 0.106, a = 0.094, b = 0.112, w = (y: number, g = 0): number => (a + g) * Math.sqrt(Math.max(0, 1 - ((y - cy) / (b + g)) ** 2)) * (1 - 0.1 * clamp((cy - y) / b, 0, 1)), rows = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => cy - b * Math.cos((Math.PI * i) / n)), lit = (y: number): number => k.light(0, 1.2 + y);
  const lead = (l: P2[], z: number, o: Partial<Parameters<typeof pencil>[2]> = {}): void => pencil(p, l, { r, lie: () => z, mark: -4, ink: k.ink, paper: k.paper, stuff: k.stuff === Stuff.Light ? Stuff.Light : undefined, wide: 0.003, dark: 0.55, gap: 0.08, ...o });
  // the knot, first, for it is behind
  const kr = 0.045, ky = cy + b + 0.02, kx = -0.008; p.ink(k.hair, k.stuff).put([0, 0, -0.006], [0, 0, 0], () => weave(p, { rows: Array.from({ length: 19 }, (_, i) => ky - kr * Math.cos((Math.PI * i) / 18)), cols: 12, left: (y) => kx - Math.sqrt(Math.max(0, kr * kr - (y - ky) ** 2)), right: (y) => kx + Math.sqrt(Math.max(0, kr * kr - (y - ky) ** 2)), tone: (_, y) => 0.93 * lit(y) }));
  for (let i = 0; i < 8; i++) { const q = 0.2 + i * 0.1, w0 = r() * 6.28; lead(steps(w0, w0 + 3 + r() * 2.2, 24).map((t): P2 => [kx + Math.cos(t) * kr * q, ky + Math.sin(t) * kr * q * 0.96]), -0.0055); }
  p.ink(k.base, k.stuff); weave(p, { rows: rows(30), cols: 20, left: (y) => -w(y), right: (y) => w(y), lie: (x) => -0.9 * x * x, tone: (x, y) => (k.shawl ? 0.98 : 0.86) * (1 - 0.13 * smooth(0.05, 0.095, Math.abs(x))) * lit(y) });
  for (const s of [-1, 1]) { // hair: from the parting over the temple to behind the ear
    const out = (u: number): P2 => { const t = Math.PI * (0.5 - 0.6 * u); return [s * (a + 0.008) * Math.cos(t), cy + (b + 0.008) * Math.sin(t)]; }, low = curve([[0, cy + 0.07], [s * 0.034, cy + 0.056], [s * 0.066, cy + 0.028], [s * 0.084, cy - 0.006], [s * 0.093, cy - 0.034]], 8), inn = (u: number): P2 => low[Math.round(u * (low.length - 1))], z = 0.0032, at = (u: number, v: number): P2 => { const g = inn(u), h = out(u); return [g[0] + (h[0] - g[0]) * v, g[1] + (h[1] - g[1]) * v]; };
    for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) { const q = [at(i / 16, j / 5), at((i + 1) / 16, j / 5), at((i + 1) / 16, (j + 1) / 5), at(i / 16, (j + 1) / 5)], t = lit(q[0][1]); p.ink([k.hair[0] * t, k.hair[1] * t, k.hair[2] * t], k.stuff); const v = (s > 0 ? q : [...q].reverse()).map((g) => p['vert']([g[0], g[1], -0.9 * g[0] * g[0] + z], [0, 0, 1], 0, g[0], g[1], -4, -4)); p['idx'].push(v[0], v[1], v[2], v[0], v[2], v[3]); }
    for (let i = 0; i < 8; i++) lead(steps(0.03, 0.97, 18).map((u) => at(u, 0.04 + i * 0.13 + 0.03 * Math.sin(u * 3 + i))), 0, { up: 0.0052, lie: (x) => -0.9 * x * x, wide: 0.0026 + r() * 0.0012, dark: 0.4 + r() * 0.3, gap: 0.07 });
  }
  lead([[0, cy + 0.071], [0.001, cy + b + 0.006]], 0.0056, { dark: 0.7, wide: 0.0034 }); lead(steps(-2.5, -0.64, 26).map((t): P2 => [Math.cos(t) * (w(cy + b * Math.sin(t)) / Math.max(0.2, Math.cos(Math.asin(Math.sin(t))))) * 0.955, cy + Math.sin(t) * (b - 0.006)]), 0, { lie: (x) => -0.9 * x * x, dark: 0.5, gap: 0.2 }); // parting; chin
}
/** A strip with round ends that hangs from the joint. */
function strip(p: Paper, l: number, w0: number, w1: number, tone: number, n = 16): void {
  const w = (y: number): number => { if (y > 0) return w0 * Math.sqrt(Math.max(0, 1 - (y / w0) ** 2)); if (y < -l) return w1 * Math.sqrt(Math.max(0, 1 - ((y + l) / w1) ** 2)); return w0 + ((w1 - w0) * -y) / l; };
  const cap = (r: number, k: number): number[] => Array.from({ length: 7 }, (_, i) => r * Math.sin((k * i * Math.PI) / 12));
  weave(p, { rows: [...cap(w1, -1).reverse().map((y) => y - l), ...steps(-l, 0, n).slice(1), ...cap(w0, 1).slice(1)], cols: 8, left: (y) => -w(y), right: (y) => w(y), lie: (x) => -0.5 * x * x, tone: () => tone });
}
/** A brass fastener: a round head, a smaller one on top of it. */
const PIN = (p: Paper, x: number, y: number, z: number, r = 0.0125): void => { const ring = (k: number): P2[] => Array.from({ length: 16 }, (_, i): P2 => [Math.cos((i / 16) * 6.2832) * r * k, Math.sin((i / 16) * 6.2832) * r * k]); p.ink('#c89a48', Stuff.Card).put([x, y, z + 0.0015], [0, 0, 0], (q) => q.cut(ring(1), 0.003)).ink('#e2bb6c', Stuff.Card).put([x, y, z + 0.004], [0, 0, 0], (q) => q.cut(ring(0.6), 0.002)); };
function upper(p: Paper, k = PAPER): void { const r = rng(5), stuff = k.shawl ? Stuff.Light : undefined; p.ink(k.sleeve, k.stuff); strip(p, UPPER, 0.044, 0.037, k.shawl ? 0.8 : TWO); for (const s of [-1, 1]) pencil(p, [[s * 0.036, -0.01], [s * 0.032, -UPPER]], { r, wide: 0.0034, dark: 0.42, gap: 0.2, mark: -4, ink: k.ink, paper: k.paper, stuff }); }
function fore(p: Paper, k = PAPER): void {
  const r = rng(9), y = -FORE, o = { r, mark: -4, ink: k.ink, paper: k.paper, stuff: k.shawl ? Stuff.Light : undefined }; p.ink(k.sleeve, k.stuff); strip(p, FORE, 0.036, 0.026, k.shawl ? 1 : TWO); for (const s of [-1, 1]) pencil(p, [[s * 0.029, -0.01], [s * 0.021, -FORE]], { ...o, wide: 0.0032, dark: 0.42, gap: 0.2 });
  // a mitten: palm, four fingers in one, a thumb
  const hand: Knot[] = [[0.02, y + 0.012, 1], [0.031, y - 0.022], [0.056, y - 0.03], [0.062, y - 0.05], [0.036, y - 0.056], [0.034, y - 0.078], [0.012, y - 0.1], [-0.016, y - 0.096], [-0.033, y - 0.062], [-0.03, y - 0.02], [-0.02, y + 0.012, 1]], at = 0.004;
  const from = p['v'].length; p.ink(k.hand, k.stuff).put([0, 0, at], [0, 0, 0], (q) => q.cut(curve(hand, 6, true), 0.0026)); if (!k.shawl) for (let i = from; i < p['v'].length; i += 14) p['v'][i + 9] = p['v'][i + 10] = -5; PIN(p, 0, 0, 0.003, 0.0105);
  pencil(p, [[-0.027, y + 0.006], [0.027, y + 0.006]], { ...o, wide: 0.005, dark: 0.6, lie: () => at + 0.001 }); pencil(p, curve([[0.002, y - 0.094], [0.004, y - 0.074], [0.001, y - 0.058]], 6), { ...o, wide: 0.0026, dark: 0.45, lie: () => at }); pencil(p, curve(hand, 6, true).map(([u, v]): P2 => [u * 0.94, y - 0.045 + (v - y + 0.045) * 0.95]), { ...o, wide: 0.0032, dark: 0.55, gap: 0.12, ends: 0.02, lie: () => at });
}

export interface Hand { at: Vec3; /** the elbow goes this way */ elbow: Vec3; /** or it rests here, and the sleeves are as long as that takes */ rest?: Vec3; /** the arm hangs behind the body */ behind?: boolean }
/** One pose. All places in the world, or relative to hers when at, k and rot stay out. */
export interface Pose {
  at: Vec3; k?: number; /** about her own upright axis; towards us; mirrored = we see the other side of the sheet */ turn?: number; pitch?: number; /** all of it at once, in place of turn and pitch */ rot?: Quat; mirrored?: boolean; /** the sheet that faces us; the cup is at this ear: -1 left, 1 right of the picture */ front?: -1 | 1;
  lean: number; nod: number; /** the head sinks between the shoulders by so much */ dip?: number; left: Hand; right: Hand; /** see ACT */ since: number; light: number; /** whoever looks at her: her arms are strips, and turn their flat side there */ eyes?: Vec3; glow?: number; /** arms that lie in her own shadow: what still comes through her */ dim?: number; plain?: boolean; seed?: number; tint?: Vec3; /** the light is on somebody else: so much of hers is left, and it is warmer */ shade?: number; /** she wears her dress: 1 = nobody can look inside, 0 = tracing paper */ cloth?: number;
}
/** What she wears, and her head, as long as nobody looks inside. */
const DRESS: Vec3 = [0.76, 0.58, 0.68], SKIN: Vec3 = [0.95, 0.86, 0.78];
export interface Bones { place(p: Vec3): Vec3; neck: Vec3; ear: Vec3; rot: Quat; list: Inst[] }
const X: Vec3 = [1, 0, 0], Y: Vec3 = [0, 1, 0], Z: Vec3 = [0, 0, 1], AXIS = 0.05;

/** Puts her pieces where the pose wants them. */
export function stand(o: Pose): Bones {
  const k = o.k ?? 1, m = o.mirrored ? -1 : 1, rot = o.rot ?? qmul(quat(Y, o.turn ?? 0), quat(X, o.pitch ?? 0)), root = (p: Vec3): Vec3 => add(o.at, mul(qrot(rot, [(p[0] - AXIS) * m, p[1], p[2]]), k)), lean = (p: P2 | Vec3): Vec3 => { const c = Math.cos(o.lean), s = Math.sin(o.lean), x = p[0] - HIP[0], y = p[1] - HIP[1]; return [HIP[0] + x * c - y * s, HIP[1] + x * s + y * c, p[2] ?? 0]; };
  const joint = o.front ? { neck: FACE.neck, left: FACE.left, right: FACE.right, ear: [FACE.ear[0] * o.front, FACE.ear[1]] } : { neck: NECK, left: SHOULDER.left, right: SHOULDER.right, ear: [EAR[0] - NECK[0], EAR[1] - NECK[1]] }, place = (p: Vec3): Vec3 => root(lean(p)), tilt = o.lean + o.nod, neck = add(lean(joint.neck), [0, -(o.dip ?? 0), 0]), ear = ((): Vec3 => { const [x, y] = joint.ear, c = Math.cos(tilt), s = Math.sin(tilt); return root([neck[0] + x * c - y * s, neck[1] + x * s + y * c, 0]); })();
  const flip: Vec3 = [m * k, k, k], glow = o.glow ?? 0, seed = o.seed ?? 0.31, cloth = o.cloth ?? 0, dusk = o.shade ?? 1, worn = (c: Vec3): Vec3 | undefined => { const w = cloth ? mix3([1, 1, 1], c, cloth) : o.tint; return w && dusk < 1 ? [w[0] * dusk, w[1] * dusk ** 1.08, w[2] * dusk ** 1.15] : w; }, tint = worn(DRESS), own = (i: number, a = 0): [number, number, number, number] => [i, a, o.since < 0 ? -1 - cloth : o.since, o.plain ? -1 : o.light], face = qrot(rot, Z), show = (p: Vec3): Vec3 => (o.eyes ? norm(sub(o.eyes, p)) : face);
  const list: Inst[] = [{ pos: root([AXIS, 0, 0]), rot, size: flip, own: own(o.front ? 4 : 0, o.lean), glow, seed, tint }, { pos: root([neck[0], neck[1], o.front ? 0.0075 : 0.004]), rot: qmul(rot, quat(Z, tilt * m)), size: flip, own: own(o.front ? 5 : 1), glow, seed, tint: worn(SKIN) }];
  // the sheet of the body has its origin at her feet, not at her axis
  list[0].pos = root([0, 0, 0]);
  for (const [h, s, z] of [[o.left, joint.left, 0.0055], [o.right, joint.right, 0.0065]] as const) {
    const a = place([s[0], s[1], h.behind ? -0.007 : z]), v = sub(h.at, a), l1 = UPPER * k, l2 = (FORE + PALM) * k, d = clamp(len(v), Math.abs(l1 - l2) + 0.02 * k, l1 + l2 - 0.002 * k), dir = norm(v), c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), out = norm(sub(h.elbow, mul(dir, h.elbow[0] * dir[0] + h.elbow[1] * dir[1] + h.elbow[2] * dir[2])));
    const e = h.rest ?? add(a, mul(add(mul(dir, c), mul(out, Math.sqrt(Math.max(0, 1 - c * c)))), l1)), end = h.rest ? h.at : mad(a, dir, d), side = (l: number, long: number): Vec3 => [h === o.right ? k * m : -k * m, (k * l) / long, k];
    const g = glow + 0.3 * (o.dim ?? 0), c2: Vec3 | undefined = o.dim ? [1 - 0.03 * o.dim, 1 - 0.08 * o.dim, 1 - 0.17 * o.dim] : tint;
    list.push({ pos: a, rot: hanging(sub(e, a), show(a)), size: side(len(sub(e, a)), l1), own: own(2), glow: g, seed, tint: c2 }, { pos: mad(e, show(e), 0.004 * k), rot: hanging(sub(end, e), show(e)), size: side(len(sub(end, e)), l2), own: own(3), glow: g, seed, tint: c2 });
  }
  return { place, neck: root(neck), ear, rot, list };
}
/** How far she is bent in 2031, on top of the way she is cut. */
export const BENT = -LEAN * 0.2;

/** A few of her pieces cut from one mesh: whoever is shown picks its own (i_own.x) and drops the rest, so what is never seen together is kept apart. */
function pieces(stage: Stage, name: string, cut: [number, (p: Paper) => void][], options: Partial<Batch>): Batch {
  const p = new Paper(); for (const [i, f] of cut) { p.piece(i * 32); f(p); }
  return stage.batch(name, p.mesh(stage.gl), [], { room: 6, act: ACT, rise: 'none', crooked: 0.0018, boil: 2.2, ...options });
}
export interface Her { batches: Batch[]; show(list: Inst[]): void }
/** Her two sheets and her arms. */
export function mother(stage: Stage, options: Partial<Batch> = {}): Her {
  const batches = [
    pieces(stage, 'her back', [[0, (p) => { body(p); PIN(p, SHOULDER.right[0], SHOULDER.right[1], 0.009); PIN(p, SHOULDER.left[0], SHOULDER.left[1], 0.008); }], [1, head]], options), pieces(stage, 'her arms', [[2, upper], [3, fore]], options),
    pieces(stage, 'her front', [[4, (p) => { front(p, PAPER); for (const s of [FACE.left, FACE.right]) PIN(p, s[0], s[1], 0.0095); }], [5, (p) => face(p, PAPER)]], options),
  ];
  return { batches, show(list) { batches.forEach((b, k) => { const mine = list.filter((i) => i.own![0] >> 1 === k); b.count = mine.length; if (mine.length) b.set(mine); }); } };
}
/** She as she sits at her window in 2048: painted with lamplight, a shawl round her shoulders. */
export const aged = (stage: Stage, options: Partial<Batch> = {}): Batch => pieces(stage, 'mother, 2048', [[2, (p) => upper(p, PAINTED)], [3, (p) => fore(p, PAINTED)], [4, (p) => front(p, PAINTED)], [5, (p) => face(p, PAINTED)]], { crooked: 0.0012, boil: 0.6, cast: false, ...options });
