/**
 * When things happen at your mother's window. Shared with whoever has to be there in the same picture: the sound, the
 * light. Seconds; done = since the click that erases the shadow, since = since the beat began.
 */
/** since, in mother: she waters her three plants, humming; the can stands on the sill; the light of the lamp goes through her, and from here to there she turns into paper one can look through; it has found the shadow. */
export const POUR = [1.4, 2.9, 4.4], CAN_DOWN = 5.8, THROUGH = { from: 5.85, to: 6.95 }, FOUND = 6.5;
/** since, in mother: the lamp turns to her (always half a second before it says why): she feels fine; it sees a shadow. */
export const LOOKS = { fine: 2.6, sees: 5.5 };
/** since, in mother: "Let me take care of it.": the lamp lets the eraser down on its cord. */
export const OFFER = 10.5;
/** done: the eraser is on the paper from from[i] on, for long seconds a stroke. */
export const STROKES = { from: [0.12, 0.44, 0.76, 1.08, 1.4], long: 0.28 };
/** done: the shadow is gone and the light comes through; the door post stands where it belongs; she has turned to us. */
export const CLEAN = 1.68, CUP = 2.42, TURNED = 2.6;
/** done: the child is as tall as the next line (ten, fourteen, eighteen); the pencil draws that line on the door post. */
export const GROWS = [2.3, 4.15, 5.25], MARKS = [3.2, 4.5, 5.6], PLATES = MARKS;
/** since, in three: while the camera leaves, her table and the two of you come up out of the floor. */
export const LAID = { from: 0.55, to: 0.95 };
/**
 * since, in call: three people talk to each other; evening is over, the cups lie down; your mother calls, you reach for your cup; the cord is quicker, and her thread lets go of it (snap); it is tight again, straight
 * up; your light goes cold. Your child calls, you hope, and lift the other cup; that thread lets go, too (snap2). Then the camera leaves: from .. to the houses come down to their place in the city.
 */
export const CALL = { talk: 3.2, rings: 3.8, reach: 4.7, snap: 6.2, tight: 7.1, cold: [6.35, 7.55], rings2: 10.5, reach2: 10.95, snap2: 12.6, tight2: 13.5, leaves: [16.4, 20], long: 25.4 };
