/**
 * The three houses in 2060: yours in the middle, your child's tower on the left, your mother's wide roof on the right. In the first picture they stand where those of mother/call.ts stood in the last one of 2048, as white as
 * those; within a second they are paper, each with its own roof (orange, green, pink: everybody has one colour in this film), a lit window and somebody in it. While the world shrinks to a ball they stay as large
 * in the picture, until they stand on top of the planet, against the dark. Your kid has stopped asking: the window on the left goes out. Then your mother's. The cities follow, one continent after the other,
 * and yours is the last light of the world.
 */
import { BEAD, big, onPlanet, Stuff, type Batch, type Stage } from '../../contracts';
import { Paper } from '../../kit/paper';
import { lamps } from '../../render/lamps';
import { HOLD, PLANET, SWAY, WINDOWS } from './dawn';
import { type Work } from './later';
import { ROLL } from './roll';
import { LINE_END } from './threads';

/** Where it stands: metres from the pole towards the camera, between two of the long pools. */
const ARC = 193;
/** Its height in the picture (share of the distance), and what it never exceeds: the bead at the end of the thread hangs over it. */
const TALL = 0.050, MOST = 296, HIGH = 1.62, APART = 4;
const HEARTH = `${ROLL}
/** Which of the three this corner belongs to: -1 your child, 0 you, 1 your mother (in the mesh they stand ${APART} units apart). */
float whose(float x) { return clamp(floor(x / ${APART}.0 + 0.5), -1.0, 1.0); }
/** 0: as they stood in 2048, 1: where the houses of 2060 stand: they settle slowly. */
float here() { return past() ? 1.0 : uStory <= ${PLANET - 1}.0 ? 0.0 : smoothstep(0.1, 1.5, uSince); }
/** 0: porcelain, 1: paper and warm. */
float warm() { return past() ? 1.0 : uStory <= ${PLANET - 1}.0 ? 0.0 : smoothstep(0.2, 0.8, uSince); }
/** One of their units in metres. */
float tall(vec3 at) { return mix(20.6, min(length(uEye - at) * ${TALL}, ${MOST}.0) / ${HIGH}, here()); }
/** A point of house g (units, from its foot) in metres around the foot of yours: each stands upright on the round ground, turned a little to the others. In 2048 yours was a tall one; it sits down. */
vec3 stead(float g, vec3 q, float u, inout vec3 n) {
  float k = here(), x = g < 0.0 ? mix(-42.0, -1.50 * u, k) : g > 0.0 ? mix(49.0, 1.52 * u, k) : 0.0, a = -x / RR, y = g * -0.13; if (g == 0.0) q.y += 0.80 * (1.0 - k) * smoothstep(0.05, 0.30, q.y); q.z -= 0.41 * (1.0 - k);
  vec4 r = qq(vec4(0.0, 0.0, sin(a * 0.5), cos(a * 0.5)), vec4(0.0, sin(y * 0.5), 0.0, cos(y * 0.5))); n = spin(r, n); return vec3(-RR * sin(a), RR * (cos(a) - 1.0), 0.0) + spin(r, q * u);
}
/** The bead comes down the last threads: how many metres it is still above its place. */
float fall() { float k = 1.0 - clamp((uSince - 3.6) / 0.68, 0.0, 1.0); return past() ? 0.0 : 900.0 * k * k * k; }
/** A window: a flame more than a lamp. In the end somebody turns it off: it falls, catches itself once more, and is gone. */
float burns(float g) {
  float t = past() ? 9.0 : uStory <= ${PLANET - 1}.0 ? -9.0 : uSince - (g < 0.0 ? ${WINDOWS[0].toFixed(2)} : g > 0.0 ? ${WINDOWS[1].toFixed(2)} : ${WINDOWS[2].toFixed(2)}), live = 0.94 + 0.04 * sin(uT * 5.3 + g * 2.1) + 0.03 * sin(uT * 12.7 + 1.0 + g);
  return live * (t < 0.0 ? 1.0 : t < 0.09 ? 0.22 : t < 0.24 ? 0.80 : 0.80 * exp(-(t - 0.24) * 14.0)) * step(t, 1.2);
}`;

