/** The city that grows round the house until it has become the planet, the threads between its houses, the lamp that hangs over it, and the globe it turns out to be. */
import { type Batch, type Frame, type Inst, type Scene, type Stage } from '../../contracts';
import { type Mesh } from '../../kit/paper';
import { BEATS } from '../../story';
import { createCapital, tree } from './capital';
import { createClouds } from './clouds';
import { createCords, ribbon } from './cords';
import { PLANET, turnOf } from './dawn';
import { createCore, createGround } from './ground';
import { createHearth } from './hearth';
import { bornAt, createLace, CUTS, house } from './lace';
import { Later, type Work } from './later';
import { createMotes, type Motes } from './motes';
import { createOldTown, type OldTown } from './old';
import { createSky, type Sky } from './sky';
import { createThreads, type Threads } from './threads';
import { tower } from './towers';
import { createTraffic } from './traffic';
import { createWalkers } from './walkers';

/** What is heard in the lights: quickly up with a syllable, softly down, so that a whole world does not flicker. A single picture has no past. */
let heard = 0, when = -1;
function hears(f: Frame): number {
  if (f.index !== when) { when = f.index; heard = f.dt <= 0 || f.dt > 0.4 ? f.talk : heard + (f.talk - heard) * (1 - Math.exp(-f.dt / (f.talk > heard ? 0.04 : 0.2))); }
  return heard;
}
/** The lights are the one who speaks: how much more they shine while it does, and for a moment each time the button has pressed itself (in 2060 that runs over the whole world: see roll.ts). */
const voice = (f: Frame): number => { if (f.beat >= PLANET) return 0.8 * hears(f); let k = 0; for (const a of BEATS[f.beat].alone ?? []) { const s = (f.since - a) / 0.6; if (s > 0 && s < 1) k = Math.sin(Math.PI * s ** 0.6); } return 0.3 * hears(f) + 1.1 * k; };
/** The story reaches the first roof of the old town at 3; long before that everything has to be there. */
const NEEDED = 2.2;

