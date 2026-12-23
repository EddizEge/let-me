/**
 * The old town round the square: cut out of card by hand, no two houses quite alike, unfolding like a pop-up book as the camera leaves
 * your mother's room. In 2048 it is still there, in porcelain, in the middle of the perfect rings.
 */
import { onPlanet, Stuff, type Batch, type Frame, type Inst, type Stage } from '../../contracts';
import { Paper } from '../../kit/paper';
import { rng, smooth, type Vec3 } from '../../math';
import { at as beat } from '../../story';
import { type Home } from './capital';
import { type Work } from './later';
import { ROLL } from './roll';

const THREE = beat('three'), CROOKED = 0.1;
const enum Kind { Gable, Flat, Church, Works, Tree }
type P2 = [number, number];
const FRAME = '#8a7358', GLASS = '#ffd08a', WALL = '#f0e6d2', ROOF = '#a07d5c', SLATE = '#7f8583';

/** While the houses for weak machines are cut: their windows are sheets laid on each other, a sixth of the triangles. */
let plain = false;
/** A window in a wall that looks towards +z: a frame with a cross, and behind it a sheet that may be lit. */
function pane(p: Paper, x: number, y: number, w: number, h: number, z: number, cross = true): void {
  if (plain) { // as many pieces as below, so that the same windows are lit
    const sheet = (a: number, b: number, c: number, d: number, o: number): Paper => p.face([x + a, y + b, z + o], [x + c, y + b, z + o], [x + c, y + d, z + o], [x + a, y + d, z + o]);
    p.ink(GLASS, Stuff.Light).piece(); sheet(-w / 2, 0, w / 2, h, 0.06); p.ink(FRAME, Stuff.Card).piece(); sheet(-w / 2 - 0.1, -0.12, w / 2 + 0.1, h + 0.1, 0.03); p.piece().piece().piece(); if (cross) { p.piece(); sheet(-0.05, 0, 0.05, h, 0.09); p.piece(); sheet(-w / 2, h * 0.6, w / 2, h * 0.6 + 0.1, 0.09); } return;
  }
  p.ink(GLASS, Stuff.Light).piece().face([x - w / 2, y, z + 0.03], [x + w / 2, y, z + 0.03], [x + w / 2, y + h, z + 0.03], [x - w / 2, y + h, z + 0.03]); p.ink(FRAME, Stuff.Card);
  p.box(w + 0.3, 0.14, 0.26, 'z', [x, y - 0.12, z + 0.1]); for (const s of [-1, 1]) p.box(0.1, h, 0.08, 'zyY', [x + (s * w) / 2, y, z + 0.05]); p.box(w, 0.1, 0.08, 'zy', [x, y + h, z + 0.05]); if (cross) p.box(0.07, h, 0.06, 'zyY', [x, y, z + 0.05]).box(w, 0.07, 0.06, 'zy', [x, y + h * 0.6, z + 0.05]);
}
const around = (p: Paper, f: (p: Paper, w: number) => void, w: number, d: number): void => { for (const [turn, a, b] of [[0, d, w], [Math.PI / 2, w, d], [Math.PI, d, w], [-Math.PI / 2, w, d]]) p.put([0, 0, 0], [0, turn, 0], (q) => q.put([0, 0, a / 2], [0, 0, 0], (k) => f(k, b))); };

