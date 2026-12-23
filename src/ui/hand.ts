/**
 * The viewer's hand. Mouse, touch, pen and keys all become one finger with one place: the button, the cord or the picture.
 * Rules worth knowing:
 *   Phones allow sound only when a finger LIFTS, a mouse and a key allow it when they go down: so the first lamp goes on at that moment.
 *   A second finger is ignored. A finger that stays down from one beat into the next does nothing until it comes again.
 *   Hovering counts only for a pointer that comes, never for one that has been resting there.
 *   Whoever holds 'Stop' holds it until the finger lifts, wherever it has wandered; a phone trembles with it. Whoever holds its place before it is there holds it as soon as it comes.
 */
import { type Bus } from '../contracts';
import type { Director } from '../director';
import type { Sound } from '../audio/sound';
import { lerp, smooth } from '../math';
import { Cord } from './cord';
import { type Place } from './place';

type By = 'mouse' | 'touch' | 'key';
type On = 'button' | 'cord' | 'picture';
export interface Finger { id: number; by: By; on: On; /** where it is and where it came down */ x: number; y: number; x0: number; y0: number; /** seconds it has been down */ time: number; /** what it was for has happened */ spent: boolean }
interface Spot { x: number; y: number; w: number; h: number }

const MOVE = 24;
const away = (r: Spot, x: number, y: number): number => Math.hypot(Math.max(Math.abs(x - r.x) - r.w / 2, 0), Math.max(Math.abs(y - r.y) - r.h / 2, 0));

export class Hand {
  finger: Finger | null = null;
  /** The mouse, once it has been seen. */
  mouse: { x: number; y: number } | null = null;
  /** Where the bead hangs on the screen, how many pixels a metre is there, and whether the cord is in the picture. */
  bead = { x: 0, y: 0, metre: 100, there: false };
  /** A key pressed the button: no show. */
  byKey = false;
  /** Something in the room of 2076 was touched that is not the cord (ear and eye may answer). */
  onTouch: (x: number, y: number) => void = () => {};
  /** Somebody grabs at the card that has turned over (px). */
  onGrab: (x: number, y: number) => void = () => {};
  private spot: Spot = { x: 0, y: 0, w: 1, h: 1 };
  private place: Place | null = null;
  private watch = { key: '', x: 0, y: 0, armed: false, moved: false, over: 0, on: false };
  private last = { x: 0, y: 0, t: 0 }; private told = 0; private lifted = false; private buzz = 0;

