/**
 * What the parts of the piece agree on.
 *
 * THE WORLD. One unit is one metre of 2026. The street lies at y = 0 on top of a small planet: radius R, centre [0, -R, 0].
 * Along z, the way the camera goes (it looks towards -z and only ever pulls back towards +z):
 *   z = 0      the table of your kitchen (HOME = the floor under its middle; room metres start here), back wall at -1.6
 *   z = 5.6    the window of your kitchen (WINDOW)
 *   z = 15.6   your mother's window, on the other side of the street; her room reaches back to z = 19.6 (HOUSE)
 *   z = 19.6   the open side of her house: 5 rooms wide, 10 high, 2.7 x 2.8 m each, hers in the middle (x = 0, floor 4, y = 11.2)
 *   z = 21-110 the square. Then the city, the planet, and in 2076 the planet is a globe on the table of the same kitchen,
 *              S times as large: big() turns room metres of that kitchen into the world.
 *
 * TIME. Every picture is a pure function of the Frame: beat, since, done, story, ring, first, lamp (where the story stands) and t, tick
 * (for what keeps moving). So any moment can be asked for (?at=three, __FIFTY.go), and a film comes out the same twice. Never read the clock
 * or Math.random() while drawing.
 */
import { add, mul, qmul, quat, sub, type Quat, type Vec3 } from './math';

export const R = 1600, S = 8000;
export const CENTRE: Vec3 = [0, -R, 0];
/** Floor of your kitchen, under the middle of its table: as high as the room of your mother across the street. */
export const HOME: Vec3 = [0, 11.2, 0];
/** Distance from the table to the window of the kitchen (room metres), and the room itself. */
export const WINDOW = 5.6, ROOM = { left: -2.2, right: 2.2, back: -1.6, height: 2.7, table: 0.74 };
/** Your mother's house: window side, open side, rooms. */
export const HOUSE = { front: 15.6, open: 19.6, wide: 5, high: 10, w: 2.7, h: 2.8 };
/** Where the globe's centre hangs in the room of 2076, in room metres: table 0.74, stand, radius R / S = 0.2. */
export const GLOBE: Vec3 = [0, 1.0, 0];
/** The bulb, and the wooden bead at the end of the lamp's cord when it hangs still: the same in both kitchens (room metres). */
export const BULB: Vec3 = [0, 2.0, 0], BEAD: Vec3 = [0, 1.42, 0.3];
/** Room metres of the kitchen of 2076 -> world. */
export const big = (p: Vec3): Vec3 => add(mul(sub(p, GLOBE), S), CENTRE);
/**
 * Where all red threads of 2048 are pulled to, straight up and out of the picture: it is the lamp of 2076. The cord the viewer pulls in
 * the end is made of the threads that once ran between people. Nobody says so.
 */
export const APEX: Vec3 = big(BULB);

/** Stand something on the planet: x, z = metres along the ground from the origin, h = height. turn = rotation about its own up. */
export function onPlanet(x: number, z: number, h = 0, turn = 0): { pos: Vec3; up: Vec3; rot: Quat } {
  const d = Math.hypot(x, z), a = d / R, sx = d ? x / d : 0, sz = d ? z / d : 0, s = Math.sin(a), c = Math.cos(a), up: Vec3 = [s * sx, c, s * sz];
  return { pos: add(CENTRE, mul(up, R + h)), up, rot: qmul(quat([sz, 0, -sx], a), quat([0, 1, 0], turn)) };
}

export type Lang = 'en' | 'tr' | 'es';
/** How the viewer gets on: the button gets easier until it no longer needs anybody. */
/** stop = the button says Stop and has to be held down; it slips away in the end (see Resist). choose = one of the things on the table is kept (see Keep). */
export type Gesture = 'click' | 'hover' | 'stop' | 'none' | 'lamp' | 'choose';
export type Quality = 'low' | 'medium' | 'high';

/** One place on the way of a camera (Pose.way). */
export interface Stop { eye: Vec3; look: Vec3; focus?: number; lens?: number; tall?: number; drop?: number; side?: number; from: number; to: number; after?: boolean }
/** Where the camera stands when a beat has arrived: eye and look point in the world. */
export interface Pose { eye: Vec3; look: Vec3; fov: number; /** what is sharp: distance as a share of |look - eye| */ focus?: number; /** how shallow: 0 = everything sharp, 1 = a macro lens */ lens?: number; /** upright screens: how much further back (default 1.3) */ tall?: number; /** upright screens: how much lower the picture sits (share of half its height) */ drop?: number; /** wide screens: how far to the right of the middle it sits (share of half its width, default 0.2) */ side?: number;
  /** the beat's way to this pose: it begins at the first of these cameras and leaves each of them for the next one (the last one for the pose itself), from .. to seconds after the beat began (after: since its gate was passed) */
  way?: Stop[];
  /** 'shout': what is sharp once the card has been held for so many seconds, as a share of |look - eye|; let go: the pose's own focus again */ held?: { at: number; focus: number; lens: number }[];
  /** a pull of focus: from .. to seconds after the beat began (after: since its gate was passed), to this focus and lens */ rack?: { from: number; to: number; focus: number; lens: number; after?: boolean } }

