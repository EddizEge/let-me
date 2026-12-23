/** Puts the parts together and runs the frame loop. */
import { createSound } from './audio/sound';
import { camera } from './camera';
import { Bus, type Frame, type Lang, type Quality } from './contracts';
import { Director } from './director';
import { createContext, start } from './gl/gl';
import { Governor, watchLoss } from './governor';
import { clamp, cross, lerp, norm, sub, type Vec3 } from './math';
import { createRenderer } from './render/renderer';
import { scenes } from './scenes/scenes';
import { at, BEATS } from './story';
import { painted } from './ui/first';
import { createUi } from './ui/ui';

/** The opening, in ms since the page was asked for: the program runs, everything is made, the shaders of the first picture are there, the picture is there. */
const opened: number[] = [], tell = (): void => { opened.push(Math.round(performance.now())); }; tell();
const q = new URLSearchParams(location.search);
const lang = ((q.get('lang') ?? navigator.language).slice(0, 2).toLowerCase()), LANG: Lang = lang === 'tr' || lang === 'es' ? lang : 'en';
const canvas = document.getElementById('view') as HTMLCanvasElement, gl = createContext(canvas), bus = new Bus(), renderer = createRenderer(gl, bus), director = new Director(BEATS, bus, LANG);
document.documentElement.lang = LANG;
const sound = createSound(bus, director), ui = createUi({ root: document.getElementById('ui')!, canvas, bus, director, sound, lang: LANG });
// the cord in the first drawing already answers while the scenes are being set up; the lamp waits for its own shaders only
for (const make of scenes(renderer)) { renderer.add(make()); await painted(); }

const wish = q.get('q'), governor = new Governor(gl, wish === 'low' || wish === 'medium' || wish === 'high' ? wish : null), over: Partial<Pick<Frame, 'year' | 'hand' | 'lamp' | 'story' | 'ring'>> = {};
let picked: Quality | null = null, t = 0, index = 0, last = performance.now(), frozen = false, W = 0, H = 0, mine: { eye: Vec3; look: Vec3; fov: number } | null = null, manual = false;
/** Film only: the story's own clock (since, done) may run up to 1.5 times faster than t in some beats, so that a hundred seconds fit into sixty. */
let pace: (beat: number) => number = () => 1;
/** ?at=three or ?at=4: begin there. ?auto: it presses by itself. */
if (q.has('at')) director.go(isNaN(Number(q.get('at'))) ? at(q.get('at')!) : Number(q.get('at')), 0);
if (q.has('auto')) director.auto = true;

function frame(dt: number): Frame {
  if (!frozen) director.update(dt * pace(director.beat));
  t += dt;
  const story = over.story ?? director.story, i = clamp(Math.floor(story), 0, BEATS.length - 1), a = BEATS[i], b = BEATS[Math.min(i + 1, BEATS.length - 1)], k = story - i, hand = over.hand ?? lerp(a.hand, b.hand, k);
  const rate = 12 / Math.max(hand, 0.02), base = { story, since: director.since, beat: director.beat, done: director.done, pointer: ui.pointer }, cam = camera(BEATS, { ...base, held: director.held2, stop: director.stop, calm: director.calm }, W / H);
  if (mine) { const v = sub(mine.look, mine.eye), dist = Math.hypot(...v), fwd = norm(v), side = norm(cross(fwd, [0, 1, 0])); Object.assign(cam, { eye: mine.eye, fwd, up: cross(side, fwd), fov: mine.fov, shift: [0, 0], dist, focus: dist, near: dist * 0.01, far: dist * 200 + 60 }); }
  return {
    t, dt, index: index++, ...base, beat: director.beat, done: director.done, ring: over.ring ?? director.ring, year: over.year ?? lerp(a.year, b.year, k), hand, first: director.first, lamp: over.lamp ?? director.lamp, lit: director.lit, aim: director.aim, pick: director.picked, ended: director.ended,
    talk: director.talk, stop: director.stop, held: director.held2, turn: director.turn,
    tick: rate > 100 ? t : Math.floor(t * rate) / rate, cam, width: W, height: H, quality: picked ?? governor.now.quality, cord: ui.cord,
  };
}
function size(): void {
  const [w, h] = governor.size(canvas.clientWidth, canvas.clientHeight);
  if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; renderer.resize(w, h); }
}
function draw(dt: number): Frame { size(); const f = frame(dt); renderer.render(f); ui.update(f); sound.update(f); return f; }
function loop(now: number): void {
  requestAnimationFrame(loop); // (first: one failed picture must not stop the story)
  const ms = now - last, dt = clamp(ms / 1000, 0, 0.1); last = now;
  if (!manual) { draw(dt); governor.tell(ms, director.since > 0.3 || director.beat === 0); }
}

const api = {
  director, bus, stats: () => ({ frames: index, opened, story: director.story, ...renderer.stats(), w: W, h: H, quality: picked ?? governor.now.quality, level: governor.level, card: governor.name, kind: governor.kind, frame: governor.ms }),
  /** Stand still at a moment: beat (name or number), seconds since it began, seconds since its gate was passed. free() lets it go on. */
  go: (beat: string | number, since = 1e3, done = -1) => { frozen = true; director.go(typeof beat === 'number' ? beat : at(beat), since, done); }, free: () => { frozen = false; },
  set: (o: typeof over) => Object.assign(over, o), eye: (e: typeof mine) => { mine = e; }, quality: (v: Quality) => { picked = v; }, renderer, sound, ui,
  /** Film: take the clock into your own hands; every step(dt) draws exactly one picture. */
  manual: (on: boolean) => { manual = on; }, step: (dt: number) => draw(dt), pace: (f: typeof pace) => { pace = f; }, beats: BEATS.map((b) => b.id),
};
declare global { interface Window { __FIFTY: typeof api; __ready: boolean } }
window.__FIFTY = api;
watchLoss(canvas, () => { const p = document.createElement('p'); p.setAttribute('role', 'alert'); p.style.cssText = 'position:fixed;inset:0;margin:auto;height:3em;text-align:center;color:#f4ead6;font:16px/1.5 Georgia,serif'; p.textContent = { en: 'The graphics chip gave up. Closing other tabs and loading the page again can help.', tr: 'Ekran kartı pes etti. Öbür sekmeleri kapatıp sayfayı yeniden açmak işe yarayabilir.', es: 'El chip gráfico se rindió. Cerrar otras pestañas y recargar la página puede ayudar.' }[LANG]; document.body.append(p); });
/** ?info: which card, which level, how long a picture takes. For the people who test it, in the corner. */
if (q.has('info')) { const box = document.createElement('pre'); box.style.cssText = 'position:fixed;left:8px;top:8px;margin:0;z-index:9;color:#9fd;background:#000a;padding:6px 8px;font:12px/1.4 monospace;pointer-events:none;white-space:pre-wrap;max-width:90vw'; document.body.append(box); setInterval(() => { const s = api.stats(); box.textContent = `${s.card}\n${s.kind} · ${s.quality} (${s.level}) · ${s.w}x${s.h} · ${s.frame.toFixed(1)} ms · ${s.draws} draws · ${BEATS[director.beat].id} ${director.since.toFixed(1)}`; }, 400); }
tell(); void start().then(() => { tell(); size(); last = performance.now(); requestAnimationFrame(loop); requestAnimationFrame(() => requestAnimationFrame(() => { window.__ready = true; document.documentElement.classList.add('ready'); tell(); })); }).catch(reportError);
