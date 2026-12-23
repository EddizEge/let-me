/**
 * Everything that lies in front of the picture: the story's lines, the year, the button, the word on the tag, three languages,
 * the credits, and in the corners the sound and the way back. All of it is drawn from the Frame on the clock of the picture.
 */
import { camera, project } from '../camera';
import { BEAD, big, HOME, HOUSE, type Bus, type Frame, type Lang } from '../contracts';
import type { Director } from '../director';
import type { Sound } from '../audio/sound';
import { add, clamp, lerp, qrot, smooth, type Vec3 } from '../math';
import { lampAt, tagAt } from '../scenes/kitchen/lamp';
import { YEAR_AT, YEAR_SIZE } from '../scenes/kitchen/places';
import { LAMP } from '../scenes/city/dawn';
import { WHITE } from '../scenes/street/signs';
import { BULB } from '../scenes/street/stage';
import { Button } from './button';
import { Cord } from './cord';
import { Ease } from './ease';
import { card, END, Film } from './film';
import { First } from './first';
import { Hand } from './hand';
import { Keeps, table as cards, tall, type Table } from './keep';
import { compose } from './letters';
import { corners, languages } from './margin';
import { place, KITCHEN, type Place } from './place';
import { NAMES } from './text';
import { Tag } from './tag';
import { Title } from './title';
import { Tone } from './tone';
import { tooth, Words } from './words';
import './ui.css';

export interface Ui {
  update(f: Frame): void; pointer: [number, number]; cord: { pull: number; swing: [number, number] };
  /** Where the bead hangs on the screen, and how somebody holds the cord (tests). */
  readonly bead: { x: number; y: number; metre: number; there: boolean }; readonly hold: string;
  /** The end of the film: the name of the piece (the first line) and what stands below it, in the light of the lamp (src/ui/film.ts). */
  card(lines: string[]): HTMLElement & { light(s: number): void };
}
declare module '../contracts' { interface Events { /** The room of 2076 was touched, but not the cord: a fingernail on porcelain. x, y = 0..1 on the screen. */ touch: { x: number; y: number }; /** 'shout': the turned card has jumped away from somebody, for the first, second or third time. */ dodge: { n: number } } }

const home = (q: Vec3): Vec3 => add(HOME, q);
const OUT = 0.16, /** What the picture is darkened with behind the words: its own dark. */ SHADE: Record<string, string> = { three: '9 8 28', shout: '6 8 22', call: '17 17 44', planet: '4 4 8', room: '5 7 11' };
let wide = innerWidth, high = innerHeight; // the picture's own size, in px of the page: the bars of a phone's browser come and go
/** Where the year stands in a beat: on a wide screen in the sky of 2048, and higher than elsewhere in 2038 and 2060. It moves to another place only while nobody sees it. */
const spot = (id = ''): string => (wide >= high && id === 'call' ? 'sky' : wide >= high && (id === 'planet' || id === 'shout') ? 'high' : '');

