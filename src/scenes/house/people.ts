/** Who is in the house when: at three everybody comes home; after three nights half the rooms are black and the others full. */
import type { Inst } from '../../contracts';
import { rng, type Vec3 } from '../../math';
import { leave } from './lamps';
import { DESKS, lateIn } from './night';
import { BACK, NIGHT, out, type Person, type Room, ROOMS } from './plan';
import { actId } from './puppet';

export const SHIRT: Record<string, string> = { c: '#efe3cb', y: '#e6b84a', o: '#d69a3a', s: '#7e9470', b: '#6f8ca3', r: '#c98273', k: '#b98d5f', d: '#5b6770' };
export const rgb = (c: string): Vec3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3;
const TALL = { A: 1, O: 0.94, T: 0.86, C: 0.62 };
/** How far from the back wall an act takes place (default 1.25). */
const DEPTH: Record<string, number> = { talk: 1.46, chess: 1.46, sew: 1.46, write: 1.42, arm: 1.46, read: 1.46, cello: 1.3, cook: 0.95, play: 1.0, paint: 1.35, lean: 1.02, build: 1.02, look: 1.75, hop: 1.95, dance: 1.55, throw: 1.4, fly: 1.42, nap: 1.02, lie: 0.62, jump: 0.62, bath: 0.92, ride: 1.6, peek: 1.95, waltz: 1.6, sit: 1.05, paper: 0.8, hang: 1.05, warm: 1.1, handstand: 1.85, turn: 1.4, toss: 1.7, ball: 1.7, water: 1.5, rock: 1.55, hug: 1.7, cheer: 1.7 };

/** moves: comes from a room that has gone dark, with a box; the others live here. */
interface Seat { p: Person; from: number; look: number; moves?: boolean }
/** They come through the door with their boxes just before the lamp says why ('No work. No pay.', 9.4). */
const ARRIVE = 8.95;
/** Where everybody ends up: the people of a dark room sit in the emptiest lit room next door. Who comes to your mother's table is up to mother/table.ts. */
function neighbours(): Map<number, Seat[]> {
  const at = new Map<number, Seat[]>(), find = (col: number, floor: number): number => (col < 0 || col > 4 || floor < 0 || floor > 9 ? -1 : floor * 5 + col);
  for (const r of ROOMS) if (!r.night) at.set(r.i, r.people.filter((p) => p.act !== 'ball').map((p, k) => ({ p, from: p.act === 'dance' ? 9.15 : NIGHT[3] + 0.1 + ((r.i * 0.37 + k * 0.2) % 0.3), look: lookOf(r, k) })));
  for (const r of [...ROOMS].filter((q) => q.night).sort((a, b) => a.night - b.night)) r.people.filter((p) => p.act !== 'ball').forEach((p, k) => {
    const near = [find(r.col - 1, r.floor), find(r.col + 1, r.floor), find(r.col, r.floor - 1), find(r.col, r.floor + 1)].filter((i) => at.has(i)).sort((a, b) => at.get(a)!.length - at.get(b)!.length);
    at.get(near[0])!.push({ p, from: ARRIVE + ((r.i * 0.618) % 1) * 0.9 + k * 0.28, look: lookOf(r, k), moves: true });
  });
  return at;
}
const lookOf = (r: Room, k: number): number => (r.i * 0.6180339 + k * 0.7548777 + 0.137) % 1;
/** own: act + phase, comes (below 0: has been here all night, and is glad that many seconds after the gate, less 1), goes (+ 1000: was at the table until now), metres to the door or the chair it comes from (0: is simply there). */
const one = (p: Person, pos: Vec3, act: string, phase: number, comes: number, goes: number, door: number, look: number, k = 1): Inst => ({ pos, size: [TALL[p.size] * k * (p.flip ? -1 : 1), TALL[p.size] * k, TALL[p.size] * k], tint: rgb(SHIRT[p.colour]), seed: look, own: [actId(act) + phase, comes, goes, door] });

export function everybody(): Inst[] {
  const list: Inst[] = [];
  for (const r of ROOMS) { // at three
    const n = rng(r.i * 17 + 1), phase = n() * 0.98; let turn = 0;
    r.people.forEach((p, k) => {
      const z = DEPTH[p.act] ?? 1.25, pair = ['throw', 'fly', 'waltz', 'toss', 'ball', 'hug'].includes(p.act), lie = p.act === 'nap' || p.act === 'lie' || p.act === 'bath', late = lateIn(r, k), until = r.night ? out(r) : p.act === 'dance' ? 9.15 : NIGHT[3] + 0.1 + ((r.i * 0.37 + k * 0.2) % 0.3);
      const ph = p.act === 'waltz' ? (turn++ ? 0.5 : 0) : pair ? phase : n() * 0.98;
      list.push(one(p, [r.at[0] + p.x, r.at[1], BACK + z], p.act, ph, late ? late.goes : lie && p.size === 'C' ? 0 : r.opens + k * 0.17, until + (late ? 1000 : 0), lie ? 0 : (late ? late.x : r.door) - p.x || 0.01, lookOf(r, k), 0.97 + n() * 0.07));
    });
  }
  for (const d of DESKS) for (const l of d.late) { const p = d.r.people[l.k]; list.push(one({ ...p, flip: l.side < 0 }, [d.r.at[0] + l.x, d.r.at[1], BACK + l.z], l.act, (d.r.i * 0.37 + l.k * 0.21) % 0.98, -1 - l.joy, l.goes, 0, lookOf(d.r, l.k))); } // the night before
  for (const [i, seats] of neighbours()) { // and then for good
    // shoulder to shoulder in front of the table, all looking at us: a row of boxes, to be read in a room as large as a fingernail. Who finds no place sits on the table
    const r = ROOMS.find((q) => q.i === i)!, n = rng(i * 23 + 9), front = Math.min(seats.length, 4), wide = seats.slice(0, front).map((s) => 0.43 + 0.2 * TALL[s.p.size]), all = wide.reduce((a, b) => a + b, 0); let x = -all / 2;
    seats.forEach((s, k) => {
      const back = k >= front, at = back ? (k - front ? -0.29 : 0.27) : (x += wide[k]) - wide[k] / 2;
      list.push(one({ ...s.p, flip: n() > 0.5 }, [r.at[0] + at + (n() - 0.5) * 0.02, r.at[1] + (back ? 0.33 : 0), BACK + (back ? 1.42 : 1.99 + (k % 2 ? 0.02 : -0.02))], s.moves ? 'box' : 'host', n() * 0.98, s.from, leave(i) + 0.05, s.moves && !back ? r.door - at || 0.01 : 0, s.look));
    });
  }
  return list;
}