const SHAPES: ((p: Paper) => void)[] = [
  (p) => { // the house a child draws
    const w = 7, h = 6.2, d = 8, t = 4.0; p.ink(WALL, Stuff.Card).box(w, h, d, 'Yy');
    for (const z of [d / 2 - 0.06, -d / 2 + 0.06]) p.put([0, h, z], [0, 0, 0], (q) => q.cut([[-w / 2, 0], [w / 2, 0], [0, t]] as P2[], 0.12));
    p.ink(ROOF, Stuff.Card); const a = Math.atan2(t, w / 2), l = Math.hypot(t, w / 2) + 0.7; for (const s of [-1, 1]) p.put([0, h + t + 0.1, 0], [0, 0, s * a], (q) => q.box(l, 0.16, d + 0.9, '', [(-s * l) / 2, -0.08, 0]));
    p.ink('#9a7f68', Stuff.Card).box(0.9, 3, 0.9, 'y', [1.9, h + 0.7, -1.6]);
    around(p, (q, m) => { if (m === w) { for (const x of [-1.75, 1.75]) pane(q, x, 3.7, 1.15, 1.6, 0); pane(q, 1.75, 1, 1.15, 1.6, 0); pane(q, 0, h + 0.9, 0.9, 1.1, 0); q.ink('#7b6a55', Stuff.Card).box(1.25, 2.3, 0.12, 'zy', [-1.6, 0, 0.05]); } else for (const x of [-2.2, 0.1, 2.4]) { pane(q, x, 3.7, 1.0, 1.5, 0); if (x) pane(q, x, 1, 1.0, 1.5, 0); } }, w, d);
  },
  (p) => { // the block with a flat roof, a cornice and a water tank
    const w = 10, h = 13.6, d = 9; p.ink(WALL, Stuff.Card).box(w, h, d, 'y').ink('#c9b596', Stuff.Card).box(w + 0.7, 0.35, d + 0.7, '', [0, h - 0.5, 0]).box(w + 0.2, 0.3, d + 0.2, '', [0, 3.7, 0]);
    for (const [x, z, a, b] of [[0, d / 2, w, 0.18], [0, -d / 2, w, 0.18], [w / 2, 0, 0.18, d], [-w / 2, 0, 0.18, d]]) p.box(a, 0.8, b, 'y', [x * 0.98, h, z * 0.98]);
    p.ink(SLATE, Stuff.Card).put([2.4, h, -1.5], [0, 0, 0], (q) => { q.turn([[1.25, 1.1], [1.25, 3.2], [1.35, 3.2], [0, 4.1]], 10, false); for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) q.box(0.14, 1.1, 0.14, 'y', [x, 0, z]); }); p.ink('#d9c8a8', Stuff.Card).box(2.6, 2.3, 2.4, 'y', [-2.5, h, 1]);
    around(p, (q, m) => { const n = m === w ? 4 : 3; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pane(q, (i - (n - 1) / 2) * 2.25, 4.7 + k * 2.95, 1.1, 1.75, 0, k < 2); if (m === w) { pane(q, -2.6, 0.7, 3.0, 2.2, 0); pane(q, 2.9, 0.7, 2.4, 2.2, 0); q.ink('#7b6a55', Stuff.Card).box(1.3, 2.7, 0.12, 'zy', [0.3, 0, 0.05]); q.ink('#8f9b7c', Stuff.Card).put([-2.6, 3.4, 0.05], [0.9, 0, 0], (k) => k.sheet(3.5, 1.3, 0.05)); } }, w, d);
  },
  (p) => { // a tower with a clock, and its hall
    p.ink(WALL, Stuff.Card).box(4.4, 17, 4.4, 'y', [-4, 0, 2]).ink('#c9b596', Stuff.Card).box(5, 0.35, 5, '', [-4, 12.2, 2]).box(5.1, 0.4, 5.1, '', [-4, 16.8, 2]).ink(SLATE, Stuff.Card).put([-4, 17.2, 2], [0, Math.PI / 4, 0], (q) => q.turn([[3.5, 0], [0.12, 6.4], [0, 6.5]], 4, false)); p.ink('#c9a96a', Stuff.Metal).put([-4, 23.5, 2], [0, 0, 0], (q) => q.turn([[0.05, 0], [0.05, 1], [0.24, 1.25], [0, 1.5]], 8));
    p.put([-4, 0, 2], [0, 0, 0], (o) => around(o, (q) => { q.ink('#f6eedd', Stuff.Card).put([0, 14.4, 0.06], [Math.PI / 2, 0, 0], (k) => k.turn([[1.25, 0], [1.25, 0.08], [0, 0.081]], 16)); q.ink('#4a4640', Stuff.Card).box(0.12, 0.85, 0.03, 'z', [0, 14.4, 0.17]).put([0, 14.4, 0.17], [0, 0, -1.9], (k) => k.box(0.12, 0.6, 0.03, 'z')); pane(q, 0, 8.4, 0.9, 2.2, 0, false); pane(q, 0, 4.2, 0.9, 2.2, 0, false); }, 4.4, 4.4));
    const w = 7, h = 6.5, d = 11, t = 4.4; p.put([2, 0, 0], [0, 0, 0], (o) => { o.ink(WALL, Stuff.Card).box(w, h, d, 'Yy'); for (const z of [d / 2 - 0.06, -d / 2 + 0.06]) o.put([0, h, z], [0, 0, 0], (q) => q.cut([[-w / 2, 0], [w / 2, 0], [0, t]] as P2[], 0.12)); o.ink(SLATE, Stuff.Card); const a = Math.atan2(t, w / 2), l = Math.hypot(t, w / 2) + 0.5; for (const s of [-1, 1]) o.put([0, h + t + 0.1, 0], [0, 0, s * a], (q) => q.box(l, 0.16, d + 0.6, '', [(-s * l) / 2, -0.08, 0])); around(o, (q, m) => { if (m === w) { pane(q, 0, 5.4, 1.9, 2.4, 0); q.ink('#7b6a55', Stuff.Card).box(1.9, 3.3, 0.12, 'zy', [0, 0, 0.05]); } else for (const x of [-3.6, -1.2, 1.2, 3.6]) pane(q, x, 1.9, 0.9, 3.1, 0, false); }, w, d); });
  },
  (p) => { // the works: teeth on the roof and a chimney
    const w = 15, h = 5, d = 9; p.ink('#ddcbaa', Stuff.Card).box(w, h, d, 'Yy');
    for (let i = 0; i < 3; i++) { const x = -w / 2 + i * 5; for (const z of [d / 2 - 0.05, -d / 2 + 0.05]) p.ink('#ddcbaa', Stuff.Card).put([x, h, z], [0, 0, 0], (q) => q.cut([[0, 0], [5, 0], [0, 2.6]] as P2[], 0.1)); p.ink(ROOF, Stuff.Card).put([x, h + 2.7, 0], [0, 0, -Math.atan2(2.6, 5)], (q) => q.box(5.75, 0.14, d + 0.4, '', [2.8, -0.07, 0])); p.ink(GLASS, Stuff.Light).piece().face([x - 0.02, h + 0.2, d / 2 - 0.3], [x - 0.02, h + 0.2, -d / 2 + 0.3], [x - 0.02, h + 2.4, -d / 2 + 0.3], [x - 0.02, h + 2.4, d / 2 - 0.3]); }
    p.ink('#b58f72', Stuff.Card).put([5.4, 0, -2.4], [0, 0, 0], (q) => q.turn([[1.05, 0], [0.72, 17], [0.86, 17], [0.86, 17.7], [0.6, 17.7], [0.6, 15]], 12, false)); around(p, (q, m) => { const n = m === w ? 5 : 3; for (let i = 0; i < n; i++) pane(q, (i - (n - 1) / 2) * 2.8, 1.4, 1.7, 2.3, 0); }, w, d);
  },
  (p) => { // a tree as architects make them: two sheets stuck into each other
    const crown = (k: number): P2[] => Array.from({ length: 18 }, (_, i): P2 => { const a = (i / 18) * Math.PI * 2, r = 2.1 * (1 + 0.09 * Math.sin(a * 5 + k) + 0.06 * Math.sin(a * 3 + k * 2)); return [Math.cos(a) * r, 4.3 + Math.sin(a) * r * 1.12]; });
    p.ink('#8a7358', Stuff.Card).box(0.22, 2.6, 0.22, 'y').ink('#93a57e'); for (const t of [0, Math.PI / 2]) p.put([0, 0, 0], [0, t + 0.3, 0], (q) => q.cut(crown(t), 0.06));
  },
];

