/**
 * 2029 is a winter evening, so that nobody takes the second kitchen for the first one: behind the window it is blue, and it snows.
 * The window itself stands behind the viewer; what one sees is the light it throws on the back wall, pane by pane, and the flakes that fall through it.
 */
import { HOME, type Batch, type Frame, type Inst, type Stage } from '../../contracts';
import { Paper } from '../../kit/paper';
import { add, rng, type Vec3 } from '../../math';
import { lamps } from '../../render/lamps';

/** The four panes on the wall (render/light.ts: gobo): middle of each, half its size. */
const HALF: [number, number] = [0.225, 0.295], PANES: Vec3[] = [-1, 1].flatMap((x) => [-1, 1].map((y): Vec3 => [-0.74 + x * 0.262, 1.6 + y * 0.33, -1.6]));
const TOP = 2.28, HIGH = 1.36, LEFT = -1.28, WIDE = 1.08;
export class Winter {
  readonly batches: Batch[]; private readonly flakes: Batch; private readonly all: { x: number; y: number; v: number; r: number; w: number }[];
  constructor(stage: Stage, when: (f: Frame) => boolean) {
    const r = rng(29); this.all = Array.from({ length: 90 }, () => ({ x: LEFT + r() * WIDE, y: r() * HIGH, v: 0.17 + 0.13 * r(), r: 0.007 + 0.011 * r() * r(), w: r() * 6.28 }));
    const p = new Paper().ink('#f2f7ff').cut(Array.from({ length: 7 }, (_, i): [number, number] => [Math.cos((i / 7) * 6.2832), Math.sin((i / 7) * 6.2832)]), 0.2);
    this.flakes = stage.batch('kitchen2026.snow', p.mesh(stage.gl), [], { room: 90, rise: 'none', crooked: 0, boil: 0, cast: false, when });
    // a drift on every sill, and the light from a good way in front of the wall: near it, each pane would have a bright spot in its middle
    const heap = new Paper().ink('#dfe8f4').cut([[-1, 0], ...Array.from({ length: 13 }, (_, i): [number, number] => { const x = 1 - i / 6; return [x, 0.1 + 0.16 * Math.cos(x * 1.4 + 0.5) + 0.03 * Math.sin(x * 7)]; }).reverse()].reverse() as [number, number][], 0.02);
    this.batches = [this.flakes, stage.batch('kitchen2026.drifts', heap.mesh(stage.gl), PANES.map((q, i) => ({ pos: add(HOME, [q[0], q[1] - HALF[1] - 0.012, -1.575]), size: [HALF[0] * (i > 1 ? -1 : 1), HALF[0] * (i % 2 ? 0.8 : 1.15), 0.3] as Vec3, glow: 0.05, seed: i * 0.2 })), { rise: 'none', crooked: 0, boil: 0, cast: false, when }),
      lamps(stage, 'kitchen2026.evening', PANES.map((q) => ({ pos: add(HOME, [q[0], q[1], -1.2]), size: [HALF[0], HALF[1], 0.42] as Vec3, tint: [0.42, 0.6, 0.95] as Vec3, glow: 0.42 })), { when })];
  }
  show(f: Frame): void {
    const list: Inst[] = [], inside = (x: number, y: number): boolean => PANES.some((q) => Math.abs(x - q[0]) < HALF[0] && Math.abs(y - q[1]) < HALF[1]);
    for (const s of this.all) { const y = TOP - ((s.y + f.tick * s.v) % HIGH), x = s.x + 0.035 * Math.sin(f.tick * 0.9 + s.w); if (inside(x, y)) list.push({ pos: add(HOME, [x, y, -1.56]), size: [s.r, s.r, s.r], glow: 0.13, seed: 0.5 }); }
    this.flakes.count = list.length; if (list.length) this.flakes.set(list);
  }
}
