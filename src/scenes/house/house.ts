/** Your mother's house, cut open like a doll's house: fifty rooms, hers in the middle. Who lives in it: plan.ts. */
import { HOUSE, type Batch, type Frame, type Inst, type Scene, type Stage, Stuff } from '../../contracts';
import { Paper } from '../../kit/paper';
import { lamps } from '../../render/lamps';
import { clamp, rng, type Vec3 } from '../../math';
import { closed } from './closed';
import { boil, close, HOUSE_GL, houseClock, swellOf } from './lamps';
import { BIRD, DESK, desk, desks, piles, ream } from './night';
import { everybody, rgb } from './people';
import { BACK, DEEP, FLOORS, NIGHT, type Room, ROOMS } from './plan';
import { DYE, flat, lookOf, PAPER, THINGS } from './props';
import { figure, PUPPET } from './puppet';
import { garden, roof, wind, WIND } from './outside';

const W = HOUSE.w, H = HOUSE.h, WALL = 0.07, OUT = 0.2, SLAB = 0.16, SIDE = (W * HOUSE.wide) / 2, IN = W / 2 - WALL, HIGH = H - SLAB, CARD = '#f0e9dc';
const FLOOR = ['#b98d5f', '#a87a50', '#c9a06b', '#8f6b4c', '#cdb48c', '#9b8f7d'];
const dark = (c: string, k: number): Vec3 => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) * k) as Vec3;

function room(p: Paper, r: Room): void {
  const n = rng(r.i * 13 + 5), look = lookOf(r, n), wall = PAPER[r.wall], tiles = r.things.some((t) => t.name === 'counter' || t.name === 'tub'), floor = FLOOR[Math.floor(n() * FLOOR.length)];
  const grid = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): void => { p.piece().face(a, b, c, d, 0, [2, 2]); };
  const o = 0.035; // every sheet goes on a little behind the next one: no dark line shows where they meet
  p.ink(wall); grid([-IN - o, -o, 0], [IN + o, -o, 0], [IN + o, HIGH + o, 0], [-IN - o, HIGH + o, 0]);
  p.ink(dark(wall, 0.94)); grid([-IN, -o, DEEP], [-IN, -o, -o], [-IN, HIGH + o, -o], [-IN, HIGH + o, DEEP]); grid([IN, -o, -o], [IN, -o, DEEP], [IN, HIGH + o, DEEP], [IN, HIGH + o, -o]);
  p.ink(tiles ? '#e6ddcc' : floor); grid([-IN - o, 0, DEEP], [IN + o, 0, DEEP], [IN + o, 0, -o], [-IN - o, 0, -o]); p.ink('#e2d6c0'); grid([-IN - o, HIGH, -o], [IN + o, HIGH, -o], [IN + o, HIGH, DEEP], [-IN - o, HIGH, DEEP]);
  if (tiles) { p.ink(look.dye2); for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) if ((i + k) % 2) p.face([-IN + i * 0.32, 0.014, k * 0.325 + 0.325], [-IN + i * 0.32 + 0.32, 0.014, k * 0.325 + 0.325], [-IN + i * 0.32 + 0.32, 0.014, k * 0.325], [-IN + i * 0.32, 0.014, k * 0.325]); }
  else if (n() > 0.4) { p.ink(dark(floor, 0.82)); for (let i = 1; i < 8; i++) p.face([-IN + i * 0.32, 0.014, DEEP], [-IN + i * 0.32 + 0.022, 0.014, DEEP], [-IN + i * 0.32 + 0.022, 0.014, 0], [-IN + i * 0.32, 0.014, 0]); } // boards
  // wallpaper: further in front of the wall than the hand that built it is off (crooked), or stripes would vanish in it here and there
  if (r.pattern === 'i') { p.ink(dark(wall, 0.86)); for (let x = -1.18; x < 1.2; x += 0.262) flat(p, x, 0, x + 0.1, HIGH, 0.015); }
  if (r.pattern === 'o' || r.pattern === 'd') { p.ink(dark(wall, r.pattern === 'o' ? 0.8 : 0.86)); for (let j = 0; j < 8; j++) for (let i = 0; i < 7; i++) { const x = -1.12 + i * 0.36 + (j % 2) * 0.18, y = 0.28 + j * 0.32, s = r.pattern === 'o' ? 0.05 : 0.085; if (x < 1.2) p.face([x - s, y, 0.015], [x, y - s * 1.3, 0.015], [x + s, y, 0.015], [x, y + s * 1.3, 0.015]); } }
  if (r.pattern === 'w') { p.ink(dark(CARD, 0.93)); flat(p, -IN, 0, IN, 0.92, 0.012); p.ink(dark(CARD, 0.8)); for (let x = -1.1; x < 1.1; x += 0.37) flat(p, x, 0.14, x + 0.3, 0.8, 0.016); p.ink(CARD).box(IN * 2, 0.05, 0.05, 'zxX', [0, 0.92, 0.025]); }
  p.ink(dark(CARD, 0.95)).box(IN * 2, 0.1, 0.025, 'zxXy', [0, 0, 0.012]);
  // the hook, beside the door: the badge that hangs there is a thing of its own
  p.ink('#8a5f43').box(0.34, 0.07, 0.03, 'z', [hookX(r), 1.72, 0.016]); for (const x of [-0.11, 0, 0.11]) p.box(0.025, 0.03, 0.07, 'z', [hookX(r) + x, 1.71, 0.05]);
  p.ink(look.wood).box(0.78, 2.06, 0.03, 'zy', [r.door, 0, 0.016]).ink('#4a3f37'); flat(p, r.door - 0.34, 0, r.door + 0.34, 2.0, 0.034); // door frame, and the dark stairs behind it
  for (const t of r.things) { const m = THINGS[t.name]; if (!m) throw new Error(`no such thing: ${t.name}`); const v = p['v'], from = v.length; p.put([t.x, 0, m.z], [0, t.flip ? Math.PI : 0, 0], (q) => m.make(q, rng(r.i * 31 + t.name.length * 7 + Math.round(t.x * 100)), look, t)); for (let k = from; k < v.length; k += 14) v[k] = clamp(v[k], r.at[0] - IN + 0.015, r.at[0] + IN - 0.015); } // no leaf grows through the wall
}
export const hookX = (r: Room): number => r.door - Math.sign(r.door) * 0.62;