type P2 = [number, number];
const disc = (x: number, y: number, r: number, h = r): P2[] => Array.from({ length: 12 }, (_, i): P2 => [x + Math.cos((i / 12) * 6.2832) * r, y + Math.sin((i / 12) * 6.2832) * h]);
const bust = (w: number, h: number): P2[] => [[-w, 0], [w, 0], [w * 0.94, h * 0.55], [w * 0.58, h * 0.92], [w * 0.22, h], [-w * 0.22, h], [-w * 0.58, h * 0.92], [-w * 0.94, h * 0.55]];
/** One house: its middle, half its width, its depth, the height of the walls and of the ridge; the window (middle, half its width, from, to) and who sits in it. */
interface House { mid: number; half: number; deep: number; wall: number; ridge: number; roof: string; lean: number; win: [number, number, number, number]; bar: number; door: number; stack: P2; who: (q: Paper) => void }
const HOUSES: House[] = [
  { mid: 0, half: 0.40, deep: 0.74, wall: 1.66, ridge: 2.08, roof: '#8b9a52', lean: -0.02, win: [0.0, 0.25, 1.02, 1.60], bar: 0, door: -0.1, stack: [0.20, 1.72], // a crown of three points: your child
    who: (q) => { q.ink('#1d2a14', Stuff.Card).cut(bust(0.13, 0.17), 0.006).cut(disc(0, 0.235, 0.082), 0.006).ink('#6b4a10', Stuff.Card).cut([[-0.088, 0.275], [0.088, 0.275], [0.112, 0.43], [0.045, 0.345], [0, 0.45], [-0.045, 0.345], [-0.112, 0.43]], 0.006); } },
  { mid: 0, half: 0.50, deep: 0.82, wall: 1.0, ridge: 1.44, roof: '#c0672f', lean: 0.03, win: [0.10, 0.26, 0.34, 0.94], bar: 0.44, door: -0.32, stack: [0.24, 1.10],
    who: (q) => { q.ink('#33190e', Stuff.Card).cut(bust(0.155, 0.18), 0.006).cut(disc(0.0, 0.255, 0.078, 0.086), 0.006); } },
  { mid: 0.36, half: 0.78, deep: 0.92, wall: 1.28, ridge: 1.92, roof: '#cf8f95', lean: 0.015, win: [0.10, 0.36, 0.74, 1.24], bar: 0, door: 0.86, stack: [0.86, 1.35], // a bun: your mother
    who: (q) => { q.ink('#3a1c26', Stuff.Card).put([-0.04, 0, 0], [0, 0, 0], (k) => k.cut(bust(0.165, 0.17), 0.006).cut(disc(0, 0.245, 0.084, 0.09), 0.006).cut(disc(0.05, 0.352, 0.052), 0.006)); } },
];
function shape(): Paper {
  const p = new Paper(), WALL = '#f4ecd9', PEN = '#4a4640';
  HOUSES.forEach((h, i) => p.put([(i - 1) * APART, 0, 0], [0, i === 1 ? 0.10 : 0, h.lean], (q) => { // whoever cut them had no ruler
    const z = h.deep / 2, rise = h.ridge - h.wall, a = Math.atan2(rise, h.half), long = Math.hypot(rise, h.half) + 0.13, [mid, w, y, top] = h.win, b = 0.035, f = z + 0.014;
    q.ink(WALL).box(h.half * 2, h.wall + 0.5, h.deep, '', [h.mid, -0.5, 0]); for (const s of [z - 0.02, 0.02 - z]) q.ink(WALL).put([h.mid, h.wall - 0.01, s], [0, 0, 0], (k) => k.cut([[-h.half, 0], [h.half, 0], [0, rise]], 0.04));
    q.ink(h.roof, Stuff.Card); for (const s of [-1, 1]) q.put([h.mid, h.ridge, 0], [0, 0, s * a], (k) => k.box(long, 0.055, h.deep + 0.22, '', [s * (0.03 - long / 2), -0.02, 0]));
    q.ink('#a98468', Stuff.Card).put([h.stack[0], h.stack[1], -0.14], [0, 0, -0.05], (k) => k.box(0.16, 0.50, 0.16)); // the chimney
    q.ink('#8f7a60', Stuff.Card).put([h.door, 0, z + 0.008], [0, 0, 0.02], (k) => k.box(0.19, 0.42, 0.014)); // the door
    // the window, larger than it would be, and in it somebody
    q.ink(PEN, Stuff.Card).face([mid - w - b, y - b, f - 0.006], [mid + w + b, y - b, f - 0.006], [mid + w + b, top + b, f - 0.006], [mid - w - b, top + b, f - 0.006]);
    q.ink('#ff9a38', Stuff.Light).face([mid - w, y, f], [mid + w, y, f], [mid + w, top, f], [mid - w, top, f]);
    if (h.bar) q.ink(PEN, Stuff.Card).face([mid - w, y + h.bar, f + 0.004], [mid + w, y + h.bar, f + 0.004], [mid + w, y + h.bar + 0.028, f + 0.004], [mid - w, y + h.bar + 0.028, f + 0.004]);
    q.put([mid, y, f + 0.008], [0, 0, 0], h.who);
  }));
  return p;
}

