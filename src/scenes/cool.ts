/** The narrator has no body but this: a small patch of cool white light (#DCE9F2) that rests on things. Pure function of the frame; painted by src/render/shade.ts. */
import { type Frame } from '../contracts';
import { type Vec3 } from '../math';
import { kitchenCool } from './kitchen/cool';
import { motherCool } from './mother/cool';
import { streetCool } from './street/cool';

/** at = the point it rests on (world), size = its radius (metres), on = 0..1. */
export interface Cool { at: Vec3; size: number; on: number }
export const coolAt = (f: Frame): Cool | null => kitchenCool(f) ?? motherCool(f) ?? streetCool(f);