/** Floors and walls where they were cut: grey card with its white heart, corrugated inside. */
function section(p: Paper): void {
  const z = HOUSE.open, z0 = BACK - 0.06, top = FLOORS * H, wave = (x0: number, y0: number, x1: number, y1: number): void => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.15), up = y1 !== y0, at = (i: number): [number, number] => { const s = i / n, o = (i % 2 ? 1 : -1) * (up ? WALL : SLAB / 2) * 0.62; return [x0 + (x1 - x0) * s + (up ? o : 0), y0 + (y1 - y0) * s + (up ? 0 : o)]; };
    for (let i = 0; i < n; i++) { const [ax, ay] = at(i), [bx, by] = at(i + 1), l = Math.hypot(bx - ax, by - ay), u = (-(by - ay) / l) * 0.013, v = ((bx - ax) / l) * 0.013; p.face([ax - u, ay - v, z + 0.004], [bx - u, by - v, z + 0.004], [bx + u, by + v, z + 0.004], [ax + u, ay + v, z + 0.004], 0); }
  };
  for (let k = 0; k <= FLOORS; k++) {
    const y1 = k * H, y0 = y1 - SLAB; p.piece().ink(CARD).face([-SIDE - OUT, y0, z], [SIDE + OUT, y0, z], [SIDE + OUT, y1, z], [-SIDE - OUT, y1, z], 1, [30, 1]);
    p.ink('#a5835c'); wave(-SIDE - OUT, y1 - SLAB / 2, SIDE + OUT, y1 - SLAB / 2);
  }
  for (let i = 0; i <= HOUSE.wide; i++) {
    const x = -SIDE + i * W, a = x - (i ? WALL : OUT), b = x + (i < HOUSE.wide ? WALL : OUT); p.piece().ink(CARD); for (let k = 0; k < FLOORS; k++) p.face([a, k * H, z], [b, k * H, z], [b, k * H + HIGH, z], [a, k * H + HIGH, z], 1, [1, 3]);
    p.ink('#a5835c'); for (let k = 0; k < FLOORS; k++) wave((a + b) / 2, k * H + 0.03, (a + b) / 2, k * H + HIGH - 0.03);
  }
  p.piece().ink('#d9cbb0').face([-SIDE - OUT, 0, z0], [-SIDE - OUT, 0, z], [-SIDE - OUT, top, z], [-SIDE - OUT, top, z0], 0, [1, 20]).face([SIDE + OUT, 0, z], [SIDE + OUT, 0, z0], [SIDE + OUT, top, z0], [SIDE + OUT, top, z], 0, [1, 20]).face([-SIDE - OUT, top, z], [SIDE + OUT, top, z], [SIDE + OUT, top, z0], [-SIDE - OUT, top, z0], 0, [20, 1]);
  // the back wall, with a hole where your mother's room goes on to the street
  const x0 = -W / 2, x1 = W / 2, h0 = 4 * H - SLAB, h1 = 5 * H, back = (a: number, b: number, c: number, d: number, g: [number, number]): void => { p.face([c, b, z0], [a, b, z0], [a, d, z0], [c, d, z0], 0, g); };
  back(-SIDE - OUT, 0, SIDE + OUT, h0, [5, 4]); back(-SIDE - OUT, h1, SIDE + OUT, top, [5, 5]); back(-SIDE - OUT, h0, x0, h1, [2, 1]); back(x1, h0, SIDE + OUT, h1, [2, 1]);
}