/** Which shapes share a mesh (and so one call): the common ones have their own, the rare ones and the trees lie together and drop what is not theirs. */
const GROUPS: Kind[][] = [[Kind.Gable], [Kind.Flat], [Kind.Church, Kind.Works, Kind.Tree]];
function cut(gl: WebGL2RenderingContext, kinds: Kind[], coarse = false): { mesh: ReturnType<Paper['mesh']>; act: string } {
  plain = coarse; const p = new Paper(), part = (): number => (p as unknown as { part: number }).part, range: P2[] = SHAPES.map(() => [1e6, 1e6]);
  for (const k of kinds) { p.piece(); const a = part(); SHAPES[k](p); range[k] = [a - 0.5, part() + 0.5]; }
  /** own: which shape, how likely a window is lit. */
  return { mesh: p.mesh(gl), act: `${ROLL} const vec2 PART[${range.length}] = vec2[${range.length}](${range.map(([a, b]) => `vec2(${a.toFixed(1)}, ${b.toFixed(1)})`).join(', ')});
void act(inout vec3 p, inout vec3 n, inout One i) {
  vec2 r = PART[int(i.own.x + 0.5)]; if (a_part < r.x || a_part > r.y) { p = vec3(0.0); return; } if (uLamp > 0.0) p *= 1.0 - gone(i.pos);
  if ((a_ink >> 24) == 5u) { // 2035 begins at night, everybody works late: until the lamp takes it over. In 2038 all lights are the lamp's: they go out from the square outwards, and come back the same way
    float night = step(${THREE - 1}.001, uStory) * step(uStory, ${THREE}.0) * (1.0 - smoothstep(0.2, 1.6, uDone)), x = (uBatch.x - 1.0) * 1e3, back = step(1.5, x), k = abs(back - x + 2.0 * back), r = clamp(abs(i.pos.x) / (95.6 - i.pos.z) * 2.2, 0.0, 1.0), dark1 = abs(back - smoothstep(0.72 * r + 0.04, 0.72 * r + 0.20, k)); // from the middle of the picture to its edges, like everything on the square (street/clock.ts)
    float on = step(hash1(a_part * 1.37 + i.seed * 91.0), max(mix(i.own.y, 0.93, smoothstep(2041.0, 2047.0, uYear)), max(0.62 * night, 0.58 * smoothstep(${THREE}.3, ${THREE}.9, uStory) * (1.0 - smoothstep(${THREE + 1}.2, ${THREE + 1}.6, uStory))))) * (1.0 - dark1); press(i.pos); voice = (uBatch.y - 0.1) * 1e5; i.glow = max(on * (0.10 + 0.10 * hash1(a_part + i.seed * 17.0)), 1e-4); i.tint = mix(vec3(0.17, 0.19, 0.26), vec3(1.0), on); dark(i); } else i.glow = 0.0;
}` };
}

