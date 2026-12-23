/**
 * Who lives where. Forty-nine rooms in one line each, bottom left to top right; the fiftieth (floor 4, middle) is your
 * mother's and belongs to the scene mother. Everything the house needs later - lamps, doors, people, who goes dark and where they go - is read from here.
 *
 *   wall lamp | things | people          thing = name x,z !      person = size colour : act x !        ! = turned the other way
 *   wall: colour letter, pattern letter (- none, i stripes, o dots, w panels, d diamonds)      lamp: kind (c cone, g paper globe, s standing), its x
 */
import { HOUSE } from '../../contracts';
import { rng, type Vec3 } from '../../math';

export const DEEP = 2.6, BACK = HOUSE.open - DEEP; // the other rooms are shallower than hers: behind them runs the staircase
export const FLOORS = HOUSE.high, WIDE = HOUSE.wide;

const HOUSEHOLDS = `
s- c.1  | table.1 chair-.72 chair.92! wardrobe-.85 pict.2,1.5 clock.95 | Ao:talk-.62 Os:talk.82!
ki c-.2 | counter-.55 cups-.5 table.62 pict.7,1.6 plant1.05 | Ab:cook-.3! Ck:hop.62
dw c0   | desk.1 mail-.85 bike.95 pict.2,1.62 rug0 | Ad:lean.35!
bo c.15 | table.1 chair-.75 books.85 train.1 pict-.35,1.6 | Cr:build-.62 Ay:build.72!
c- s.95 | sofa-.35 rug0 pict-.4,1.55 plant1.12 round.62 | Oy:nap-.35 Tk:sit.5
bi c0   | table0 chair-.82 chair.82! pict0,1.62 clock-.9 cake0 | Ar:cheer-.78 Ay:cheer.8! Cs:hop.32
yw c-.2 | piano-.45 stool-.4 pict.65,1.6 plant1.08 cello.6 | Ab:play-.4! As:fiddle.62
r- c.3  | bed-.45 table.72 pict-.5,1.55 lampion.9 | Ck:jump-.55 As:cheer.62!
c- c0   | table0 easel-.85 chair.85! pict.55,1.55 pict.95,1.75 | Ob:paint-.4! Cr:sit.7!
od g.2  | sofa.35 books-.85 rug0 cat.95 | Ay:read.3 Cb:read.72!
o- c0   | table0 chair-.8 chair.85! clock.35 plant-1.08 fish.1 | Ab:talk-.72 Cc:look.6!
mo c.25 | tub-.45 mirror-.5 stool.8 round.85 | Ar:bath-.45 Cy:hop.72!
c- c0   | table0 bunting0 chair-.85 cake0 pict.85,1.5 | Ak:throw-.55 Cs:fly-.2 Ar:cheer.82!
S- s-.95 | bed.35 rug-.3 pict.4,1.55 horse-.62 table-.55 | Cy:ride-.6 Ac:lie.4
li c.1  | sew.1 chair.78! sheets-.6 pict.75,1.6 | Or:sew.62! Ay:turn-.6
c- c.1  | table.1 globe.1 chair-.75 books.95 pict0,1.6 | Cb:point-.45 Ok:lean.72!
Rw c0   | table0 chair-.8 chair.8! clock0 plant1.1 | As:talk-.75 Ay:talk.75!
bo g0   | crib.62 round-.72 pict-.5,1.6 rug0 lampion.85 | Ac:rock.1! Ak:hug-.55
y- c-.2 | counter.5 cups.5 table-.62 clock-.2 pict-.8,1.6 | Ab:cook.25 Cr:hop-.35
n- s.9  | tele-.35 bed.45 pict-.7,1.7 stars0 | Cy:gaze-.8 Ac:sit.5!
S- c0   | table0 chair-.8 chair.82! books-1 pict.6,1.6 | Oc:chess-.72 Oy:chess.75!
ci c.2  | ladder-.6 table.55 bucket-.2 | Ab:paper-.62 As:lean.35!
M
mo c-.1 | table-.1 house-.1 chair.78! pict.7,1.6 plant-1.1 | Ar:build-.62 Cb:build.55!
r- c0   | round-.98 radio-.98 rug.15 pict.8,1.5 clock-.8 | Ay:waltz.15 As:waltz.15!
yi c0   | table0 chair-.8 chair.8! pict0,1.65 plant1.08 | As:toss-.85 Cb:toss.85! Cy:ball0
b- c.3  | bed-.4 books.98 pict-.4,1.6 cat-.2 | Ay:read-.75 Ck:lie-.2
sw c0   | table0 mirror.75 wardrobe-.88 rug0 | Ar:dress.5! Ok:lean-.3
o- g0   | sofa0 pict-.75,1.6 pict.75,1.6 round-1.05 plant1.12 | As:sit-.4 Ac:hug.02 Cb:sit.45!
co c.1  | table.1 sheets-.7 chair.85! clock.8 | Ab:hang-.72 Cr:hop.5
m- c0   | table0 books-.92 chair.8! pict.4,1.6 | Ob:read-.45 Cy:talk.75!
ow c-.3 | stove.75 table-.3 chair-1.02 cat.35 pict-.3,1.6 | Oc:knit-.95 As:warm.35
c- c0   | table0 bunting0 chair-.85 chair.85! | Ab:throw.55! Cr:fly.2 Oy:cheer-.8
ro c.2  | tent-.45 rug0 pict.7,1.55 round.85 | Cy:peek-.45 Cs:hop.3 Ak:sit.85!
b- s-.9 | desk.4 fish.7 pict.1,1.65 plant-1.08 | Ay:write.05
r- c0   | table0 chair-.78 chair.82! clock0 pict-.85,1.6 | Ab:arm-.7 As:arm.72!
y- c.35 | rug-.2 radio.9 round.9 pict.5,1.6 mirror-.7 | Ar:dance-.25
Bo g.1  | bed.45 books-.9 rug0 round-.3 | Cc:jump.3 Ck:jump.75! Ay:cheer-.35
c- c0   | table0 easel.85! chair-.85 pict-.4,1.55 pict-.8,1.75 | Os:paint.35 Cb:sit-.72
si c0   | table0 chair-.8 plant1.08 plant.75 plant-1.12 pict0,1.6 | Ac:water.55
c- c-.1 | table-.1 train-.1 chair.85! pict.7,1.6 clock-.7 | Ay:build-.75 Cr:build.6!
S- s1   | sofa-.3 pict-.5,1.6 round-1 cello.7 | Ar:cello.45! Ob:nap-.35
yd c0   | table0 chair-.8 chair.8! pict0,1.65 | Ab:hug-.12 Ak:hug.16!
bi c.1  | counter-.5 cups-.5 table.6 clock.6 | Ac:cook-.25! Cy:sit.6! Cs:hop.95
R- c0   | table0 books.9 chair-.75 pict-.2,1.6 | Oy:lean-.45 Ck:handstand.45
b- c.2  | tele.1 table.6 stars0 pict.85,1.5 | Ay:gaze-.3 Cr:point.55!
co c0   | table0 bird.95 chair-.82 pict-.3,1.6 plant-1.1 | Ob:whistle.5 As:sit-.72
rw c-.2 | bed.4 table-.55 pict.4,1.6 clock-.55 | Ak:stretch-.35 Cb:lie.35
m- g0   | table0 kite.55 chair-.8 pict-.6,1.55 | As:build-.62 Cy:cheer.62!
yo c.1  | tub.45 mirror.4 round-.75 plant-1.1 | Ac:lean-.3 Cb:bath.45
`.trim().split('\n');