/** Floors, walls, things: they settle, and what stands in a dark room is dark. */
const STILL = `${HOUSE_GL}
void act(inout vec3 p, inout vec3 n, inout One i) { bool room = abs(p.x) < 6.72 && p.y < 27.9; if (room && (p.z < 19.595 || p.z < 19.602 && a_nor.w < 0.5)) { int r = roomOf(p.xy); i.tint = dusk(r) * (n.y < -0.5 ? mix(0.3, 1.0, lampOf(r)) : 1.0); } if ((a_ink >> 24) == 5u) i.glow = max(room ? 0.75 * lampOf(roomOf(p.xy)) : (clock() > 149.9 && clock() < 170.0 ? 0.3 : 0.16) * spared(false, 5), 1e-4); p.xy += settled(p.xy); }`;
/** own.x = kind of lamp. */
const LAMP = `${HOUSE_GL}
void act(inout vec3 p, inout vec3 n, inout One i) {
  int part = int(a_part + 0.5), kind = part < 10 ? 0 : part < 20 ? 1 : 2, r = roomOf(i.pos.xy); if (kind != int(i.own.x + 0.5)) { p = vec3(0.0); return; }
  float on = lampOf(r); bool lit = part % 10 == 3; i.pos.xy += settled(i.pos.xy); i.glow = lit ? on * (1.0 + 0.5 * swell()) * hush(r) * (kind == 1 ? pow(hush(r), 3.0) : 1.0) : 0.0;
  i.tint = part % 10 == 1 ? vec3(1.0) : lit ? mix(vec3(0.16, 0.14, 0.13), vec3(1.0), step(0.01, on)) : i.tint * dusk(r);
}`;
/** own = when it opens. The leaf hangs on its outer side and opens into the room. */
const DOOR = `${HOUSE_GL}
void act(inout vec3 p, inout vec3 n, inout One i) {
  float s = clock() - i.own.x, a = 1.35 * smoothstep(-0.28, 0.02, s) * (1.0 - smoothstep(0.75, 1.15, s)), c = cos(a), k = sin(a); if (i.size.x < 0.0) k = -k;
  p.xz = vec2(c * p.x - k * p.z * 0.0, abs(k) * abs(p.x) + c * p.z); n = vec3(n.x * c - n.z * k, n.y, n.z * c + n.x * k); int r = roomOf(i.pos.xy); i.pos.xy += settled(i.pos.xy); i.tint *= dusk(r);
}`;
/** own = when it is put on its hook. */
const BADGE = `${HOUSE_GL}
void act(inout vec3 p, inout vec3 n, inout One i) {
  float s = clock() - i.own.x; if (s < 0.0) { p = vec3(0.0); return; }
  float a = 0.85 * exp(-1.9 * s) * cos(7.5 * s), c = cos(a), k = sin(a); p.xy = vec2(c * p.x - k * p.y, k * p.x + c * p.y); int r = roomOf(i.pos.xy); i.pos.xy += settled(i.pos.xy); i.tint *= dusk(r);
}`;
/** The light of a lamp: own.x = shade (0 bare, 1 cone, 2 drum) + a tenth of the way up to the ceiling, own.y = how far under it the table is, own.zw = half the table. */
const SHINE = `${HOUSE_GL}
void act(inout vec3 p, inout vec3 n, inout One i) { int r = roomOf(i.pos.xy); i.pos.xy += settled(i.pos.xy);
  float c = clock(), eve = i.seed > 1.5 ? 0.0 : 1.0 - smoothstep(0.4, 1.2, c); i.pos.z += 0.75 * eve; i.size.z += 0.75 * eve; if (eve > 0.5) i.own.y = 0.0; i.glow *= lampOf(r) * hush(r) * (c > 149.9 && c < 170.0 ? 1.5 + 1.2 * exp(-3.0 * (c - 150.2)) : 1.0) * (1.0 + 0.45 * swell()) * (i.seed > 1.5 ? smoothstep(${(NIGHT[3] + 0.1).toFixed(2)}, ${(NIGHT[3] + 0.8).toFixed(2)}, c) : mix(mix(1.15, 1.45, smoothstep(0.4, 1.4, c)), 1.0, smoothstep(6.1, 6.4, c))); }`; // by day they have to hold their own against the sun. seed 2: from our side, on the faces and boxes of those who have moved together, in your mother's room, which is deeper, as well