/** How fast the lamp speaks, letters (spaces included) a second: its words are written, its light swells (Frame.talk) and its voice hums at this one speed. */
export const SPEAK = 20;

/**
 * 2038: seconds of holding at which one thing after another stops, from the ridiculous to the unbearable. The picture changes at these moments, the words that belong to it
 * come half a second later (story.ts). slip = the card is lost.
 */
export const COSTS = { pizza: 0.7, heat: 3.1, trains: 5.6, planes: 8.1, ward: 10.8, mother: 13.6, kid: 16.8, slip: 20 };

/** One of the things the viewer may keep in the last scene: what is written on its card (a small line above a large one), and what the lamp answers. */
export interface Keep { id: 'work' | 'questions' | 'calls' | 'word'; card: Record<Lang, [string, string]>; reply: Line }
/** A word that lies on the button before it presses itself (Beat.alone, one for each press): the viewer wants to press it, and the cord is quicker. from = since when it lies there. */
export interface Ask { from: number; text: Record<Lang, string> }

/** One screen of text. at = seconds since the beat began (after: since its gate was passed). keep: the line before stays above it. */
export interface Line { at: number; after?: boolean; stay?: number; keep?: boolean; text: Record<Lang, string> }

/**
 * 'shout': the viewer may stop everything. As long as the card is held down the world stands still, and it tells what that costs. Nobody can hold it for ever:
 * it slips (slip), or the finger lifts, or nobody even tries. Then the card turns over, 'Let me.' stands alone, and the button presses itself.
 */
export interface Resist {
  /** Seconds of holding, all attempts together, after which the card slips out of the hand. */
  slip: number;
  /** What stands still: at = seconds held. Each stays until the next one comes or the finger lifts. */
  costs: Line[];
  /** The finger has lifted. The card has slipped. Nobody has tried. And alone: the button is about to press itself. */
  thanks: Line; slipped: Line; never: Line; alone: Line;
}

/**
 * One picture of the story. It begins (since = 0) when the camera leaves the picture before; the camera arrives after move seconds. The
 * gate (the button, the cord) is ready at ready; once it is passed (done = 0) the rest of the beat plays for after seconds.
 */
export interface Beat {
  id: string;
  year: number;
  hand: number; // 1 = entirely hand made, 0 = flawless
  gesture: Gesture; // its gate: what the viewer does here
  move: number; ready: number; after: number;
  lines: Line[];
  pose: Pose;
  resist?: Resist;
  /** Moments (since) at which the button comes and presses itself, for nobody: 2048 and later. */
  alone?: number[];
  /** What is written on the button before each of these presses (none: 'Continue'). */
  asks?: Ask[];
  /** 'choose': the things on the table, in the order of their cards. */
  keeps?: Keep[];
}

export interface Cam {
  eye: Vec3; fwd: Vec3; up: Vec3; fov: number;
  /** Lens shift in NDC: the middle of the picture lies at shift on the screen (room for the text beside it). */
  shift: [number, number];
  /** Metres to the look point: the scale of the picture. */
  dist: number; near: number; far: number; focus: number; lens: number;
}

export interface Frame {
  t: number; dt: number; index: number;
  /** The beat being told, seconds since it began, seconds since its gate was passed (-1 = not yet). */
  beat: number; since: number; done: number;
  /** How far the button is held, 0..1. In 'shout': seconds held / slip. */
  ring: number;
  /** The voice of the lamp, 0..1: one little swell for every syllable. Whatever shines swells with it: the AI is the light. */
  talk: number;
  /** 'shout': how much the world stands still, 0..1 (the finger is on the card: up within a second; it lifts: down in 0.7 s); held = seconds held so far; turn = seconds since the card began to turn over (-1 = not yet). */
  stop: number; held: number; turn: number;
  /** Camera and craft between the beats: 3 = arrived at beat 3, 2.4 = on the way there (eased). */
  story: number;
  year: number; // continuous
  hand: number; // continuous, 1 -> 0
  /** The lamp of 2026: 0 until the viewer pulls its cord in the very beginning, then 1. */
  first: number;
  /** The lamp of 2076: 0 dark, 1 lit by the viewer. */
  lamp: number;
  /** Seconds since the last click of a lamp, -1 = none yet. */
  lit: number;
  /** 'keep': which thing the pointer rests on, and which one has been taken (-1 = none; order: Beat.keeps). */
  aim: number; pick: number;
  /** Seconds since the viewer put the lamp out at the end (-1 = has not): the story stands at beat 0 again, dark, and the title hangs in it. */
  ended: number;
  /** The clock of things moved by hand: t in steps of 1/12 s while hand = 1, finer and finer, smooth at hand = 0. */
  tick: number;
  cam: Cam;
  width: number; height: number; // drawing buffer
  quality: Quality;
  /** Pointer, -1..1, gently smoothed; [0, 0] on touch. */
  pointer: [number, number];
  /** The cord of the lamp (2026 or 2076) as the viewer holds it: how far it is pulled 0..1, and sideways swing in room metres. */
  cord: { pull: number; swing: [number, number] };
}