  constructor(private readonly o: { button: HTMLButtonElement; cordButton: HTMLButtonElement; bus: Bus; director: Director; sound: Sound; cord: Cord }) {
    const opt = { passive: false } as const, own = (e: Event): boolean => !!(e.target as Element | null)?.closest?.('[data-own]');
    addEventListener('pointerdown', (e) => {
      if (own(e) || e.button !== 0) return;
      if (this.finger?.by === 'key') this.up(false); // (its keyup went to another window)
      if (this.finger) { e.preventDefault(); return; }
      const by: By = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      if (by === 'mouse') this.move(e.clientX, e.clientY);
      this.down(e.pointerId, by, e.clientX, e.clientY);
      try { (e.target as Element).setPointerCapture(e.pointerId); } catch { /* the pointer is gone already */ }
    }, opt);
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.move(e.clientX, e.clientY);
      const f = this.finger; if (!f || f.id !== e.pointerId) return;
      f.x = e.clientX; f.y = e.clientY;
      if (f.on === 'cord') o.cord.drag((f.x - f.x0) / this.bead.metre);
      if (f.by === 'touch') this.breeze(f.x, f.y);
    }, opt);
    const up = (e: PointerEvent, ok: boolean): void => { if (this.finger?.id === e.pointerId) { this.finger.x = e.clientX; this.finger.y = e.clientY; this.up(ok); } };
    addEventListener('pointerup', (e) => up(e, true)); addEventListener('pointercancel', (e) => up(e, false));
    addEventListener('touchend', () => { if (this.lifted) { this.lifted = false; o.sound.begin(); } }, { passive: true }); // (some phones count only this one as a touch)
    addEventListener('mouseleave', () => { this.mouse = null; });
    addEventListener('blur', () => this.up(false));
    // no long press menu, no selection, no pull to refresh, no pinch
    for (const n of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart']) addEventListener(n, (e) => e.preventDefault(), opt);
    addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, opt);
    addEventListener('keydown', (e) => this.key(e)); addEventListener('keyup', (e) => { if (this.finger?.by === 'key' && this.finger.id === e.keyCode) this.up(true); });
    for (const b of [o.button, o.cordButton]) b.addEventListener('mousedown', (e) => e.preventDefault()); // only Tab brings the focus here
    // screen readers press without a finger: one press is the whole gesture
    o.button.addEventListener('click', (e) => { if (e.detail !== 0 || this.finger) return; o.sound.begin(); if (this.helper && o.director.holding) { this.helper = 0; o.director.press(false); return; } o.director.press(true); if (o.director.holding) this.helper = 1; else { o.director.press(false); this.grab(); } });
    o.bus.on('turn', (e) => { if (e.why === 'slipped' && this.finger?.by === 'touch') this.shake([80, 40, 150]); });
    o.cordButton.addEventListener('click', (e) => { if (e.detail === 0 && !this.finger && !(this.helper && o.cord.hold !== 'no')) { o.sound.begin(); this.take('key', true); this.helper = 1; } });
    document.addEventListener('visibilitychange', () => { o.director.paused = document.hidden; if (document.hidden) this.up(false); else if (this.sleep) this.awake(); });
  }
  /** From 2038 to the last cord nobody has to touch the screen for almost a minute, and a phone would go dark. It may again five minutes after the last touch. */
  private awake(): void {
    clearTimeout(this.sleep); this.sleep = window.setTimeout(() => { this.sleep = 0; void this.lock?.release(); }, 3e5); if (this.lock) return;
    try { navigator.wakeLock?.request('screen').then((l) => { this.lock = l; l.addEventListener('release', () => { this.lock = null; }); }, () => { /* not now */ }); } catch { /* not here */ }
  }
  private lock: WakeLockSentinel | null = null; private sleep = 0;
  /** A press without a finger is held by the page itself until its purpose is served. */
  private helper = 0;

  /** May the cord be reached where this finger is? */
  overCord(x: number, y: number): boolean {
    const p = this.place, b = this.bead; if (!p || !b.there) return false;
    const w = p.tall ? p.w * 0.44 : 200;
    return Math.abs(x - b.x) < w / 2 && y > Math.min(96, b.y * 0.4) && y < b.y + Math.max(34, (this.o.director.beat === 8 || (!this.o.director.beat && this.o.director.done < 0) ? 0.22 : 0.13) * b.metre);
  }
  private shake(ms: number | number[]): void { if (!this.o.cord.calm) try { navigator.vibrate?.(ms); } catch { /* not on this phone */ } }
  /** A key or a screen reader has no place: it comes from below, a little from the left, a little from the right. */
  private grab(): void { this.side = -this.side; this.onGrab(this.spot.x + this.side * 30, this.spot.y + this.spot.h * 0.6); }
  private side = 1; private idle = 0;
  private overButton(x: number, y: number, slack = 0): boolean { return away(this.spot, x, y) <= slack; }

  private down(id: number, by: By, x: number, y: number): void {
    const { director: d, sound, cord } = this.o, g = d.now.gesture;
    if (by !== 'touch') sound.begin();
    const button = by === 'key' ? g !== 'lamp' : this.overButton(x, y, by === 'touch' ? 26 : 8), anywhere = by === 'touch' && g === 'hover';
    const f: Finger = (this.finger = { id, by, on: 'picture', x, y, x0: x, y0: y, time: 0, spent: false });
    this.byKey = by === 'key';
    if (by !== 'key' && this.overCord(x, y) || by === 'key' && g === 'lamp') { f.on = 'cord'; this.take(by); return; }
    if (button && d.asked >= 0) { f.on = 'button'; d.reach(); return; } // 2048: too late, whoever presses
    if (button || anywhere) {
      if (d.open) { f.on = 'button'; d.press(true); if (d.holding && by === 'touch') this.shake(14); else if (by === 'key' && d.turn >= 0) this.grab(); return; }
    }
    if (d.turn >= 0 && by !== 'key') this.onGrab(x, y);
    d.hurry();
    if (d.now.id === 'room') { cord.kick(0.028); this.onTouch(x, y); }
  }
  /** Take the cord. In the beginning any touch is enough, in 2076 it has to be held; everywhere else it only swings. */
  private take(_by: By, _helped = false): void {
    const { director: d, cord } = this.o;
    d.hurry();
    if (d.now.gesture === 'lamp' && d.open) cord.grab(false);
    else cord.kick(0.3);
  }
  private up(ok: boolean): void {
    const f = this.finger, { director: d, cord, sound } = this.o; if (!f) return;
    this.finger = null; if (ok) this.awake();
    if (ok && f.by === 'touch') { sound.begin(); this.lifted = true; }
    if (f.on === 'button') { d.press(false, ok && (f.by === 'key' || this.overButton(f.x, f.y, 24))); return; }
    if (f.on !== 'cord') return;
    if (ok && !f.spent && d.now.gesture === 'lamp') d.pull(); // on: the first lamp; off: one tap
    cord.drop();
  }

  private key(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const { director: d, sound } = this.o, k = e.key, finger = k === ' ' || k === 'Enter';
    if ((k === 'm' || k === 'M') && !e.repeat) { this.onMute(); return; }
    if (['Tab', 'Shift', 'Escape'].includes(k)) return;
    if (finger && (e.target as Element | null)?.closest?.('[data-own]')) return;
    if (finger) e.preventDefault();
    if (e.repeat || this.finger) return;
    if (finger || d.now.gesture === 'hover') { if (finger || d.open) this.down(e.keyCode, 'key', -1, -1); else sound.begin(); }
  }
  onMute: () => void = () => {};

  private move(x: number, y: number): void { this.mouse = { x, y }; this.breeze(x, y); }
  /** Something passes the cord: it stirs, as string does in moving air. */
  private breeze(x: number, y: number): void {
    const t = performance.now(), dt = (t - this.last.t) / 1000, dx = x - this.last.x, dy = y - this.last.y; this.last = { x, y, t };
    if (dt <= 0 || dt > 0.2 || !this.overCord(x, y) || this.o.cord.hold !== 'no') return;
    const near = 1 - Math.min(1, Math.abs(x - this.bead.x) / (0.5 * (this.place!.tall ? this.place!.w * 0.44 : 200))), v = Math.max(-900, Math.min(900, dx / dt)) / 900;
    this.o.cord.wind(v * near * 0.02, Math.max(-900, Math.min(900, dy / dt)) / 900 * near * 0.008);
  }

  /** at: where the card is just now, if it is not in its place. */
  update(dt: number, p: Place, at?: { x: number; y: number }): void {
    const { director: d, cord, bus } = this.o, F = this.finger; this.place = p; this.spot = at?.x ? { ...p.button, ...at } : p.button;
    if (F) F.time += dt;
    if (F?.on === 'picture' && d.now.resist && d.open && d.turn < 0 && !d.down && F.time < d.since && (F.by === 'key' || this.overButton(F.x, F.y, 26))) { F.on = 'button'; d.press(true); }
    if (F?.by === 'touch' && d.holding && d.now.resist) { this.buzz -= dt; if (this.buzz <= 0) { this.shake(Math.round(lerp(10, 34, d.ring))); this.buzz = lerp(0.8, 0.1, Math.sqrt(d.ring)); } } else this.buzz = 0.5;
    // 2026: a mouse or a key has pulled as soon as it has pressed
    if (F && F.on === 'cord' && F.by !== 'touch' && !F.spent && d.now.gesture === 'lamp' && F.time >= 0.15) { F.spent = true; if (d.pull()) cord.drop(); }
    if (cord.update(dt)) { if (F) F.spent = true; if (d.pull()) cord.drop(); }
    // 2076: the cord draws back from every hand that comes near
    const m = F && F.by !== 'key' ? F : this.mouse, b = this.bead, rest = b.y - cord.state.pull * 0.1 * b.metre, near = d.now.id === 'room' && d.since > 2 && b.there && m ? smooth(1, 0.42, Math.hypot(m.x - b.x, Math.max(m.y - rest, rest - 0.34 * b.metre - m.y, 0)) / Math.max(90, 0.42 * b.metre)) : 0;
    if (d.now.id !== 'room' && cord.state.pull < 0) cord.still(); cord.flee = near;
    // the last cord: it stirs once when it is there, and again whenever nobody has touched it for five seconds
    const last = d.now.id === 'end' && d.open; this.idle = !last ? 5 : F || cord.hold !== 'no' ? 0 : this.idle + dt; if (last && this.idle >= 5) { this.idle = 0; cord.nudge(); }
    if (this.helper) { // (screen readers)
      if (cord.hold === 'light') { if (cord.time > 0.15) { d.pull(); cord.drop(); this.helper = 0; } } else if (cord.hold === 'no' && !d.holding) { this.helper = 0; d.press(false); } else if (d.now.gesture === 'click') { d.press(false); this.helper = 0; } // ('Stop' stays pressed: a second press lets go)
    }
    if (cord.state.pull !== this.told) { this.told = cord.state.pull; bus.say('cord', { pull: Math.max(0, this.told) }); }
    this.hover(dt, d);
  }

  /** A pointer that comes is enough. */
  private hover(dt: number, d: Director): void {
    const g = d.now.gesture, w = this.watch, m = this.mouse, ask = d.asked;
    if (ask < 0 && (g !== 'hover' || !d.open)) { if (w.on) { w.on = false; this.o.bus.say('hover', { on: false }); } w.key = ''; return; }
    const key = `${d.beat}/${d.cuts}/${ask}`, seen = ask < 0 ? d.since - d.now.ready : d.since - d.now.asks![ask].from + 0.4;
    if (w.key !== key) Object.assign(w, { key, armed: false, moved: false, over: 0 });
    if (!m) { if (seen >= 0.8) w.armed = w.moved = true; return; } // it comes in from outside the window: that is a movement, too
    if (!w.armed) { if (seen >= 0.8) Object.assign(w, { armed: true, x: m.x, y: m.y }); return; }
    if (Math.hypot(m.x - w.x, m.y - w.y) >= MOVE) w.moved = true;
    const far = away(this.spot, m.x, m.y), on = w.moved && far <= 0;
    if (on !== w.on) { w.on = on; this.o.bus.say('hover', { on }); }
    w.over = on ? w.over + dt : 0;
    if (on && ask >= 0 && w.over >= 0.04) d.reach(); else if (on && w.over >= 0.12) d.near();
  }
}