/** own = act + phase, comes, goes, way to the door. */
const FOLK = `${HOUSE_GL}${PUPPET}
void act(inout vec3 p, inout vec3 n, inout One i) {
  int part = int(a_part + 0.5), act = int(i.own.x); float c = clock(), s = c - i.own.y, phase = fract(i.own.x), size = i.size.y, from = ${(BACK + 0.25).toFixed(2)}; bool child = size < 0.75, late = i.own.y < 0.0;
  if (i.own.z > 900.0) { i.own.z -= 1000.0; from = ${(BACK + 1.55).toFixed(2)}; }
  if (s < 0.0 || c >= i.own.z || !shows(part, act, i.seed, child)) { p = vec3(0.0); return; }
  float walk = i.own.w == 0.0 ? 0.0 : 1.0 - smoothstep(0.72, 0.95, s), k = i.own.w == 0.0 ? 1.0 : clamp(s / 0.9, 0.0, 1.0), way = i.size.x; vec3 q = a_pos, m = normalize(a_nor.xyz);
  if (late) walk = -smoothstep(0.0, 0.16, uDone + 1.0 + i.own.y) * step(c, 90.0);
  puppet(q, m, part, act, late ? floor(uSince * 15.0 + 0.01) / 15.0 : c, phase, walk, child ? 1.42 : 1.12); if (i.own.w != 0.0 && k < 0.85) way = i.own.w > 0.0 ? -size : size;
  float pop = i.own.w == 0.0 && i.own.y > 1.0 ? 0.72 + 0.28 * smoothstep(0.0, 0.14, s) : 1.0; p = q * vec3(way, size * pop, size); n = vec3(m.x * sign(way), m.yz);
  i.pos.x += i.own.w * (1.0 - k); i.pos.z = mix(from, i.pos.z, k * k * (3.0 - 2.0 * k)); int r = roomOf(i.pos.xy + vec2(0.0, 0.1)); i.pos.xy += settled(i.pos.xy); i.tint = dyed(part, i.tint, i.seed, size > 0.9 && size < 0.96) * dusk(r);
}`;

function shades(): Paper {
  const p = new Paper();
  p.piece(0).ink('#5b5048').wire([[0, 0.16, 0], [0, 0.8, 0]], 0.011, 3); // 1 cord
  p.piece(1).ink('#efe3cb').turn([[0.3, -0.03], [0.09, 0.19], [0.0, 0.19]], 12, false); // 2 shade
  p.piece(2).ink('#ffd08a', Stuff.Light).put([0, 0, 0], [Math.PI, 0, 0], (q) => q.turn([[0.27, 0.02], [0, 0.0]], 12, false)); // 3 the light under it
  p.piece(10).ink('#5b5048').wire([[0, 0.2, 0], [0, 0.62, 0]], 0.011, 3); p.piece(12).ink('#ffd9a0', Stuff.Light).turn([[0.07, -0.25], [0.17, -0.2], [0.24, -0.1], [0.262, 0], [0.24, 0.1], [0.17, 0.2], [0.07, 0.25]], 22); // 13 paper globe
  p.piece(20).ink('#5b5048').wire([[0, -1.4, 0], [0, 0.1, 0]], 0.016, 4).put([0, -1.42, 0], [0, 0, 0], (q) => q.turn([[0.17, 0], [0, 0.03]], 10, false)); p.piece(22).ink('#ffd9a0', Stuff.Light).turn([[0.24, -0.14], [0.16, 0.18]], 12, false); // 23 the standing one
  return p;
}