export function createCity(stage: Stage): Scene {
  /** Copies lie in the order of their years: what has not begun to grow is not even sent. */
  const kept = new Map<Batch, { list: Inst[]; years: Float32Array; options?: Parameters<Stage['batch']>[3] }>(), all: Batch[] = [], keep: Stage = { ...stage, batch(name, mesh, list, options) { const b = stage.batch(name, mesh, list, options); kept.set(b, { list, options, years: Float32Array.from(list, (i: Inst) => i.born ?? -1e6) }); all.push(b); return b; } };
  const near = (f: Frame): boolean => f.cam.dist < 2100, grown = (f: Frame): boolean => f.story > 4.6, whole = (f: Frame): boolean => f.story > 6, gl = stage.gl;
  // weak machines: the same places, cut from fewer corners, and the small things throw no shadow
  const plain = (b: Batch, mesh: Mesh, cast = true): void => { const { list, options } = kept.get(b)!, when = b.when!, low = keep.batch(b.name + '.low', mesh, list, { ...options, ...(cast ? {} : { cast: false }) }); low.when = (f) => f.quality === 'low' && when(f); b.when = (f) => f.quality !== 'low' && when(f); };
  const batches: Batch[] = []; let live: { threads: Threads; planet: Batch; old: OldTown; motes: Motes; walkers: Batch; people: number; traffic: Batch[]; hearth: Batch[]; sky: Sky } | null = null, rough = false, last = 0;
  /** After 2076 it is 2026 again, in the kitchen: of all this nothing is left but the model on the table. And in 2076 the sun of the model goes out before the light of the window comes: in that dark moment the houses of the globe are left away. It will be as small as a thumb, and black. */
  const push = (...l: Batch[]): void => { for (const b of l) { const w = b.when, small = !/^(planet|hearth|capital\.ground)/.test(b.name); b.when = (f) => (f.beat <= PLANET || (f.beat === PLANET + 1 && !(small && f.since > 1.8))) && (!w || w(f)); batches.push(b); } };
  function* build(): Work {
    const old = yield* createOldTown(stage); yield; const capital = yield* createCapital(keep); yield; const planet = yield* createGround(keep); yield; const lace = yield* createLace(keep, capital.cells); yield;
    const { rings, roads, ways } = yield* createCords(keep, lace.streets, bornAt); yield; const traffic = yield* createTraffic(stage, ways); yield; const clouds = yield* createClouds(keep); yield; const threads = yield* createThreads(stage, [...capital.homes, ...old.homes]); yield; const core = createCore(stage), motes = yield* createMotes(stage), walkers = yield* createWalkers(stage); yield; const hearth = yield* createHearth(stage); yield; const sky = yield* createSky(stage); yield;
    capital.ground.when = (f) => f.cam.dist > 8; capital.near.when = (f) => grown(f) && near(f); capital.towers.when = grown; capital.trees.when = (f) => grown(f) && f.cam.dist < 4500;
    planet.when = rings.when = roads.when = clouds.when = lace.domes.when = whole; for (const b of lace.rest) b.when = whole; for (const b of lace.near) b.when = near; for (const b of lace.mid) b.when = (f) => !near(f); core.when = (f) => f.story > 6.3;
    const windows = house(gl, 8, { rows: 4, plain: true }), cuts = CUTS(gl, true), spire = tower(gl, 7, 0); plain(capital.near, windows); plain(lace.near[0], house(gl, 8, { rows: 1, plain: true, hut: true })); plain(lace.near[1], windows); yield; for (const l of [lace.mid, lace.rest]) { l.forEach((b, k) => plain(b, cuts[k], k > 0)); yield; } plain(capital.towers, spire); plain(capital.trees, tree(gl, 5, 3), false); plain(rings, ribbon(gl, 24), false); plain(roads, ribbon(gl, 4), false); plain(lace.domes, spire, false); { const fine = lace.domes.when!, away = (f: Frame): boolean => f.cam.dist > 4200; lace.domes.when = (f) => fine(f) && !away(f); lace.spires.when = (f) => fine(f) && away(f); }
    push(...old.batches, ...all, core, threads.batch, ...traffic, walkers, motes.batch, ...hearth, ...sky.batches); live = { threads, planet, old, motes, walkers, people: walkers.count, traffic, hearth, sky };
  }
  function* buildRough(): Work { const { planet, old } = live!, g = yield* createGround(keep, true); g.when = (f) => f.quality === 'low' && whole(f); planet.when = (f) => f.quality !== 'low' && whole(f); push(g); yield; push(...(yield* old.rough())); }
  const later = new Later(); later.add(build());
  return {
    batches,
    update(f) {
      const jump = Math.abs(f.story - last) > 0.3; last = f.story; later.shown = true;
      if (f.quality === 'low' && !rough) { rough = true; later.add(buildRough()); } // asked for in the middle of the flight it comes a little later: better than a picture that stops
      if (f.story > NEEDED && (jump || !live)) later.finish(); if (!live) return;
      live.threads.update(f); live.motes.update(f); live.sky.update(f); live.old.update(f, hears(f), voice(f)); const turn = turnOf(f); live.walkers.boil = turn; for (const b of live.hearth) b.boil = turn; for (const b of live.traffic) { b.boil = turn; b.crooked = f.height * 1e-8; } live.walkers.count = f.quality === 'low' ? live.people >> 1 : live.people; const loud = voice(f) * 1e-6;
      for (const b of all) { b.boil = turn; b.crooked = loud; const y = kept.get(b)!.years; let lo = 0, hi = y.length; while (lo < hi) { const m = (lo + hi) >> 1; if (y[m] < f.year) lo = m + 1; else hi = m; } b.count = lo; }
    },
  };
}
