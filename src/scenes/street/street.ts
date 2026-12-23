/** The square in front of the house and everybody who is in it: 'shout'. */
import { type Frame, type Inst, type Scene, type Stage } from '../../contracts';
import { type Vec3 } from '../../math';
import { lamps } from '../../render/lamps';
import { boil, CLOCK } from './clock';
import { AIRFIELD, airfield, airfieldNow, ALARM, BREATH, breath, breaths, DRONE, drone, droneNow, EARLY, FLAKE, flake, flakes, PANE, pane, panes, PLANE, plane, PLANES, planesNow } from './costs';
import { bearers, CROWD, figures, LANTERN, LANTERN_LIGHT, lantern, person, SOULS } from './crowd';
import { BACK, back, heldInFront, mayor, mayorNow, seven, sheet, SHEET, sheetAt, SIGNER, spoken } from './front';
import { SCRAP, scrap, scraps } from './scraps';
import { SIGN, sign, signs } from './signs';
import { BULB, STAGE, stage as paperStage, stageNow, trainNow, WAGON, WAGONS, wagon } from './stage';
import { ground, post, POSTS } from './square';
import { COST } from './times';

const FAR = figures(false).length;
/** Lamps nobody carries. own.w: 1 a street lamp, 2 warm light from our side on everything that is held up (it begins above the heads: the backs stay dark), 3 what the white sheet throws back, 4 on the mayor, 5 the lamp they shout at, 6 a little light on the child, from nowhere, 7 her window, 8 the red light of the drone. */
const HOUSELIGHTS: Inst[] = [
  ...POSTS.map((s): Inst => ({ pos: [s.pos[0], 4.5, s.pos[2]], size: [7, 5, 7], tint: [1, 0.75, 0.46], glow: 0.5, own: [0, 0, 0, 1] })),
  ...[-3.4, 3.4].map((x): Inst => ({ pos: [x, 3.45, 87.6], size: [9, 1.5, 12], tint: [1, 0.87, 0.70], glow: 0.17, own: [0, 0, 0, 2] })),
  { pos: [0, 2.7, 81.1], size: [17, 7, 17], tint: [0.86, 0.92, 0.96], glow: 0.13, own: [0, 0, 0, 3] }, { pos: [0.7, 3.7, 86.3], size: [2.3, 1.75, 3.0], tint: [1, 0.92, 0.80], glow: 0.20, own: [0, 0, 0, 4] },
  { pos: BULB, size: [6.5, 5.2, 7.5], tint: [1, 0.78, 0.50], glow: 0.8, own: [1, 0, 0, 5] }, { pos: [0.42, 2.6, 87.45], size: [0.95, 2.0, 1.15], tint: [1, 0.94, 0.84], glow: 0.26, own: [0, 0, 0, 6] }, { pos: [-0.12, 3.6, 83.2], size: [6, 4, 7], tint: [1, 0.84, 0.60], glow: 0.30, own: [0, 0, 0, 7] },
  { pos: [0, 4, 84.5], size: [3.2, 2.8, 3.2], tint: [1, 0.22, 0.12], glow: 0.55, own: [0, 0, 0, 8] },
];
const LIGHTS = LANTERN_LIGHT.replace('void act(', 'void carried(') + ALARM + `
void act(inout vec3 p, inout vec3 n, inout One i) {
  int kind = int(i.own.w + 0.5); float d = done(), h = held(), loud = over() ? 1.3 + 0.7 * exp(-3.5 * d) : 1.0; if (kind == 0) { carried(p, n, i); i.glow *= uBatch.y; return; }
  if (kind == 8) { vec4 a = alarm(h, stop()); i.pos = a.xyz; i.glow *= a.w; i.own = vec4(0.0); return; }
  i.own.w = 0.0; i.glow *= kind == 5 ? burns(0.0) * uBatch.y * loud * (1.0 - 0.45 * smoothstep(1.0, 3.4, d)) : kind == 6 ? (slipped() && !over() ? 1.0 : stop()) * smoothstep(${(COST.child - 0.15).toFixed(2)}, ${(COST.child + 0.2).toFixed(2)}, h) : kind == 7 ? stop() * smoothstep(${COST.her.toFixed(2)}, ${(COST.her + 0.6).toFixed(2)}, h) * (1.0 - smoothstep(${COST.fails.toFixed(2)}, ${(COST.fails + 0.35).toFixed(2)}, h)) : kind == 1 ? uBatch.y * burns(aside(i.pos.xz)) * loud * (1.0 - 0.5 * smoothstep(1.0, 3.4, d)) : kind == 2 ? smoothstep(0.8, 1.6, since()) * (1.0 - stop()) * (1.0 - smoothstep(1.1, 3.3, d)) : kind == 3 ? smoothstep(1.2, 3.5, d) * (1.0 + 0.8 * smoothstep(5.95, 6.6, d)) : smoothstep(6.15, 6.6, d);
}`;

