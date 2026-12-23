/**
 * Paper people for the house and the square: flat card, no faces, turning on pins in shoulder, elbow, hip and knee.
 * One mesh holds one figure with everything it may wear or hold; what an act does not need is folded away. All movement is GLSL: an act
 * swings between two poses, an instance knows its act, when it comes and goes, and through which door.
 *
 * Metres of a grown-up of 1.72 m, facing +x. Hip at 0.86, shoulders at 1.37, elbow 0.27 below, knee 0.42 below the hip.
 */
import { Paper } from '../../kit/paper';

/** What a vertex belongs to (a_part). */
const PART = { torso: 1, head: 2, crop: 3, bun: 4, long: 5, cap: 6, beard: 7, armR: 8, foreR: 9, armL: 10, foreL: 11, thighR: 12, shinR: 13, thighL: 14, shinL: 15, skirt: 16, box: 17, stool: 18, book: 19, violin: 20, brush: 21, can: 22, wool: 23, ball: 24, pins: 25, scarf: 26, /** what looks out of a box */ plant: 27, frame: 28, mugs: 29, light: 30 };

/** lean, head, height of the hip, thighs towards us | right shoulder, elbow, left shoulder, elbow | right hip, knee, left hip, knee (degrees; + = forward) */
const POSE: Record<string, number[]> = {
  stand: [0, 0, 0.86, 0, 9, 12, -9, -8, 3, 0, -3, 0], idle: [2, 4, 0.858, 0, 14, 18, -6, -4, 4, -2, -4, 0], walk: [3, 0, 0.85, 0, -26, 22, 28, 26, 27, -8, -24, -20], stride: [3, 0, 0.85, 0, 28, 26, -26, 22, -24, -20, 27, -8],
  up: [0, -4, 0.86, 0, 158, 12, -158, -12, 6, 0, -6, 0], up2: [0, 4, 0.86, 0, 138, 30, -174, -4, 10, -6, -8, 0], stretch: [-7, -14, 0.87, 0, 168, -10, -186, 14, 4, 0, -5, 0], yawn: [4, 4, 0.85, 0, 128, 62, -128, -62, 2, 0, -3, 0],
  low: [6, -10, 0.82, 0, 118, 26, 104, 30, 14, -16, -10, -6], high: [-7, -20, 0.87, 0, 166, 8, 156, 12, 6, 0, -8, 0], fly: [0, -6, 0.86, 0, 108, 14, -112, -10, 34, -12, -36, 10], fly2: [4, 4, 0.86, 0, 146, 4, -150, -8, 20, -30, -52, 0],
  jump: [0, 0, 0.86, 0, 128, 24, -132, -20, 24, -44, -20, -40], land: [6, 6, 0.74, 0, 84, 30, -70, -20, 44, -78, -8, -52],
  swing: [9, 10, 0.83, 0, 152, 26, -58, -46, 34, -30, -14, -4], swing2: [-11, -8, 0.85, 0, 62, 44, -150, -30, 10, 0, -40, -34], hold: [-2, 0, 0.86, 0, 86, 34, 62, 62, 8, -6, -8, -4], hold2: [-2, -4, 0.85, 0, 92, 26, 56, 66, -8, -10, 12, -4],
  hug: [5, 12, 0.86, 0, 84, 38, 66, 54, 4, 0, -6, 0], hug2: [2, 16, 0.86, 0, 78, 48, 62, 60, 6, 0, -4, 0], reach: [4, -6, 0.86, 0, 96, 8, 20, 30, 5, 0, -6, 0], point: [2, -10, 0.86, 0, 116, 4, -14, -20, 5, 0, -6, 0],
  lean: [24, 6, 0.84, 0, 64, 12, 48, 18, 8, -6, -14, 4], lean2: [28, 10, 0.835, 0, 52, 34, 58, 6, 8, -6, -14, 4], stir: [5, 14, 0.86, 0, 52, 44, 30, 50, 3, 0, -4, 0], stir2: [6, 14, 0.86, 0, 66, 22, 30, 50, 3, 0, -4, 0],
  paint: [2, -4, 0.86, 0, 98, 12, 24, 40, 6, 0, -6, 0], paint2: [6, 2, 0.86, 0, 78, 34, 24, 40, 6, 0, -6, 0], bow: [-2, 14, 0.86, 0, 68, 88, 92, 24, 6, 0, -6, 0], bow2: [2, 16, 0.86, 0, 86, 46, 94, 22, 8, -4, -8, 0],
  hang: [-3, -12, 0.87, 0, 152, 10, 140, 16, 4, 0, -4, 0], hang2: [2, -4, 0.86, 0, 126, 30, 146, 8, 4, 0, -4, 0], hat: [0, 0, 0.86, 0, 142, 96, -30, -60, 4, 0, -6, 0], hat2: [-3, -6, 0.86, 0, 150, 84, -40, -50, 8, -6, -6, 0],
  sit: [3, 6, 0.46, 0, 40, 46, 26, 52, 84, -84, 78, -78], talk: [6, 0, 0.46, 0, 74, 34, 28, 50, 84, -84, 78, -78], think: [12, 14, 0.46, 0, 42, 112, 48, 34, 84, -84, 76, -72], move: [16, 12, 0.46, 0, 72, 14, 48, 34, 84, -84, 76, -72],
  read: [-4, 14, 0.46, 0, 44, 78, 38, 84, 80, -72, 76, -80], sew: [10, 18, 0.46, 0, 56, 34, 48, 40, 84, -84, 78, -78], sew2: [11, 19, 0.46, 0, 50, 44, 54, 30, 84, -84, 78, -78], wrestle: [14, 4, 0.46, 0, 82, 62, 40, 40, 84, -84, 78, -78], wrestle2: [8, 0, 0.46, 0, 66, 86, 40, 40, 84, -84, 78, -78],
  keys: [2, 6, 0.47, -80, 40, 26, -30, -34, 4, 0, -4, 0], keys2: [-2, 6, 0.47, -80, 28, 40, -42, -22, 4, 0, -4, 0], lap: [0, 0, 0.47, 82, 22, -34, -22, 34, 5, -3, -5, 3], lap2: [2, 6, 0.47, 82, 26, -30, -20, 34, 5, -3, -5, 3], floor: [6, 0, 0.2, 60, 30, 20, -34, -10, 24, -100, -24, 100], floor2: [2, -8, 0.2, 60, 60, 40, -34, -10, 24, -100, -24, 100],
  flat: [0, 0, 0.86, 0, 6, 10, -4, 4, 2, 0, -2, 0], flatread: [0, -8, 0.86, 0, 88, 14, 82, 20, 2, 0, -30, -40], ride: [6, -4, 0.46, 0, 66, 20, 58, 26, 58, -70, 50, -64], ride2: [-8, 6, 0.46, 0, 78, 8, 70, 12, 50, -50, 42, -46], hand: [0, 0, 0.86, 0, 180, 0, 176, 2, 14, -24, -20, 0], hand2: [2, 0, 0.86, 0, 178, 0, 182, 0, 28, -10, -30, -20],
  cello: [4, 10, 0.46, 0, 44, 22, 70, 74, 76, -84, 58, -86], cello2: [2, 12, 0.46, 0, 74, 2, 66, 80, 76, -84, 58, -86],
  slump: [22, 20, 0.46, 0, 67, 118, 62, 50, 84, -84, 78, -78], slump2: [27, 27, 0.455, 0, 71, 116, 66, 48, 84, -84, 78, -78], scrawl: [25, 24, 0.46, 0, 66, 44, 58, 50, 84, -84, 78, -78], scrawl2: [27, 26, 0.46, 0, 58, 58, 60, 48, 84, -84, 78, -78], gape: [-9, -20, 0.47, 0, 152, 34, 138, 52, 84, -80, 78, -74],
  doze: [50, 26, 0.45, 0, 120, 24, 112, 36, 84, -84, 78, -78], doze2: [47, 26, 0.45, 0, 118, 24, 110, 36, 84, -84, 78, -78], phone: [5, 12, 0.86, 0, 66, 138, 6, 22, 6, 0, -8, 0], phone2: [-3, 4, 0.86, 0, 62, 140, 46, 44, 9, -4, -8, 0], tug: [8, -14, 0.86, 0, 92, 6, 10, 14, 6, 0, -8, 0], tug2: [-4, -8, 0.86, 0, 78, 22, 4, 8, 10, -4, -12, 0],
  bath: [-6, 6, 0.3, 0, 60, 70, 40, 60, 90, 0, 90, 0], bath2: [-8, -6, 0.3, 0, 130, 30, 40, 60, 90, 0, 90, 0], box: [0, 3, 0.46, 84, 27, -46, -27, 46, 4, -2, -4, 2],
};
type Act = [a: string, b: string, /** swings a second */ hz: number, /** metres up and down */ hop?: number, /** radians a second round its own axis; 100 + r = in circles of r metres */ spin?: number, /** lies or stands on its head, degrees */ roll?: number, /** stands on something, metres */ lift?: number, /** what it holds */ holds?: string];
/** Everything people do here. */
export const ACT: Record<string, Act> = {
  walk: ['walk', 'stride', 1.6], stand: ['stand', 'idle', 0.25], talk: ['sit', 'talk', 0.55], cook: ['stir', 'stir2', 1.3], hop: ['jump', 'land', 1.1, 0.2], lean: ['lean', 'lean2', 0.3], build: ['lean', 'lean2', 0.7], nap: ['flat', 'flat', 0.2, 0, 0, 90, -0.28], sit: ['lap', 'lap2', 0.3],
  cheer: ['up', 'up2', 1.4, 0.05], play: ['keys', 'keys2', 1.7], fiddle: ['bow', 'bow2', 1.0, 0, 0, 0, 0, 'violin'], jump: ['jump', 'up2', 1.0, 0.3, 0, 0, 0.5], paint: ['paint', 'paint2', 0.7, 0, 0, 0, 0, 'brush'], read: ['read', 'read', 0.2, 0, 0, 0, 0, 'book'], look: ['reach', 'point', 0.3, 0, 0, 0, 0.08], bath: ['bath', 'bath2', 0.35, 0, 0, 0, 0.12],
  throw: ['low', 'high', 0.62], fly: ['fly2', 'fly', 0.62, 0.62, 0, 0, 1.0], ride: ['ride', 'ride2', 0.7, 0, 0, 0, 0.2], lie: ['flatread', 'flatread', 0.2, 0, 0, 90, -0.24, 'book'], sew: ['sew', 'sew2', 2.2], turn: ['hold2', 'swing2', 0.4, 0, 1.4], point: ['point', 'reach', 0.4], rock: ['lean', 'reach', 0.4], hug: ['hug', 'hug2', 0.3],
  gaze: ['lean', 'lean', 0.2], chess: ['think', 'move', 0.18], paper: ['hang', 'hang2', 0.6, 0, 0, 0, 0.55], waltz: ['hold', 'hold2', 0.9, 0.03, 100.17], toss: ['high', 'low', 0.6], dress: ['hat', 'hat2', 0.4], hang: ['hang', 'hang2', 0.5], knit: ['sew', 'sew2', 1.8, 0, 0, 0, 0, 'wool'], warm: ['reach', 'stir', 0.3], peek: ['floor', 'floor2', 0.5],
  write: ['sew', 'sew2', 1.1], arm: ['wrestle', 'wrestle2', 0.5], dance: ['swing', 'swing2', 0.95, 0.09, 0.9], water: ['reach', 'stir2', 0.3, 0, 0, 0, 0, 'can'], handstand: ['hand', 'hand2', 0.6, 0, 0, 180, 0.0], whistle: ['paint2', 'reach', 0.35], stretch: ['stretch', 'yawn', 0.35], ball: ['stand', 'stand', 0.6, 0.45, 0, 0, 1.0, 'ball'],
  cello: ['cello', 'cello2', 0.7, 0, 0, 0, 0, 'stool'], box: ['box', 'box', 0.2, 0, 0, 0, 0, 'box'], host: ['lap', 'lap2', 0.3, 0, 0, 0, 0, 'stool'],
  tired: ['slump', 'slump2', 0.14], late: ['scrawl', 'scrawl2', 1.5], gape: ['slump', 'gape', 0.13], doze: ['doze', 'doze2', 0.22], phone: ['phone', 'phone2', 0.4], tug: ['tug', 'tug2', 0.55],
};
/** Seen from the front: shoulders and hips apart. The others stand sideways. */
const FRONT = ['hop', 'sit', 'cheer', 'play', 'jump', 'fly', 'dance', 'handstand', 'stretch', 'box', 'bath', 'turn', 'throw', 'peek', 'host'];
const NAMES = Object.keys(ACT), POSES = Object.keys(POSE);
export const actId = (name: string): number => { const i = NAMES.indexOf(name); if (i < 0) throw new Error(`no such act: ${name}`); return i; };

