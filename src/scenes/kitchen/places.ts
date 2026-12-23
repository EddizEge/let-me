/**
 * Where things are in both kitchens, in room metres (world: HOME + p in 2026, big(p) in 2076).
 * The same thing stands in the same place in 2026 and in 2076.
 */
import { type Vec3 } from '../../math';

/** The one hook on the back wall. The badge hangs 0.11 below it: in the lower left pane of the light the window throws there, not in the shadow of its cross. */
export const HOOK: Vec3 = [-0.84, 1.62, -1.575];
/** The opening of the window (z = 5.6) and how deep its frame is. The camera leaves through its middle, so the two casements stand open. */
export const SASH = { left: -0.78, right: 0.78, sill: 0.9, top: 2.2, deep: 0.16 };
/** Middle of the front edge of the table: a paper tag of 0.15 x 0.062 in 2026, engraved in 2076, a blank tag in its light. Facing +z. src/ui prints the number. */
export const YEAR_AT: Vec3 = [0, 0.697, 0.462];
export const YEAR_SIZE: [number, number] = [0.15, 0.062];
/** The child's drawing lies on a low board, tilted towards us: middle of the sheet, tilt about x (radians), size. The globe stands here in 2076. */
export const DRAWING = { at: [0.05, 0.812, 0.08] as Vec3, tilt: 0.36, size: [0.44, 0.34] as [number, number] };
/** The child's circle on that sheet: its middle, from the lower middle of the sheet, and radius. */
export const ROUND = { at: [0, 0.148] as [number, number], r: 0.132 };
/** The homework sheet. */
export const SHEET = { size: [0.5, 0.42] as [number, number] };
/** The same sheet in 2029, on a stand in the middle of the table, facing us. */
export const TASK = { at: [0.05, 0.756, 0.17] as Vec3, tilt: 0.4 };
/** The window of your mother, a small light far away behind the pane on the right (seen only in the last scenes); there the thread of the paper cup goes, and how it hangs when nobody holds the cup: back over the table, behind the two of you, and up. */
/** 2026 again: the board and the globe on it stand so far to the left of where they stood, that nobody who comes to the child is hidden behind them. */
export const ASIDE = -0.12;
export const HERS: Vec3 = [-0.585, 1.86, -1.588], LOOSE: Vec3 = [0.25, -0.3, -0.45];
/** 2026 again: what comes into the light at the front of the table, left to right (Beat.keeps): the paperwork, a question, the cup, the card; and when, seconds of the beat. */
export const SLOTS: Vec3[] = [[-0.54, 0.741, 0.3], [-0.365, 0.845, 0.35], [0.28, 0.795, 0.34], [0.52, 0.742, 0.32]], RISES = [7.2, 7.65, 8.1, 8.55];
export const MUG: Vec3 = [0.5, 0.741, 0.2], CUP: Vec3 = [0.3, 0.741, 0.33], STACK: Vec3 = [-0.585, 0.741, -0.13];
/** Where the stack stands a year later, when it has become a tower: between the parent and the child. */
export const TOWER: Vec3 = [0.03, 0.741, -0.13];