/** Which rooms go dark in which of the three nights, from the top floor down. Every one of them has a neighbour whose lamp stays on. */
const NIGHTS = `
11..2
.2.33
3..1.
.2.2.
..1.1
2.M.3
1..2.
.3.13
21..2
.3.3.
`.trim().split('\n').reverse();

export interface Thing { name: string; x: number; z: number; flip: boolean }
export interface Person { size: 'A' | 'O' | 'T' | 'C'; colour: string; act: string; x: number; flip: boolean }
export interface Room {
  i: number; col: number; floor: number; /** middle of its floor, at the back wall */ at: Vec3;
  wall: string; pattern: string; lamp: { kind: 'c' | 'g' | 's'; x: number; y: number; z: number }; things: Thing[]; people: Person[];
  /** The night in which its lamp goes out (1..3), 0 = it stays on; seconds after the gate of 'three' when its door opens. */
  night: number; opens: number; /** where the door is */ door: number;
}

/** Whoever does these sits on something: a chair is put there if the plan forgot it. */
const SITS = ['talk', 'chess', 'sew', 'write', 'arm', 'read', 'cello', 'sit'];
const thing = (s: string): Thing => { const m = /^([a-z]+)(-?[\d.]*)(?:,([\d.]+))?(!)?$/.exec(s)!; return { name: m[1], x: Number(m[2] || 0), z: Number(m[3] || 0), flip: !!m[4] }; };
const person = (s: string): Person => { const m = /^([AOTC])([a-zA-Z]):([a-z]+)(-?[\d.]*)(!)?$/.exec(s)!; return { size: m[1] as Person['size'], colour: m[2], act: m[3], x: Number(m[4] || 0), flip: !!m[5] }; };