export function* createHearth(stage: Stage): Work<Batch[]> {
  const place = onPlanet(0, ARC, 0), U = MOST / HIGH, when = (f: { beat: number }): boolean => f.beat >= PLANET;
  const house = stage.batch('hearth', shape().mesh(stage.gl), [{ pos: place.pos, rot: place.rot, size: [U, U, U], glow: 5e-4, seed: 0.37 }], { rise: 'none', crooked: 0, when, act: `${HEARTH}
void act(inout vec3 p, inout vec3 n, inout One i) {
  roll(i); float g = whose(a_pos.x), k = warm(); p = stead(g, a_pos.xyz - vec3(g * ${APART}.0, 0.0, 0.0), tall(i.pos), n) * (1.0 - gone(i.pos));
  if ((a_ink >> 24) != 5u) { vec3 c = vec3(uvec3(a_ink, a_ink >> 8, a_ink >> 16) & 255u) / 255.0; float w = k; i.tint = dot(c, vec3(0.3333)) > 0.32 ? mix(vec3(0.95, 0.95, 0.94) / c, vec3(1.0), w) : vec3(mix(3.6, 1.0, w)); float d = past() ? 1.0 : smoothstep(0.1, 0.6, uSince - ${WINDOWS[2].toFixed(2)}) * step(${PLANET}.0 - 0.999, uStory), e = c.g > 0.8 ? 0.42 : 0.13; /* a dark house is dark as a whole; when all are, the night has them */ i.tint *= mix(e * (1.0 - 0.9 * d), 1.0, smoothstep(0.0, 0.7, burns(g))); if (d > 0.99) p = vec3(0.0); return; } // so little light means: stays paper
  float b = burns(g); if (past() || b < 0.01 && uSince > ${(WINDOWS[2] + 0.6).toFixed(2)}) p = vec3(0.0); i.glow = max(0.66 * b, 1e-4); i.tint = mix(vec3(0.16, 0.20, 0.30), vec3(1.0), smoothstep(0.0, 0.25, b)); if (g == 0.0) i.tint = mix(vec3(0.12, 0.42, 2.2), i.tint, k); // in 2048 it was cold in yours
}` });
  yield;
  // The lights (seed: which). The windows fall on the pool, on the trees and on the white walls near by; and from below on the bead that hangs over the roof (own: nothing under this lamp gets any).
  // When it is dark a soft one stays on the bead and the end of the thread: they are the next thing one sees, as the cord of the lamp of 2076.
  const light = lamps(stage, 'hearth.light', [
    ...[0.05, 0.15, 0.25].map((seed) => ({ pos: place.pos, rot: place.rot, size: [U, U, U] as [number, number, number], tint: [1, 0.55, 0.20] as [number, number, number], glow: 1, seed })),
    { pos: place.pos, rot: place.rot, size: [270, 390, 560], tint: [1, 0.74, 0.44], glow: 0.55, seed: 0.5, own: [0, 1, 1e4, 1e4] },
    { pos: [0, LINE_END, 0], size: [640, 340, 900], tint: [1, 0.92, 0.80], glow: 0.75, seed: 0.9 },
  ], { when: (f) => f.beat === PLANET || (f.beat === PLANET + 1 && f.since < 2.6), act: `${HEARTH}
void act(inout vec3 p, inout vec3 n, inout One i) {
  if (i.seed < 0.3) { roll(i); float u = tall(i.pos), g = floor(i.seed * 10.0) - 1.0; p = spin(i.rot, stead(g, g < 0.0 ? vec3(0.0, 1.28, 0.62) : g > 0.0 ? vec3(0.10, 0.98, 0.70) : vec3(0.13, 0.62, 0.62), u, n)); i.size = (g == 0.0 ? vec3(2.8, 0.94, 2.6) : vec3(1.5, 1.5, 2.2)) * u; i.glow = (g == 0.0 ? 0.8 * warm() : 0.06 + 0.54 * warm()) * burns(g); return; }
  float there = past() ? (i.seed < 0.7 ? 0.0 : 1.0 - smoothstep(1.4, 2.6, uSince)) : uStory <= ${PLANET - 1}.0 ? 0.0 : smoothstep(3.6, 3.75, uSince);
  if (i.seed < 0.7) { roll(i); p = spin(i.rot, vec3(24.0, 300.0, 40.0)); i.glow *= burns(0.0) * there; } else { if (past()) i.size.y = mix(i.size.y, 900.0, smoothstep(0.2, 1.2, uSince)); p = vec3(-440.0, 150.0 + fall(), 700.0) + (past() ? vec3(0.0, ${(big(BEAD)[1] - LINE_END).toFixed(1)}, ${big(BEAD)[2].toFixed(1)}) * smoothstep(0.1, 2.3, uSince) : vec3(0.0)); /* in the room it goes up with the bead to the lamp there */ i.glow *= there; }
}` });
  // The bead of the last thread. It comes down as the threads become one, and swings a little over the roof. Wood, wider than high, or one takes it for a moon. In the room the scene kitchen draws it.
  const wood = new Paper().ink('#b9824c', Stuff.Card).turn(Array.from({ length: 19 }, (_, i): [number, number] => { const a = 0.10 + (i / 18) * (Math.PI - 0.20); return [Math.sin(a), Math.cos(a)]; }).reverse(), 44).mesh(stage.gl);
  const bead = stage.batch('hearth.bead', wood, [{ pos: [0, LINE_END, 0], size: [204, 182, 204], glow: 5e-4, seed: 0.6 }], { rise: 'none', crooked: 0, when: (f) => f.beat === PLANET && f.since > 3.6 && f.since < HOLD, act: `${HEARTH}
${SWAY}
void act(inout vec3 p, inout vec3 n, inout One i) { float s = sway(), a = s * 0.005; vec4 q = vec4(0.0, 0.0, sin(a * 0.5), cos(a * 0.5)); i.pos += vec3(s, fall(), 0.0); p = spin(q, a_pos.xyz * i.size); n = spin(q, normalize(a_nor.xyz / i.size)); }` });
  return [house, light, bead];
}