export interface OldTown { batches: Batch[]; homes: Home[]; /** heard: how loud the lamp speaks just now, 0..1; voice: how loud the lights are in the years this file does not know itself. */ update(f: Frame, heard: number, voice: number): void; /** The same town for weak machines; from then on it stands in for the other one there. */ rough(): Work<Batch[]> }
export function* createOldTown(stage: Stage): Work<OldTown> {
  const r = rng(1931), list: Inst[] = [], homes: Home[] = [], WALLS: Vec3[] = [[1, 0.97, 0.92], [0.93, 0.86, 0.76], [0.86, 0.80, 0.72], [1, 0.92, 0.82], [0.90, 0.90, 0.86], [0.80, 0.72, 0.62]];
  const put = (kind: Kind, x: number, z: number, turn: number, born: number, k: Vec3 = [1, 1, 1], tint?: Vec3): void => { const at = onPlanet(x, z, -0.1, turn + (r() - 0.5) * 0.09); list.push({ pos: at.pos, rot: at.rot, size: [k[0] * (0.94 + r() * 0.12), k[1] * (0.92 + r() * 0.16), k[2]], tint: tint ?? WALLS[Math.floor(r() * WALLS.length)], born, seed: r(), own: [kind, 0.16 + r() * 0.12, 0, 0] }); if (kind === Kind.Gable || kind === Kind.Flat) homes.push({ r: Math.hypot(x, z), w: Math.atan2(z, x), high: (kind === Kind.Gable ? 7 : 13.4) * k[1], half: kind === Kind.Gable ? 3.6 : 4.8, deep: 8.4 }); };
  // the street of the two houses: neighbours of hers left and right, neighbours of yours behind them
  put(Kind.Gable, -14.6, 12.5, 0, 2031.7, [1.05, 1.05, 1]); put(Kind.Flat, -25, 11, 0, 2032.3, [0.95, 0.80, 1]); put(Kind.Gable, -36, 12, Math.PI / 2, 2032.9, [1, 0.95, 1]); put(Kind.Gable, -47, 9, 0, 2033.2); put(Kind.Works, -62, 8, 0.05, 2033.7, [0.95, 1, 1]);
  put(Kind.Flat, 15.6, 11.5, 0, 2031.9, [0.9, 0.74, 1]); put(Kind.Gable, 26, 12.5, 0, 2032.5, [1, 0.9, 1]); put(Kind.Gable, 35, 11, Math.PI / 2, 2033.0, [1, 1.1, 1]); put(Kind.Flat, 46.5, 9, 0, 2033.5, [1, 1.0, 1]); put(Kind.Gable, 58, 7, 0.1, 2034.0);
  put(Kind.Flat, -14, -9, 0, 2032.0, [1, 1.12, 1]); put(Kind.Gable, -26.5, -8, Math.PI / 2, 2032.6, [1, 1.2, 1]); put(Kind.Church, -43, -14, 0.08, 2033.4, [1.05, 1.08, 1]); put(Kind.Gable, 14, -8.5, Math.PI / 2, 2032.2, [1, 1.35, 1]); put(Kind.Flat, 27, -10, 0, 2032.9, [1.1, 1.28, 1]); put(Kind.Gable, 40, -9, 0, 2033.6, [1.1, 1.2, 1]); put(Kind.Flat, 2, -24, 0, 2032.7, [1.1, 1.05, 1]);
  put(Kind.Works, 22, -31, -0.1, 2033.9, [1, 1.15, 1]); put(Kind.Gable, -20, -28, 0, 2033.6, [1.2, 1.2, 1]); put(Kind.Flat, -62, -20, 0.2, 2034.1, [1, 1.2, 1]); put(Kind.Church, 60, -26, -0.2, 2034.2, [0.9, 0.92, 1]);
  // round the square, and what comes later: wherever there is room
  const far = (x: number, z: number, d: number): boolean => list.every((o) => Math.hypot(o.pos[0] - x, o.pos[2] - z) > d);
  for (let z = 27; z < 112; z += 12.5) for (const s of [-1, 1]) if (Math.hypot(47, z) < 113) put(r() < 0.55 ? Kind.Gable : Kind.Flat, s * (46 + r() * 3), z + r() * 2, (-s * Math.PI) / 2, 2034.8 + r() * 1.6, [1, 0.85 + r() * 0.3, 1]);
  for (let go = 0; go < 900 && list.length < 74; go++) { const a = r() * 6.2832, d = Math.sqrt(r()) * 112, x = Math.cos(a) * d, z = Math.sin(a) * d; if ((Math.abs(x) < 40 && z > 14) || (Math.abs(x) < 10 && z > -14) || !far(x, z, 13.5)) continue; put(r() < 0.62 ? Kind.Gable : r() < 0.82 ? Kind.Flat : Kind.Works, x, z, Math.floor(r() * 4) * (Math.PI / 2) + (r() - 0.5) * 0.3, 2035.2 + r() * 5, [1, 0.8 + r() * 0.5, 1]); }
  for (let go = 0, n = 0; go < 500 && n < 40; go++) { const a = r() * 6.2832, d = Math.sqrt(r()) * 114, x = Math.cos(a) * d, z = Math.sin(a) * d; if ((Math.abs(x) < 37 && z > 14) || (Math.abs(x) < 9 && z > -6) || !far(x, z, 8)) continue; const k = 0.8 + r() * 0.6; put(Kind.Tree, x, z, r() * 6, 2032 + r() * 6, [k, k, k], [0.9 + r() * 0.2, 1, 0.85 + r() * 0.2]); n++; }
  list.sort((a, b) => a.born! - b.born!);
  const seen = (f: Frame): boolean => f.story > 3.02 && f.cam.dist < 5000 && f.year > 2031.5; let twice = false, last = 0, back = false;
  const town = function* (low: boolean): Work<Batch[]> { const out: Batch[] = []; for (const [i, kinds] of GROUPS.entries()) { yield; const { mesh, act } = cut(stage.gl, kinds, low); out.push(stage.batch(`oldtown.${i}${low ? '.low' : ''}`, mesh, list.filter((x) => kinds.includes(x.own![0])), { act, rise: 'fold', crooked: CROOKED, when: (f) => seen(f) && (twice && f.quality === 'low') === low })); } return out; };
  const batches = yield* town(false), all = [...batches]; return { homes, batches, update(f, heard, voice) {
    const s = f.beat !== THREE + 1 || f.done >= 0 ? 0 : f.stop; back = s < last - 1e-4 ? true : s > last + 1e-4 ? false : back; last = s;
    const loud = f.beat === THREE || f.beat === THREE + 1 ? 0.4 * heard + (f.done >= 0 ? (f.beat === THREE ? 0 : 0.35 * smooth(0, 0.1, f.done)) + (f.done < 0.35 ? 0.6 * Math.sin(Math.PI * (f.done / 0.35) ** 0.6) : 0) : 0) : voice;
    for (const b of all) { b.boil = 1 + (s + (back ? 2 : 0)) * 1e-3; b.crooked = CROOKED + loud * 1e-5; }
  }, *rough() { const low = yield* town(true); all.push(...low); twice = true; return low; } }; // boil and crooked: how the paper trembles and how badly it is cut; far behind the point how much the world stands still (+ 2: it is coming back), and how loud the lights are
}