export interface Events {
  /** A beat begins (the camera starts on its way there). */
  beat: { index: number };
  /** Its gate has been passed. by: who pressed. */
  gate: { index: number; by: 'viewer' | 'self' };
  /** The button is being held: 0..1, and let go too early. */
  hold: { k: number }; letgo: { k: number };
  /** 'shout': a finger holds the world (on), or no longer. why the card turns over in the end. */
  stop: { on: boolean }; turn: { why: 'slipped' | 'thanks' | 'never' };
  hover: { on: boolean };
  /** A new screen of text (empty = it goes away). */
  line: { text: string; beat: number; index: number };
  /** The cord: tension 0..1; the click of the lamp, on or off, 2026 or 2076. */
  cord: { pull: number }; lamp: { on: boolean; year: number };
  /** Back to the beginning. */
  again: Record<string, never>;
  /** The viewer reached for a word that lies on the button (Beat.asks), and the cord was quicker. */
  late: { n: number };
  /** One of the things of the last scene has been taken. */
  pick: { index: number };
}
export class Bus {
  private readonly ears = new Map<string, Array<(e: never) => void>>();
  on<K extends keyof Events>(name: K, f: (e: Events[K]) => void): void { const l = this.ears.get(name) ?? []; l.push(f as (e: never) => void); this.ears.set(name, l); }
  say<K extends keyof Events>(name: K, e: Events[K]): void { for (const f of this.ears.get(name) ?? []) (f as (e: Events[K]) => void)(e); }
}

/** What a sheet is made of (src/kit gives it to a mesh, src/render paints it). */
export const enum Stuff { Paper = 0, Card = 1, /** thin: lets light through */ Tracing = 2, /** the child's drawing, pencil on paper */ Drawing = 3, Metal = 4, /** shines by itself */ Light = 5, /** ground of the planet */ Ground = 6, Water = 7 }

/** One thing standing in the world. Everything but pos has a default. */
export interface Inst {
  pos: Vec3; rot?: Quat; /** metres along the mesh's own x, y, z (multiplies the mesh) */ size?: Vec3;
  /** Multiplies the mesh's colour, 0..1. */
  tint?: Vec3;
  /** Light of its own, 0..1 (a window). */
  glow?: number;
  /** Year in which it folds up out of the ground, and year in which it folds down again. */
  born?: number; gone?: number;
  seed?: number;
  /** Free for the scene's own GLSL (i_own). */
  own?: [number, number, number, number];
}

/** Many copies of one mesh, drawn in one call. */
export interface Batch {
  name: string;
  mesh: import('./kit/paper').Mesh;
  count: number; // may be lowered from frame to frame
  /** Rewrites all or some instances (things that move by themselves should move in glsl instead). */
  set(list: Inst[], from?: number): void;
  /** Should it be drawn now? Default: always. Leave out what is smaller than a pixel or behind us. */
  when?: (f: Frame) => boolean;
  /**
   * GLSL of the scene itself, called for every vertex before the sheet is placed:
   *   void act(inout vec3 p, inout vec3 n, inout One i)    p, n in the mesh's own space, already times size
   * One { vec3 pos; vec4 rot; vec3 size; vec3 tint; float glow, seed, born, gone; vec4 own; } and the uniforms of src/render/glsl.ts.
   */
  act?: string;
  /** How it comes and goes with its years: 'fold' = up out of the ground like a pop-up book (default), 'grow' = smoothly, 'none'. */
  rise?: 'fold' | 'grow' | 'none';
  /** Casts a shadow (default true). */
  cast?: boolean;
  /** Hand made things tremble a little between two pictures (default 1; 0 = never). */
  boil?: number;
  /** Metres by which hands are crooked here (default 0.004 x the mesh's size). */
  crooked?: number;
}

/** Whatever wants to be drawn. */
export interface Scene { batches: Batch[]; update?(f: Frame): void }

export interface Stage {
  /** Make a batch; the scene keeps it in its list. */
  batch(name: string, mesh: import('./kit/paper').Mesh, list: Inst[], options?: Partial<Omit<Batch, 'name' | 'mesh' | 'count' | 'set'>> & { /** room for more than the first list */ room?: number }): Batch;
  gl: WebGL2RenderingContext;
  bus: Bus;
}