/** An outline without a rim, seen from the front only: for what is far away. */
export function leaf(p: Paper, z: number, o: [number, number][]): void {
  const mx = o.reduce((t, a) => t + a[0], 0) / o.length, my = o.reduce((t, a) => t + a[1], 0) / o.length, v = [[mx, my], ...o].map(([x, y]) => p['vert']([x, y, z], [0, 0, 1], 0, x, y, 0, 0)); o.forEach((_, i) => p['idx'].push(v[0], v[i + 1], v[((i + 1) % o.length) + 1]));
}
/** The figure. fine: 0 = only outlines, for slow machines, 1 = in a room, 2 = close to the lens. */
export function figure(fine: 0 | 1 | 2): Paper {
  const p = new Paper(), T = fine === 2 ? 0.018 : 0.02, n = [7, 12, 24][fine], cut = (part: number, z: number, o: [number, number][], c = '#ffffff', thick = T): void => { p.ink(c); if (fine) p.piece(part - 1).put([0, 0, z], [0, 0, 0], (q) => q.cut(o, thick)); else leaf(p.piece(part), z, o); };
  const round = (x: number, y: number, r: number, from = 0, to = 360, k = n): [number, number][] => Array.from({ length: k + (to - from < 360 ? 1 : 0) }, (_, i) => { const a = ((from + ((to - from) * i) / k) * Math.PI) / 180; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
  const strip = (x: number, y0: number, w0: number, y1: number, w1: number, end = 3): [number, number][] => [...round(x, y1, w1, 180, 360, end), ...round(x, y0, w0, 0, 180, end)]; // rounded card strip from y0 (top) to y1
  cut(PART.torso, 0, [[-0.125, 0.8], [0.125, 0.8], [0.135, 0.98], [0.165, 1.22], [0.165, 1.34], [0.115, 1.425], [0.045, 1.45], [0.04, 1.5], [-0.04, 1.5], [-0.045, 1.45], [-0.115, 1.425], [-0.165, 1.34], [-0.165, 1.22], [-0.135, 0.98]]);
  cut(PART.head, 0.004, round(0, 1.6, 0.128));
  cut(PART.crop, 0.018, [...round(-0.004, 1.606, 0.14, 38, 214, Math.max(5, n >> 1)), [-0.075, 1.56], [-0.05, 1.65], [0.05, 1.665]]);
  cut(PART.bun, 0.018, [...round(-0.004, 1.606, 0.138, 44, 222, Math.max(5, n >> 1)), [-0.06, 1.57], [-0.03, 1.665], [0.06, 1.675]]); cut(PART.bun, 0.012, round(-0.12, 1.725, 0.062, 0, 360, Math.max(6, n >> 1)));
  cut(PART.long, -0.012, [...round(0, 1.606, 0.146, 20, 180, Math.max(5, n >> 1)), [-0.165, 1.42], [-0.13, 1.29], [-0.02, 1.32], [0.02, 1.5]]);
  cut(PART.cap, 0.02, [[-0.142, 1.64], [0.2, 1.63], [0.2, 1.655], [0.128, 1.665], [0.1, 1.735], [0, 1.765], [-0.1, 1.735]]);
  cut(PART.beard, 0.018, [[0.128, 1.6], [0.13, 1.52], [0.06, 1.42], [-0.02, 1.46], [-0.05, 1.54], [0.03, 1.55], [0.06, 1.6]]);
  cut(PART.armR, 0.042, strip(0, 1.37, 0.05, 1.1, 0.043)); cut(PART.foreR, 0.05, [...round(0, 0.83, 0.055, 200, 340, 4), [0.052, 0.87], [0.085, 0.85], [0.095, 0.875], [0.05, 0.925], ...round(0, 1.1, 0.043, 0, 180, 3), [-0.036, 0.9]]);
  cut(PART.armL, -0.042, strip(0, 1.37, 0.05, 1.1, 0.043)); cut(PART.foreL, -0.05, [...round(0, 0.83, 0.055, 200, 340, 4), [0.052, 0.87], [0.085, 0.85], [0.095, 0.875], [0.05, 0.925], ...round(0, 1.1, 0.043, 0, 180, 3), [-0.036, 0.9]]);
  for (const [a, b, z] of [[PART.thighR, PART.shinR, 0.016], [PART.thighL, PART.shinL, -0.02]] as const) { cut(a, z, strip(0, 0.86, 0.075, 0.44, 0.058)); cut(b, z + 0.006 * Math.sign(z), [[-0.05, 0.0], [0.125, 0.0], [0.13, 0.035], [0.045, 0.085], ...round(0, 0.44, 0.056, 0, 180, 3)]); }
  cut(PART.skirt, 0.03, [[-0.2, 0.46], [0.2, 0.46], [0.13, 0.96], [-0.13, 0.96]]);
  {
    // bright raw cardboard, open, and in it what one takes along: nobody holds one of these who is only visiting
    const few = fine ? '' : 'xXyz'; // a slow machine gets only what is seen from the front
    p.piece(PART.box - 1).ink('#ecd0a0').box(0.44, 0.3, 0.34, fine ? 'Y' : 'Yz', [0, 0.54, 0.34]); p.piece(PART.box - 1).ink('#8f6a40').box(0.41, 0.004, 0.31, 'xXyzZ', [0, 0.79, 0.34]); p.piece(PART.box - 1).ink('#b98247').box(0.075, 0.2, 0.004, 'xXzyY', [0, 0.54, 0.511]); p.piece(PART.box - 1).box(0.445, 0.018, 0.004, 'xXyzY', [0, 0.822, 0.511]);
    for (const s of [-1, 1]) p.put([s * 0.22, 0.838, 0.34], [0, 0, s * -0.55], (q) => { q.piece(PART.box - 1).ink('#dcb980').box(0.13, 0.008, 0.33, few && 'xXyzZ', [s * 0.065, 0, 0]); });
    p.piece(PART.plant - 1).ink('#b5543a').box(0.13, 0.12, 0.12, few || 'y', [-0.08, 0.8, 0.36]); p.ink('#4f8a45'); for (const [x, y, a, l] of [[-0.08, 0.9, 0.05, 0.3], [-0.1, 0.9, 0.6, 0.25], [-0.06, 0.9, -0.55, 0.26], [-0.08, 0.9, 1.05, 0.17], [-0.08, 0.9, -1.0, 0.18]].slice(0, fine ? 5 : 3)) p.put([x, y, 0.37], [0, 0, a], (q) => { q.piece(PART.plant); leaf(q, 0, [[0, 0], [0.036, l * 0.45], [0, l], [-0.036, l * 0.45]]); });
    p.piece(PART.frame - 1).put([0.05, 0.76, 0.36], [0, 0, -0.16], (q) => { q.piece(PART.frame - 1).ink('#a8713f').box(0.24, 0.29, 0.02, few, [0, 0, 0]); q.piece(PART.frame - 1).ink('#f3ecdd').box(0.18, 0.23, 0.004, 'xXyYz', [0, 0.03, 0.011]); q.piece(PART.frame).ink('#6f8ca3'); leaf(q, 0.016, round(-0.03, 0.17, 0.034, 0, 360, fine ? 8 : 4)); q.ink('#c98273'); leaf(q, 0.016, [[-0.08, 0.05], [0.02, 0.05], [0, 0.13], [-0.06, 0.13]]); });
    p.piece(PART.mugs - 1).ink('#c8402c').box(0.095, 0.13, 0.09, few || 'y', [-0.1, 0.79, 0.4]); if (fine) p.piece(PART.mugs - 1).box(0.02, 0.07, 0.02, '', [-0.035, 0.82, 0.4]); p.piece(PART.mugs - 1).ink('#5f86a6').put([0.08, 0.76, 0.34], [0, 0, -0.2], (q) => { q.piece(PART.mugs - 1).box(0.05, 0.27, 0.18, few || 'y', [0, 0, 0]); q.piece(PART.mugs - 1).ink('#e6b84a').box(0.045, 0.24, 0.17, few || 'y', [0.05, 0, 0]); });
    p.piece(PART.light - 1).ink('#4a4640').box(0.02, 0.2, 0.02, few || 'yY', [0.03, 0.78, 0.36]); p.piece(PART.light - 1).ink('#d6a552').put([0.03, 0.95, 0.36], [0, 0, -0.18], (q) => { q.piece(PART.light - 1); q.turn([[0.125, 0], [0.06, 0.16]], fine ? 10 : 4, false); });
    p.piece(PART.stool - 1).ink('#b98d5f').box(0.36, 0.42, 0.34, 'Yy', [0, 0, 0]); p.piece(PART.stool - 1).box(0.4, 0.035, 0.38, '', [0, 0.4, 0]);
    p.piece(PART.book - 1).ink('#f6f0e2').put([0.05, 0.86, 0], [0, 0, -0.5], (q) => { q.box(0.2, 0.26, 0.02, '', [0.06, -0.03, 0.02]); q.piece(PART.book - 1).ink('#6f8ca3').box(0.21, 0.27, 0.02, '', [0.065, -0.035, 0.0]); });
    cut(PART.violin, 0.075, [[-0.06, 0.86], [0.05, 0.86], [0.09, 0.94], [0.05, 1.01], [0.08, 1.08], [0.03, 1.15], [-0.05, 1.15], [-0.09, 1.08], [-0.05, 1.01], [-0.09, 0.94]], '#a9683f', 0.04);
    p.piece(PART.brush - 1).ink('#e6cd92').box(0.02, 0.3, 0.02, '', [0.03, 0.62, 0.05]); p.piece(PART.can - 1).ink('#6f8ca3').box(0.17, 0.17, 0.14, '', [0.03, 0.62, 0.05]); p.piece(PART.can - 1).box(0.24, 0.03, 0.03, '', [0.17, 0.74, 0.05]);
    p.piece(PART.wool - 1).ink('#c98273').box(0.26, 0.2, 0.05, '', [0.1, 0.72, 0.06]); cut(PART.ball, 0.05, round(0, 0.86, 0.1, 0, 360, 10), '#d69a3a', 0.05);
    p.piece(PART.scarf - 1).ink('#ffffff').box(0.2, 0.06, 0.07, '', [0, 1.455, 0]); p.piece(PART.scarf - 1).put([-0.08, 1.2, 0.03], [0, 0, 0.12], (q) => q.box(0.07, 0.28, 0.02));
  }
  if (fine) { p.piece(PART.pins - 1).ink('#c9a24f'); for (const [x, y, z] of [[0, 1.37, 0.053], [0, 0.86, 0.027]]) p.put([x, y, z], [Math.PI / 2, 0, 0], (q) => { q.piece(PART.pins - 1); q.turn([[0.018, 0], [0, 0.008]], 6, false); }); }
  return p;
}

const rad = (d: number): string => ((d * Math.PI) / 180).toFixed(4), v4 = (a: (number | string)[]): string => `vec4(${a.map((x) => (typeof x === 'string' ? x : x.toFixed(4))).join(',')})`;
/**
 * The movement. Needs clock(). Calls:  vec3 q = a_pos; puppet(q, n, i, act, t, phase, from);  t = seconds on the clock, from = act before (blend 0..1)
 */
export const LIMBS = `
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
float h11(float n) { return fract(sin(n * 91.345) * 47453.5453); }
/** Bends one figure into a pose (see POSE for the three rows). wide: shoulders and hips apart (0 from the side, 1 from the front); big: the head; reach: longer arms. */
void limbs(inout vec3 q, inout vec3 m, int part, vec4 P, vec4 Q, vec4 L, float wide, float big, float reach, int holds) {
  bool right = part == 8 || part == 9 || part == 12 || part == 13 || part == 25 || part == ${PART.brush} || part == ${PART.can}, arm = part >= 8 && part <= 11 || part >= 19 && part <= 23, leg = part >= 12 && part <= 15; float side = right ? 1.0 : -1.0;
  if (part == 2 || part >= 3 && part <= 7) { q.y = 1.48 + (q.y - 1.48) * big; q.x *= big; q.xy = vec2(0.0, 1.47) + rot(q.xy - vec2(0.0, 1.47), -P.y); m.xy = rot(m.xy, -P.y); }
  if (arm) {
    q.y = 1.37 + (q.y - 1.37) * reach; vec2 s = vec2(0.0, 1.37), e = vec2(0.0, 1.37 - 0.27 * reach); float sh = right ? Q.x : Q.z, el = right ? Q.y : Q.w; vec2 v = q.xy - s; bool fore = part == 9 || part == 11 || part >= 19 && part <= 23;
    if (fore) { v = rot(q.xy - e, el); m.xy = rot(m.xy, el); v += e - s; }
    v = rot(v, sh); m.xy = rot(m.xy, sh); vec3 o = q; q.xy = s + v + vec2(side * wide * 0.135, 0.0);
    if (fore && holds == 17) { // along the sides of the box, and the fingers round its front edge: a box that is held
      float u = (e.y - o.y) / 0.27, along = clamp(u / 0.78, 0.0, 1.0), round_ = max(u - 0.78, 0.0) * 0.27, thick = o.z - side * 0.05; vec2 b = s + rot(e - s, sh) + vec2(side * 0.135, 0.0); m = u < 0.78 ? vec3(side, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
      q = vec3(side * (mix(abs(b.x), 0.236, along) - 1.25 * round_), mix(b.y, 1.10, along) + o.x, mix(0.02, 0.528, along)) + m * thick; }
  }
  if (part == 25) q.x += (q.y > 1.1 ? 0.135 : 0.075) * wide;
  if (!leg && part != 17 && part != 18 && part != 24 && part < 27) { q.xy = vec2(0.0, 0.86) + rot(q.xy - vec2(0.0, 0.86), -P.x); m.xy = rot(m.xy, -P.x); }
  if (part == 16) q.y = 0.96 + (q.y - 0.96) * (1.0 - 0.6 * step(0.3, abs(P.w)) - 0.4 * step(P.z, 0.6));
  if (leg) {
    vec2 h = vec2(0.0, 0.86), k = vec2(0.0, 0.44); float hp = right ? L.x : L.z, kn = right ? L.y : L.w; vec2 v = q.xy - h; float z = q.z; bool shin = part == 13 || part == 15;
    if (shin) { v = rot(q.xy - k, kn); m.xy = rot(m.xy, kn); }
    if (abs(P.w) > 0.01) { // sits towards us: the thigh comes out of the picture
      float c = cos(P.w), s = sin(P.w); if (shin) { v += vec2(0.0, -0.42 * c); z += 0.42 * s; } else { z += -v.y * s; v.y *= c; m = vec3(m.x, m.y * c + m.z * s, m.z * c - m.y * s); }
    } else if (shin) v += k - h;
    v = rot(v, hp); m.xy = rot(m.xy, hp); q = vec3(h + v + vec2(side * (0.035 + wide * 0.04), 0.0), z);
  }
  if (part == 17 || part >= 27) q.y += max(P.z - 0.46, 0.0) * step(16.5, float(holds)) * step(float(holds), 17.5); else if (part != 18 && part != 24) q.y += P.z - 0.86; // a box is carried as high as the hands are
}`;
export const PUPPET = `${LIMBS}
const vec4 POSE[${POSES.length * 3}] = vec4[](${POSES.flatMap((k) => { const a = POSE[k]; return [v4([rad(a[0]), rad(a[1]), a[2], rad(a[3])]), v4(a.slice(4, 8).map(rad)), v4(a.slice(8, 12).map(rad))]; }).join(',')});
const vec4 ACT[${NAMES.length * 2}] = vec4[](${NAMES.flatMap((k) => { const [a, b, hz, hop = 0, spin = 0, roll = 0, lift = 0, holds] = ACT[k]; return [v4([POSES.indexOf(a), POSES.indexOf(b), hz, hop]), v4([spin, rad(roll), lift, holds ? PART[holds as keyof typeof PART] : 0])]; }).join(',')});
const float FRONT[${NAMES.length}] = float[](${NAMES.map((k) => (FRONT.includes(k) ? '1.0' : '0.12')).join(',')});
/** One figure in one act. q: place in the figure, m: its normal; both come back moved. walk: 1 = on its way in, -1 = jumps for joy, whatever it did. */
void puppet(inout vec3 q, inout vec3 m, int part, int act, float t, float phase, float walk, float big) {
  float joy = max(-walk, 0.0); walk = max(walk, 0.0); float wide = mix(mix(FRONT[act], 0.12, walk), 1.0, joy); vec4 A = ACT[act * 2], B = ACT[act * 2 + 1], W = ACT[0]; float w = 0.5 - 0.5 * cos(6.2832 * (t * A.z + phase)); int a = int(A.x) * 3, b = int(A.y) * 3;
  vec4 P = mix(POSE[a], POSE[b], w), Q = mix(POSE[a + 1], POSE[b + 1], w), L = mix(POSE[a + 2], POSE[b + 2], w);
  if (walk > 0.0) { float g = 0.5 - 0.5 * cos(6.2832 * (t * W.z + phase)); P = mix(P, mix(POSE[int(W.x) * 3], POSE[int(W.y) * 3], g), walk); Q = mix(Q, mix(POSE[int(W.x) * 3 + 1], POSE[int(W.y) * 3 + 1], g), int(B.w) == 17 ? 0.0 : walk); L = mix(L, mix(POSE[int(W.x) * 3 + 2], POSE[int(W.y) * 3 + 2], g), walk); }
  if (joy > 0.0) { const int U = ${NAMES.indexOf('cheer') * 2}; int u = int(ACT[U].x) * 3, v = int(ACT[U].y) * 3; float g = 0.5 - 0.5 * cos(6.2832 * (t * 1.9 + phase)); P = mix(P, mix(POSE[u], POSE[v], g), joy); Q = mix(Q, mix(POSE[u + 1], POSE[v + 1], g), joy); L = mix(L, mix(POSE[u + 2], POSE[v + 2], g), joy); }
  limbs(q, m, part, P, Q, L, wide, big, 1.0, int(B.w)); if (part == 18 && walk > 0.4) q = vec3(0.0);
  if (B.y != 0.0) { q.xy = vec2(0.0, 0.86) + rot(q.xy - vec2(0.0, 0.86), B.y); m.xy = rot(m.xy, B.y); }
  float air = abs(sin(3.14159 * (t * A.z + phase))); q.y += (B.z + A.w * air * (A.w > 0.5 ? air * 0.4 + 0.6 : 1.0)) * (1.0 - walk) + joy * 0.16 * abs(sin(6.2832 * (t * 1.9 + phase)));
  if (B.x > 50.0) { float g = 6.2832 * t * 0.32 + phase * 6.2832, r = B.x - 100.0; q.xz = rot(q.xz, -g) + vec2(cos(g), sin(g)) * -r; m.xz = rot(m.xz, -g); }
  else if (B.x > 0.0) { float g = sin(t * B.x + phase * 6.0) * 1.3 * (1.0 - walk); q.xz = rot(q.xz, g); m.xz = rot(m.xz, g); }
}
/** Does this figure show this part? hair 0..4, skirt, and what the act holds. */
bool shows(int part, int act, float look, bool child) {
  if (part >= 3 && part <= 7) { int h = int(look * 5.0); if (child && h == 4) h = 0; return part - 3 == h; }
  int holds = int(ACT[act * 2 + 1].w); if (part == 24) return holds == 24; if (holds == 24) return false;
  if (part >= 27) return holds == 17 && part - 27 == int(fract(look * 11.0) * 4.0); if (part == 16) return fract(look * 17.0) > 0.62; if (part == 26) return fract(look * 29.0) > 0.7;
  if (part == 18) return holds == 18 || holds == 17 || holds == 19 && fract(look * 7.0) > 2.0 || holds == 23; return part < 17 || part == 25 || part == holds;
}
/** Colour of a part: coloured card for the clothes (tint), one of six papers for skin, another for hair and trousers. */
vec3 dyed(int part, vec3 shirt, float look, bool old) {
  float a = h11(look * 3.1 + 0.7), b = h11(look * 5.7 + 1.9), c = h11(look * 9.3 + 4.1);
  if (part == 2 || part == 9 || part == 11) return a < 0.2 ? vec3(0.945, 0.875, 0.765) : a < 0.45 ? vec3(0.90, 0.78, 0.63) : a < 0.65 ? vec3(0.79, 0.62, 0.46) : a < 0.82 ? vec3(0.60, 0.43, 0.32) : vec3(0.42, 0.30, 0.24);
  if (part >= 3 && part <= 5 || part == 7) return old ? vec3(0.88, 0.86, 0.82) : b < 0.35 ? vec3(0.25, 0.21, 0.19) : b < 0.6 ? vec3(0.42, 0.29, 0.21) : b < 0.8 ? vec3(0.62, 0.42, 0.24) : vec3(0.82, 0.66, 0.40);
  if (part == 6 || part == 26) return c < 0.33 ? vec3(0.44, 0.55, 0.64) : c < 0.66 ? vec3(0.84, 0.62, 0.30) : vec3(0.93, 0.88, 0.78);
  if (part >= 12 && part <= 15) return c < 0.3 ? vec3(0.32, 0.34, 0.38) : c < 0.55 ? vec3(0.45, 0.36, 0.29) : c < 0.8 ? vec3(0.36, 0.44, 0.50) : vec3(0.72, 0.58, 0.40);
  if (part == 1 || part == 8 || part == 10 || part == 16) return shirt; if (part == 17) return b < 0.34 ? vec3(1.0) : b < 0.67 ? vec3(0.92, 0.88, 0.83) : vec3(1.05, 1.04, 1.03); return vec3(1.0); // no two boxes alike: in a row each stays a box
}
`;