export function createUi(o: { root: HTMLElement; canvas: HTMLCanvasElement; bus: Bus; director: Director; sound: Sound; lang: Lang }): Ui {
  const { root, canvas, director: d, bus, sound } = o, film = /[?&]film\b/.test(location.search), plays = film && /[?&]auto\b/.test(location.search), cord = new Cord(), tone = new Tone(canvas, film), first = new First(root);
  for (const k of [1, 0.8, 0.6, 0.4, 0.2]) setTimeout(() => tooth(k), 0); // while the shaders are still being compiled
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, id: string): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.id = id; root.append(e); return e; };
  const dip = make('canvas', 'dip'), scrim = make('div', 'scrim'), pool = make('div', 'pool'), tag = new Words(root, 'tag'), table = new Words(root), slots = [0, 1, 2].map((i) => ({ w: new Words(root, i ? '' : 'line'), id: -1, left: -1, off: false })), year = new Words(root, 'year');
  const pull = new Tag(root), button = new Button(root), string = make('button', 'cord'); string.type = 'button'; string.innerHTML = '<svg aria-hidden="true"><path class="focus" fill="none"/></svg>';
  const say = make('div', 'say'); say.setAttribute('aria-live', 'polite');
  const hand = new Hand({ button: button.el, cordButton: string, bus, director: d, sound, cord });
  const tell = (l: Lang): void => { d.lang = l; document.documentElement.lang = l; string.setAttribute('aria-label', NAMES[l].cord); frame.relabel(l); };
  const langs = languages(root, d, (l) => { try { localStorage.setItem('let-me.lang', l); } catch { /* private window */ } tell(l); }), keeps = new Keeps(root, d, () => sound.begin()), title = new Title(root), frame = corners(root, sound), actor = plays ? new Film(root) : null;
  hand.onMute = frame.toggle; hand.onGrab = (x, y) => button.startle(x, y); button.onDodge = (n) => bus.say('dodge', { n }); bus.on('late', (e) => button.tooLate(e.n)); hand.onTouch = (x, y) => bus.say('touch', { x: x / wide, y: y / high });
  if (!/[?&]lang=/.test(location.search)) try { const l = localStorage.getItem('let-me.lang') as Lang | null; if (l && l in NAMES) d.lang = l; } catch { /* private window */ }
  tell(d.lang); bus.on('line', (e) => { if (e.text) say.textContent = e.text; }); bus.on('lamp', (e) => { if (!e.on) say.textContent = ['Let Me.', ...NAMES[d.lang].credits].join('\n'); });
  const measure = (): void => { wide = canvas.clientWidth || innerWidth; high = canvas.clientHeight || innerHeight; }; measure();
  const slow = matchMedia('(prefers-reduced-motion: reduce)'), ease = (): void => { d.calm = cord.calm = slow.matches; }; ease(); slow.addEventListener('change', ease);
  d.film = plays;

  const shade = new Ease(0), deep = new Ease(0), away = new Ease(0); const lake = { x: 0, y: 0, w: 0, h: 0 }; let over = false, dyed = '', paper: 'pull' | 'again' = 'pull', cuts = d.cuts, faded = -1, painted = '', veiled = '', halo = '';
  /** Lay a block of words flat onto something in the world: at = its middle, rot = its own x to the right and y up; mm = the width it was written for. */
  const lay = (f: Frame, w: Words, at: Vec3, x: Vec3, y: Vec3, scale: number, world: (p: Vec3) => Vec3, dy = 0): { size: number; front: boolean } => {
    const W = wide, H = high, q = (p: Vec3): [number, number, number] => { const s = project(f.cam, world(p), W / H); return [s[0] * W, s[1] * H, s[2]]; };
    const c = q(at), a = q(add(at, x)), b = q(add(at, y)), ax = (a[0] - c[0]) / scale, ay = (a[1] - c[1]) / scale, bx = -(b[0] - c[0]) / scale, by = -(b[1] - c[1]) / scale;
    w.el.style.transform = `matrix(${ax.toFixed(5)},${ay.toFixed(5)},${bx.toFixed(5)},${by.toFixed(5)},${c[0].toFixed(2)},${c[1].toFixed(2)}) translate(${(-w.w / 2 - w.margin).toFixed(2)}px, ${(-w.base * 0.555 - w.margin + dy).toFixed(2)}px)`;
    return { size: Math.hypot(bx, by) * scale, front: c[2] > 0 && ax * by - ay * bx > 0 };
  };

  const ui: Ui = {
    pointer: [0, 0], cord: cord.state, bead: hand.bead, get hold() { return cord.hold; }, card: (texts) => card(texts, place(wide, high, 'lamp', film)),
    update(f) {
      measure(); const W = wide, H = high, id = d.now.id, indoors = KITCHEN.has(id), p = place(W, H, id, film), late = d.beat === 8, names = NAMES[d.lang], world = (q: Vec3): Vec3 => (late ? big : home)(q);
      const cut = cuts !== d.cuts; if (cut) { cuts = d.cuts; for (const s of slots) s.id = -1; tone.forget(); }
      reach(f.cam, lampAt(f, late ? 2076 : 2026).bead, world, indoors);
      hand.update(f.dt, p, button.at); first.leave(f);

      // the picture leans a little with the mouse, but the first and the last one stand perfectly still
      const lean = d.beat > 0 && d.beat < 8 && !d.calm ? 1 : 0, k = 1 - Math.exp(-f.dt * 3), m = hand.mouse;
      ui.pointer[0] += ((m ? (m.x / W) * 2 - 1 : 0) * lean - ui.pointer[0]) * k; ui.pointer[1] += ((m ? (m.y / H) * 2 - 1 : 0) * lean - ui.pointer[1]) * k; if (!lean && Math.abs(ui.pointer[0]) + Math.abs(ui.pointer[1]) < 1e-4) ui.pointer[0] = ui.pointer[1] = 0;

      slots[0].w.el.style.fontSize = p.size.toFixed(1) + 'px'; // (the film tool asks how large the words are)
      lines(f, p); years(f, p, late, world);
      button.update(f, d, p, names, { byKey: hand.byKey, calm: d.calm, pile: pile(f, W, H), pointer: hand.finger?.by === 'touch' ? hand.finger : hand.mouse, lamp: lamp(f, W, H) });

      // the word on the tag
      const t = d.beat < 2 ? tagAt(f) : null; if (d.ended >= 0) paper = 'again'; else if (d.beat > 1 || (!d.beat && d.done < 0)) paper = 'pull'; // (what is written on it does not change in the air)
      if (t) { const text = paper === 'pull' ? names.pull : `${names.again}.`; tag.write({ text, size: Math.min(66, 152000 / compose(text, 1e6, 'center', 0).wide), wide: 1e4, align: 'center', hand: 1, weight: 92 }).draw(9, f.t, -1, !t.hangs); const r = lay(f, tag, t.at, qrot(t.rot, [0.1, 0, 0]), qrot(t.rot, [0, 0.1, 0]), 100, world, 7); tag.el.style.color = f.first ? '#2A221C' : '#07060a'; tag.el.style.visibility = r.front ? '' : 'hidden'; } else tag.draw(0, 0, 9);

      pull.update(f, d, names.pull, (q) => { const s = project(f.cam, home(q), W / H); return [s[0] * W, s[1] * H]; });
      langs.update(d.beat === 0 && d.done < 0 && (d.ended < 0 || d.ended > 2.6 && !plays), f.t, p, over = p.tall && d.beat === 0 && (d.ended >= 0 || (over && d.done >= 0))); keeps.update(f, p, desk); title.update(f, d, p, plays ? { ...names, credits: ['Play it in your browser.', 'lab.edizegemercan.com', ''] } : names, p.tall && d.beat === 0 ? edge(p) : 0);
      if (actor) { // the viewer of the film
        if ((d.beat === 0 && d.done < 0 && d.ended < 0) || (d.now.id === 'end' && d.since > END.touch)) { if (cord.hold === 'no') cord.grab(false); } else if (cord.hold === 'light') cord.drop();
        actor.update(d, p, hand.bead, button.at, desk?.cards[d.wish] ?? null);
      }
      if (d.calm && d.since === 0 && d.beat > 0 && d.beat < 9 && d.lit !== 0) { dip.width = canvas.width; dip.height = canvas.height; dip.getContext('2d')!.drawImage(canvas, 0, 0); away.set(1); }
      const veil = away.to(0, 0.8, f.t).at(f.t); if (veil !== faded) { faded = veil; dip.style.opacity = veil.toFixed(3); }
    },
  };

  /** Where is the cord on the screen, and how much of the screen reacts to it? */
  function reach(cam: Frame['cam'], bead: Vec3, world: (p: Vec3) => Vec3, indoors: boolean): void {
    const W = wide, H = high, a = project(cam, world(bead), W / H), b = project(cam, world([bead[0], bead[1] - 0.1, bead[2]]), W / H), y = a[1] * H, there = indoors && a[2] > 0;
    Object.assign(hand.bead, { x: a[0] * W, y, metre: Math.abs(b[1] - a[1]) * H * 10, there });
    const w = W < H ? W * 0.44 : 200, top = Math.min(96, y * 0.4), h = Math.max(20, y + Math.max(34, (d.beat === 8 || (!d.beat && d.done < 0) ? 0.22 : 0.13) * hand.bead.metre) /* (with the tag on it) */ - top), key = there ? `${(a[0] * W - w / 2).toFixed(0)},${top.toFixed(0)},${w.toFixed(0)},${h.toFixed(0)}` : '';
    if (key === painted) return; painted = key; string.style.display = there ? 'block' : 'none'; if (!there) return;
    Object.assign(string.style, { transform: `translate(${(a[0] * W - w / 2).toFixed(0)}px, ${top.toFixed(0)}px)`, width: w.toFixed(0) + 'px', height: h.toFixed(0) + 'px' });
    const r = Math.max(15, 0.055 * hand.bead.metre); string.querySelector('path')!.setAttribute('d', `M${w / 2 - r} ${y - top + 2}c-1 ${-r * 1.4} ${r * 2 + 3} ${-r * 1.5} ${r * 2 + 1} 0c-1 ${r * 1.35} ${-r * 2 - 2} ${r * 1.4} ${-r * 2} ${-r * 0.2}`);
    string.classList.toggle('quiet', d.beat > 0);
  }

  /** Upright: how far down the front of the table reaches with the year on it, once the camera stands in this beat (as long as somebody holds the first button it still stands in the one before). The words begin below that. */
  let front = { key: '', y: 0 };
  function edge(p: Place): number {
    const key = `${d.beat}|${p.w}|${p.h}`, a = p.w / p.h, y = (story: number): number => project(camera(d.beats, { story, since: 0, pointer: [0, 0] }, a), (d.beat === 8 ? big : home)(YEAR_AT), a)[1] * p.h;
    if (front.key !== key) front = { key, y: y(d.beat) };
    return front.y;
  }
  /** The last question and its four cards. */
  let desk: Table | null = null, laid = '';
  function question(p: Place): void {
    const b = d.now, key = b.keeps ? `${d.lang}|${p.w}|${p.h}` : ''; if (key === laid) return; laid = key; desk = b.keeps ? cards(p, b.lines.slice(-2).map((l) => l.text[d.lang]), p.tall ? edge(p) : 0) : null;
  }
  /** Seconds since a line began to go because another one is about to be written in its place, -1 = it stays: two of them never lie on top of each other. */
  function going(id: number): number {
    const k = id % 100, L = d.now.lines, x = d.now.resist, c = x?.costs; let t: number, end = 1e4, next = 1e4;
    if (c && k >= 10) { if (!d.holding) return -1; t = d.held2; end = next = c[k - 10 + 1]?.at ?? 1e4; }
    else { const l = L[k]; if (!l || (x && d.open)) return -1; t = l.after ? d.done : d.since; end = l.at + (l.stay ?? 1e4); for (let j = k + 1; j < L.length; j++) if ((!L[j].keep || desk?.short) && !!L[j].after === !!l.after) { next = L[j].at; break; } }
    return next < 1e4 && next - end < OUT ? Math.max(-1, t - (Math.min(end, next) - OUT)) : -1;
  }
  /** The story's own words. */
  function lines(f: Frame, p: Place): void {
    question(p); if (desk) p = { ...p, size: desk.size, wide: desk.wide, x: p.tall ? (p.w - desk.wide) / 2 : p.x };
    const rows = desk?.short ? d.rows.slice(-1) : d.rows, by = d.now.hand;
    for (const s of slots) if (s.id >= 0 && !rows.some((r) => r.id === s.id)) { s.left = rows.length ? 1 : s.left < 0 ? (s.off ? OUT : 0) : s.left + f.dt; if (s.left > OUT) s.id = -1; }
    const mine = rows.map((r) => { let s = slots.find((x) => x.id === r.id && x.left < 0); if (!s) { s = slots.find((x) => x.id < 0) ?? slots.reduce((a, b) => (b.left > a.left ? b : a)); s.id = r.id; s.left = -1; s.off = false; } const alone = d.now.resist && r.id % 100 === 9; s.w.write({ text: r.text, size: p.size * (alone ? 1.6 : 1), wide: p.wide, align: p.align, hand: alone ? 0 : by, seed: r.id }); return s; }); // ('Let me.' stands alone: nothing else is said, and it is said without a hand)
    // lines that will stand together (Line.keep) have their places from the beginning, and keep them while they go: nothing jumps
    const gap = p.size * 0.62, L = d.now.lines, id = (rows[0]?.id ?? 0) % 100, group: number[] = []; let i0 = id, i1 = id; if (rows.length && id < L.length && !desk?.short) { while (L[i0].keep && i0) i0--; while (L[i1 + 1]?.keep) i1++; }
    if (rows.length) for (let i = i0; i <= i1; i++) group.push(mine[i - id]?.w.h ?? (L[i] ? tall(L[i].text[d.lang], p.size, p.wide, p.align) : 0));
    const all = group.reduce((a, h) => a + h, 0) + gap * Math.max(0, group.length - 1); let y = desk ? desk.top(all) : p.hang === 'middle' ? Math.max(p.y - all / 2, edge(p) + p.size * 0.95) : p.y; const top = y; for (let i = i0; i < id && rows.length; i++) y += group[i - i0] + gap;
    if (first.gone) tone.look(p.x, top, p.wide, Math.max(all, p.size * 2.6), f.width, f.height, p.w, p.h);
    // the words are cream everywhere. As with subtitles: a soft breath of the picture's own dark around the letters; on an even ground nobody sees it, on a sunlit curtain it keeps them readable
    const own = SHADE[d.now.id] ?? '14 9 6', glow = [0.06, 0.2].map((r) => `drop-shadow(0 0 ${(p.size * r).toFixed(1)}px rgb(${own} / 0.5))`).join(' '); if (glow !== halo) { halo = glow; for (const w of [...slots.map((s) => s.w), year]) w.el.style.filter = glow; }
    const near = d.now.id === 'three' ? smooth(46, 24, f.cam.eye[2] - HOUSE.open) : 0, rooms = p.tall ? near : near * 0.8, sky = d.now.id === 'call' && p.tall; // in 2035 the camera goes so close to the house that rooms and walls stand right behind the words; in 2048 the red cord of your mother does
    // where the ground is too close to the words the picture itself gets a little darker towards that edge, like a vignette
    const T = Math.max(tone.mean, 0), need = Math.max(!rows.length || tone.mean < 0 ? 0 : clamp(smooth(0.27, 0.52, T) * 0.8 + smooth(0.1, 0.24, tone.rough) * 0.3, 0, 0.85), rooms * (rows.length ? 1 : 0.6), sky && rows.length ? 1 : 0), q = shade.to(need, 0.5, f.t).at(f.t);
    scrim.style.opacity = q.toFixed(3); if (rows.length || rooms > 0.01) { const reach = p.tall ? (p.hang === 'top' ? (top + all) / p.h + 0.16 + 0.05 * rooms : 1 - top / p.h + 0.13) : (p.x + p.wide) / p.w + 0.1, side = p.tall ? (p.hang === 'top' ? 'bottom' : 'top') : 'right', g = `linear-gradient(to ${side}, ${(sky ? [0.76, 0.76, 0.76, 0.7, 0.42, 0.12, 0] : [0.62, 0.6, 0.5, 0.33, 0.16, 0.05, 0]).map((v, i) => `rgb(${own} / ${(v * (1 + 0.36 * rooms)).toFixed(2)}) ${((reach * 100 * i) / 6).toFixed(0)}%`).join(', ')})`; if (g !== veiled) scrim.style.background = veiled = g; }
    // and on a really bright one (the pale houses of 2048, the lit rooms of 2035) a wide soft shadow lies behind the words themselves, the deeper the brighter it is there
    const lit = Math.max(tone.mean, tone.peak * 0.9), dark = deep.to(rows.length && tone.mean >= 0 && !desk ? smooth(0.2, 0.46, lit) : 0, 0.45, f.t).at(f.t); pool.style.opacity = dark.toFixed(3); pool.style.visibility = dark > 0.004 ? 'visible' : 'hidden';
    if (rows.length && dark > 0) {
      const broad = Math.max(...mine.map((s) => s.w.w)), to = { x: p.align === 'left' ? p.x + broad / 2 : p.w / 2, y: top + all / 2, w: broad * 1.3 + p.size * 7, h: all * 1.45 + p.size * 5.5 }, k = dark < 0.03 ? 1 : 1 - Math.exp(-f.dt * 7); for (const e of ['x', 'y', 'w', 'h'] as const) lake[e] += (to[e] - lake[e]) * k;
      pool.style.transform = `translate(${(lake.x - lake.w / 2).toFixed(1)}px, ${(lake.y - lake.h / 2).toFixed(1)}px) scale(${(lake.w / 400).toFixed(4)}, ${(lake.h / 200).toFixed(4)})`;
      if (dyed !== own) { dyed = own; pool.style.background = `radial-gradient(closest-side, ${[0.74, 0.73, 0.68, 0.56, 0.38, 0.2, 0.07, 0].map((a, i) => `rgb(${own} / ${a}) ${[0, 30, 46, 58, 70, 81, 91, 100][i]}%`).join(', ')})`; }
    }
    mine.forEach((s, i) => { const go = going(rows[i].id); s.off = go >= 0; s.w.put(p.align === 'left' ? p.x : p.x + (p.wide - s.w.w) / 2, y).draw(rows[i].age, f.t, s.off ? go : -1, d.calm); y += s.w.h + gap; });
    for (const s of slots) if (s.left >= 0 && s.id >= 0) s.w.draw(9, f.t, s.left, true); else if (s.id < 0) s.w.draw(0, 0, 9);
  }

  /** The year: on a tag on the table, and above the words. In 2076 it is the only thing that still happens: it grows with every press. */
  function years(f: Frame, p: Place, late: boolean, world: (q: Vec3) => Vec3): void {
    const far = d.beat > 2 && d.beat < 9, near = !far, going = d.beat === 3 && d.since < 1.4; // the table is still there while the camera leaves through the window
    if (far) {
      const by = f.year < 2033 ? 0.6 : 0, n = late ? Math.log2(d.year - 2075) : 0, grown = 1 + 0.12 * n; year.write({ text: String(n ? d.year : Math.round(f.year)), size: p.year.size * grown, wide: 1e4, align: 'left', hand: by, weight: lerp(72, 76, by), track: 34 }).draw(9, 0, -1, true);
      year.put(p.tall ? p.year.x - year.w / 2 : p.year.x, p.year.y + year.base * (p.tall ? -0.5 / grown : 0.5 / grown - 1)); const b = d.now, left = d.done >= 0 ? b.after - d.done : b.gesture === 'none' ? b.ready - d.since : 9, come = spot(d.beats[d.beat - 1]?.id) === spot(b.id) ? 1 : smooth(0.7, 1.3, d.since), go = spot(d.beats[d.beat + 1]?.id) === spot(b.id) ? 1 : smooth(0.06, 0.3, left);
      year.el.style.opacity = (0.72 * come * go * (d.beat === 3 ? smooth(0.5, 1, d.since) * (d.done >= 0 ? 1 - smooth(0.6, 0.9, d.done) : 1) : /* (the kid grows up: it is no longer that year) */ d.beat === 4 ? smooth(0.3, 0.9, d.since) : late ? lerp(1, 1.38, Math.max(n / 11, d.pressed >= 0 ? Math.exp(-d.pressed * 3.4) : 0)) : b.id === 'shout' && d.done >= 0 ? 1 - smooth(0, 0.16, d.done) + smooth(2.4, 3, d.done) : 1)).toFixed(2);
    } else year.draw(0, 0, 9);
    if (!near && !going) { table.draw(0, 0, 9); return; }
    const text = going ? String(d.beats[2].year) : String(Math.round(f.year)), size = (YEAR_SIZE[0] * 1000) / 2.62;
    const r = lay(f, table.write({ text, size, wide: 1e4, align: 'center', hand: 1, weight: 98, track: 26 }), YEAR_AT, [0.1, 0, 0], [0, 0.1, 0], 100, world); table.draw(9, f.t, -1, true); const seen = !r.front || r.size < 6 ? 0 : (f.first ? 1 : 0.5) * (going ? 1 - smooth(0.9, 1.4, d.since) : 1);
    table.el.style.color = '#1a120d'; table.el.style.opacity = String(seen); table.el.style.visibility = seen ? '' : 'hidden';
  }
  /** Where the red cord comes from that takes the card and presses it: out of the lamp in the square, from above in 2048, and over the planet out of the lamp that hangs above it. */
  function lamp(f: Frame, W: number, H: number): { x: number; y: number } {
    const id = d.now.id, s = id === 'shout' ? project(f.cam, [BULB[0], BULB[1] - 0.1, BULB[2]], W / H) : id === 'planet' ? project(f.cam, [0, LAMP.rim + 60, 0], W / H) : null, there = s && s[2] > 0;
    if (id === 'room') { const b = project(f.cam, big(lampAt(f, 2076).bead), W / H); return W < H ? { x: W * 1.04, y: H * 0.835 } : { x: b[0] * W, y: b[1] * H }; } // it hangs on the cord of the empty kitchen
    if (id === 'planet') { const k = there ? smooth(2.6, 4.2, d.since) : 0; return { x: lerp(W * (W < H ? 0.66 : 0.6), there ? s[0] * W : 0, k), y: there ? Math.max(s[1] * H, -12) : -12 }; } // (the great lamp comes into the picture from above while the camera flies back)
    return there ? { x: s[0] * W, y: Math.max(s[1] * H, -12) } : W < H ? { x: W * 1.03, y: H * 0.28 } : { x: W * 0.6, y: -12 };
  }
  /** The one white sheet over the square, on which the button lies down as the last card. */
  function pile(f: Frame, W: number, H: number): { x: number; y: number; w: number; h: number } {
    if (d.now.id !== 'shout') return { x: W / 2, y: H / 2, w: 60, h: 80 };
    const c = WHITE.at, a = project(f.cam, [c[0] - WHITE.w / 2, c[1] + WHITE.h / 2, c[2]], W / H), b = project(f.cam, [c[0] + WHITE.w / 2, c[1] - WHITE.h / 2, c[2]], W / H); return { x: ((a[0] + b[0]) / 2) * W, y: ((a[1] + b[1]) / 2) * H, w: Math.abs(b[0] - a[0]) * W, h: Math.abs(b[1] - a[1]) * H };
  }

  /*
   * Until the first picture is there (seconds, on a cold machine) index.html's drawing stands in for it, and everything already works: whoever pulls
   * gets light, sound and the first words at once. The clock here counts up from far below zero: what it started is over when the picture's own begins.
   */
  const born = performance.now(); let before = born;
  const wait = (now: number): void => {
    if (first.gone) return; const dt = clamp((now - before) / 1000, 0, 0.05), t = (now - born) / 1000 - 1e4; before = now; requestAnimationFrame(wait);
    if (d.beat) { first.drop(); return; }
    measure(); const W = wide, H = high, cam = camera(d.beats, { story: 0, since: 0, pointer: [0, 0] }, W / H), s = cord.state, p = place(W, H, 'lamp', film);
    reach(cam, [BEAD[0] + s.swing[0], BEAD[1] - s.pull * 0.1, BEAD[2]], home, true); hand.update(dt, p); langs.update(d.done < 0, t, p);
    if (d.done >= 0 && d.done < d.now.after - 0.6) d.update(dt); // (there the story waits: the next beat needs a camera)
    const f: Frame = { t, dt, index: 0, beat: 0, since: d.since, done: d.done, ring: 0, talk: d.talk, stop: 0, held: 0, turn: -1, story: 0, pointer: [0, 0], year: 2026, hand: 1, first: d.first, lamp: 0, lit: d.lit, aim: -1, pick: -1, ended: d.ended, tick: t, cam, width: W, height: H, quality: 'low', cord: s };
    first.draw(cam, W, H, NAMES[d.lang].pull, s, lampAt(f, 2026).on); if (d.first) { lines(f, p); sound.update(f); }
  };
  wait(born);
  return ui;
}
