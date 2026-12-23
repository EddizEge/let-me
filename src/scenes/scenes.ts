/** Everything that stands in the world, from the table to the planet and back to the table. */
import { big, HOME, S, type Scene, type Stage } from '../contracts';
import { createCity } from './city/city';
import { createHouse } from './house/house';
import { createKitchen } from './kitchen/kitchen';
import { createMother } from './mother/mother';
import { createStreet } from './street/street';

/** One maker per scene: setting all of them up takes a second or more, and the page has to breathe in between (src/main.ts). */
export const scenes = (stage: Stage): (() => Scene)[] => [
  () => createKitchen(stage, { at: HOME, scale: 1, year: 2026 }),
  () => createMother(stage), () => createHouse(stage), () => createStreet(stage), () => createCity(stage),
  () => createKitchen(stage, { at: big([0, 0, 0]), scale: S, year: 2076 }),
];