/** On your floor, the one above or the one below. */
const beside = (at: Vec3): boolean => at[1] > 3 * H - 0.1 && at[1] < 6 * H - 0.1;

export function createHouse(stage: Stage): Scene {
  const gl = stage.gl, p = new Paper(), rest = new Paper(); section(p); roof(rest); garden(rest); for (const r of ROOMS) (beside(r.at) ? p : rest).put(r.at, [0, 0, 0], (q) => room(q, r));
  const when = (f: Frame): boolean => f.cam.eye[2] > 18.9 && f.beat <= 5, home = (f: Frame): boolean => when(f) && (f.beat < 5 || f.since < 2.5), house = { rise: 'none', crooked: 0.012, when } as const, folk = everybody(), late = (f: Frame): boolean => when(f) && f.beat < 5, papers = piles();
  // only those are drawn who can be seen in this part of the evening: at night the ones at their tables, by day those at home, in the end those who have moved together
  const parts = [0, 0.5, 1.7, 6.3, 9.9, 1e9], cast = [false, true].map((only) => parts.slice(1).map((end, k) => folk.filter((i) => Math.max(i.own![1], 0) < end && (i.own![2] > 900 ? i.own![2] - 1000 : i.own![2]) > parts[k] && (!only || beside(i.pos)))));
  let now = -1, near = false;
  const shade = ['#efe3cb', '#d6a552', '#7e9470', '#c98273', '#6f8ca3', '#efe3cb', '#e6cd92'], at = (r: Room, x: number, y: number, z: number): Vec3 => [r.at[0] + x, r.at[1] + y, BACK + z];
  const leaf = new Paper().ink('#ffffff').box(0.66, 1.97, 0.035, '', [0.33, 0, 0]).ink('#d8d2c6'); flat(leaf, 0.09, 1.08, 0.57, 1.8, 0.019); flat(leaf, 0.09, 0.16, 0.57, 0.94, 0.019); leaf.ink('#c9a24f').box(0.05, 0.05, 0.05, 'z', [0.58, 0.98, 0.04]);
  const badge = new Paper().ink('#6f8ca3').box(0.018, 0.17, 0.008, 'z', [0, -0.17, 0]).ink('#fbf7ee').box(0.17, 0.24, 0.012, '', [0, -0.41, 0]).ink('#6f8ca3'); flat(badge, -0.085, -0.225, 0.085, -0.17, 0.008); badge.ink('#b9b2a4'); flat(badge, -0.05, -0.32, 0.0, -0.25, 0.008);
  const lists: [Batch, all: Inst[], close: Inst[]][] = [], batch: Stage['batch'] = (name, mesh, list, o) => { const b = stage.batch(name, mesh, list, o); lists.push([b, list, list.filter((i) => beside(i.pos))]); return b; };
  const air = new Paper(); wind(air); const later = new Paper(); closed(later);
  const all: Batch[] = [
    stage.batch('house.2048', later.mesh(gl), [{ pos: [0, 0, 0], glow: 0.3 }], { rise: 'none', crooked: 0, boil: 0, when: (f) => f.beat > 5 && f.cam.eye[2] > 25 && f.cam.dist < 5000, act: 'void act(inout vec3 p, inout vec3 n, inout One i) { if ((a_ink >> 24) != 5u) i.glow = 0.0; }' }),
    stage.batch('house.wind', air.mesh(gl), [{ pos: [0, 0, 0] }], { rise: 'none', crooked: 0.01, when: (f) => when(f) && (f.beat < 5 || f.since < 1.2), act: WIND }),
    stage.batch('house', p.mesh(gl), [{ pos: [0, 0, 0] }], { ...house, act: STILL }), stage.batch('house.rest', rest.mesh(gl), [{ pos: [0, 0, 0] }], { ...house, act: STILL, when: (f) => when(f) && !close(f) }),
    batch('house.lamps', shades().mesh(gl), [...ROOMS.map((r): Inst => ({ pos: at(r, r.lamp.x, r.lamp.y, r.lamp.z), tint: rgb(shade[r.i % shade.length]), own: [{ c: 0, g: 1, s: 2 }[r.lamp.kind], 0, 0, 0], seed: r.i / 50 }))], { ...house, crooked: 0.01, act: LAMP }),
    batch('house.doors', leaf.mesh(gl), ROOMS.map((r): Inst => { const s = Math.sign(r.door), n = rng(r.i * 11 + 2); return { pos: at(r, r.door + s * 0.33, 0, 0.05), size: [-s, 1, 1], tint: rgb(DYE[Math.floor(n() * DYE.length)]), own: [r.opens, 0, 0, 0], seed: r.i / 50 }; }), { ...house, crooked: 0.004, act: DOOR }),
    batch('house.badges', badge.mesh(gl), ROOMS.map((r): Inst => ({ pos: at(r, hookX(r) - 0.11, 1.72, 0.08), own: [r.opens + 0.62, 0, 0, 0], seed: r.i / 50 })), { ...house, crooked: 0, act: BADGE }),
    batch('house.desks', desk().mesh(gl), desks(), { ...house, crooked: 0.006, act: HOUSE_GL + DESK, when: (f) => late(f) && f.done < 1.5 }), batch('house.papers', ream().mesh(gl), papers, { rise: 'none', crooked: 0, act: HOUSE_GL + BIRD, when: (f) => late(f) && f.done < 2.1 }),
    stage.batch('house.people', figure(1).mesh(gl), folk, { ...house, crooked: 0.008, act: FOLK, when: (f) => home(f) && f.quality !== 'low' }), stage.batch('house.people.low', figure(0).mesh(gl), folk, { ...house, crooked: 0.008, act: FOLK, cast: false, when: (f) => home(f) && f.quality === 'low' }),
  ];
  all.push(lamps(stage, 'house.light', [...ROOMS.map((r): Inst => {
    const table = r.things.find((t) => (t.name === 'table' || t.name === 'sew') && Math.abs(t.x - r.lamp.x) < 0.3), y = r.lamp.y - 0.04, x = r.lamp.x * (r.lamp.kind === 's' ? 0.7 : 1); // a box of light reaches as far on both sides: nearer to the middle less of it gets next door
    return { pos: at(r, x, y, r.lamp.z), size: [W / 2 + Math.abs(x), 2.3, Math.max(r.lamp.z, DEEP - r.lamp.z) + 0.12], tint: [1, 0.79, 0.54], glow: 0.62, own: [{ c: 1, g: 0, s: 2 }[r.lamp.kind] + (HIGH - y + 0.13) / 10, table && r.lamp.kind !== 's' ? y - 0.73 : 0, 0.54, 0.31], seed: r.i / 50 };
  }), ...ROOMS.filter((r) => !r.night).map((r): Inst => ({ pos: at(r, 0, 1.3, 3.3), size: [W / 2, 1.42, 2.3], tint: [1, 0.80, 0.57], glow: 0.24, seed: 2 })),
    { pos: [0, 4 * H + 1.3, HOUSE.open + 0.15], size: [W / 2, 1.42, 3.3], tint: [1, 0.80, 0.57], glow: 0.27, seed: 2 }], { act: SHINE, when }));
  return { batches: all, update(f) { if (when(f)) {
    const hour = houseClock(f), k = parts.findIndex((_, i) => hour < parts[i + 1]), only = close(f); if (only !== near) for (const [b, l, few] of lists) { b.set(only ? few : l); b.count = (only ? few : l).length; } if (k !== now || only !== near) for (const b of all) if (b.name.startsWith('house.people')) { const l = cast[only ? 1 : 0][k]; b.set(l); b.count = l.length; } now = k; near = only;
    for (const b of all) if (b.name === 'house.people') b.cast = f.beat < 5; else if (b.name === 'house.papers') { b.cast = f.quality !== 'low'; b.count = Math.round(lists[4][only ? 2 : 1].length * (f.quality === 'low' ? 0.7 : 1)); } else if (b.name === 'house.lamps') b.cast = f.beat < 5 && f.quality !== 'low'; else if (b.name === 'house' || b.name === 'house.rest') b.cast = f.beat < 5 || f.quality !== 'low'; const c = boil(hour, f.beat === 5 && f.done >= 0, swellOf(f)); for (const b of all) if (b.name !== 'house.wind' && b.name !== 'house.2048') b.boil = c; } } };
}