export function createStreet(stage: Stage): Scene {
  const gl = stage.gl, shout = (f: Frame): boolean => f.beat === 5, close = (f: Frame): boolean => f.cam.eye[2] > 16 && f.beat < 6, floor = ground();
  const one = { rise: 'none', when: shout } as const, held = heldInFront(), cards = signs(held), light = bearers(), hall = { ...one, act: CROWD, crooked: 0.012 }, fine = (f: Frame): boolean => shout(f) && f.quality !== 'low';
  const far = stage.batch('street.far', person(false).mesh(gl), figures(false), { ...hall, cast: false }), near = stage.batch('street.near', person(true).mesh(gl), figures(true), { ...hall, when: fine }), plain = stage.batch('street.near.low', person(false).mesh(gl), figures(true), { ...hall, when: (f) => shout(f) && !fine(f) });
  const card = stage.batch('street.signs', sign().mesh(gl), cards, { ...one, act: SIGN, crooked: 0, cast: false }), lamp = stage.batch('street.lanterns', lantern().mesh(gl), light, { ...one, act: LANTERN, crooked: 0, cast: false });
  const white = stage.batch('street.sheet', sheet().mesh(gl), [{ pos: [0, 0, 0] }], { ...one, act: SHEET, crooked: 0, when: (f) => shout(f) && f.done >= 0 }), signer = stage.batch('street.mayor', mayor().mesh(gl), [{ pos: [0, 0, 0] }], { ...one, act: SIGNER, crooked: 0.004, when: (f) => shout(f) && f.done >= 0 });
  const lit = lamps(stage, 'street.light', [...light.map((s) => ({ ...s, tint: [1, 0.72, 0.42] as Vec3, glow: 0.55, own: [0, 0, 0, 0] as Inst['own'] })), ...HOUSELIGHTS], { act: LIGHTS, when: shout });
  const bits = stage.batch('street.scraps', scrap().mesh(gl), scraps(), { ...one, act: SCRAP, crooked: 0, cast: false }), posts = stage.batch('street.posts', post().mesh(gl), POSTS, { rise: 'none', crooked: 0.02, when: close, act: `${CLOCK}\nvoid act(inout vec3 p, inout vec3 n, inout One i) { if ((a_ink >> 24) == 5u) { float b = burns(aside(i.pos.xz)); i.glow = max(i.glow * b * (over() && stop() >= 0.0 ? 1.0 : 1.0), 1e-4); i.tint = mix(vec3(0.24, 0.23, 0.22), vec3(1.0), smoothstep(0.0, 0.2, b)); } else i.glow = 0.0; }` });
  const back2 = stage.batch('street.stage', paperStage().mesh(gl), [{ pos: [0, 0, 0] }], { ...one, act: STAGE, crooked: 0, boil: 0, cast: false }), train = stage.batch('street.train', wagon().mesh(gl), Array.from({ length: WAGONS }, () => ({ pos: [0, 0, 0] as Vec3 })), { ...one, act: WAGON, crooked: 0, boil: 0, cast: false });
  const field = stage.batch('street.airfield', airfield().mesh(gl), [{ pos: [0, 0, 0] }], { ...one, act: AIRFIELD, crooked: 0, boil: 0, cast: false });
  const cold = { ...one, crooked: 0, cast: false, when: (f: Frame) => shout(f) && f.stop > 0 && f.held >= COST.heat }, pizza = stage.batch('street.drone', drone().mesh(gl), [{ pos: [0, 0, 0] }], { ...one, act: DRONE, crooked: 0.004, boil: 0 }), sky = stage.batch('street.planes', plane().mesh(gl), Array.from({ length: PLANES }, () => ({ pos: [0, 0, 0] as Vec3 })), { ...one, act: PLANE, crooked: 0, boil: 0, cast: false, when: (f) => shout(f) && f.stop > 0 && f.held >= COST.planes - EARLY });
  const ice = stage.batch('street.panes', pane().mesh(gl), panes(), { ...cold, act: PANE }), mist = stage.batch('street.breath', breath().mesh(gl), breaths(), { ...cold, act: BREATH }), snow = stage.batch('street.snow', flake().mesh(gl), flakes(), { ...cold, act: FLAKE });
  const moving = [ice, mist, snow, posts, bits, far, near, plain, card, lamp, white, signer, lit, stage.batch('street.seven', back().mesh(gl), seven(), { ...one, act: BACK, crooked: 0.006 })];
  const batches = [stage.batch('street.ground', floor.mesh(gl), [{ pos: [0, 0, 0] }], { rise: 'none', crooked: 0, boil: 0, when: close }), back2, train, field, pizza, sky, ...moving];
  return {
    batches,
    update(f) {
      const b = boil(f); posts.boil = b; if (!shout(f)) return; const wagons = trainNow(f); back2.set([stageNow(f)]); train.set(wagons); train.count = wagons.length; pizza.set([droneNow(f)]); field.set([airfieldNow(f)]); const up = planesNow(f); if (up.length) sky.set(up); sky.count = up.length; lit.crooked = 1 + 0.38 * f.talk;
      const k = f.quality === 'low' ? 0.42 : f.quality === 'medium' ? 0.8 : 1; for (const m of moving) m.boil = b;
      for (const m of [far, near, plain]) m.count = Math.round(m === far ? FAR * k : (SOULS.length - FAR) * k); card.count = held.length + Math.round((cards.length - held.length) * k); const s = sheetAt(f); white.set([{ pos: s.at, glow: s.glow, own: [spoken(), 0, 0, 0] }]); signer.set([mayorNow(f)]);
    },
  };
}