export const ROOMS: Room[] = HOUSEHOLDS.flatMap((line, i): Room[] => {
  if (line === 'M') return [];
  const col = i % WIDE, floor = Math.floor(i / WIDE), r = rng(i * 7 + 3), [head, things, people] = line.split('|').map((s) => s.trim()), [wall, lamp] = head.split(/\s+/), kind = lamp[0] as 'c' | 'g' | 's', list = things.split(/\s+/).filter(Boolean).map(thing);
  const folk = people.split(/\s+/).filter(Boolean).map(person);
  for (const p of folk) if (SITS.includes(p.act) && !list.some((t) => ['chair', 'stool', 'sofa', 'bed'].includes(t.name) && Math.abs(t.x - p.x) < (t.name === 'sofa' ? 0.75 : 0.3))) list.push({ name: 'chair', x: p.x, z: 0, flip: p.flip });
  for (const t of list) if (t.name === 'chair') { const p = folk.find((q) => SITS.includes(q.act) && Math.abs(q.x - t.x) < 0.3); if (p) t.x = p.x - (p.flip ? -0.04 : 0.04); }
  const free = [-0.95, 0.95].map((x) => ({ x, d: Math.min(...list.filter((t) => t.z < 1 && !['table', 'rug', 'round', 'chair', 'stool'].includes(t.name)).map((t) => Math.abs(t.x - x)), 9) })).sort((a, b) => b.d - a.d);
  return [{
    i, col, floor, at: [(col - 2) * HOUSE.w, floor * HOUSE.h, BACK], wall: wall[0], pattern: wall[1] ?? '-', things: list, people: folk,
    lamp: { kind, x: Number(lamp.slice(1) || 0), y: kind === 's' ? 1.42 : kind === 'g' ? 2.0 : 1.86 + r() * 0.16, z: kind === 's' ? 1.05 : floor ? 1.62 : 1.34 }, night: Number(NIGHTS[floor][col].replace('.', '0')) || 0, opens: 1.4 + r() * 1.45 + (r() > 0.8 ? 0.35 : 0), door: free[0].x,
  }];
});
export const roomAt = (col: number, floor: number): Room | undefined => ROOMS.find((r) => r.col === col && r.floor === floor);

/** Seconds after the gate of 'three' at which the lamps of the first, second and third night go out: in the dark of each sweep. */
export const NIGHT = [0, 6.5, 7.3, 8.1];
export const out = (r: Room): number => (r.night ? NIGHT[r.night] + ((r.i * 0.618) % 1) * 0.16 : 1e4);
