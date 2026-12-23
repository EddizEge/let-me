/** Orders buffers in the background and keeps them. What is wanted first is made first. */
import { make, type Job } from './make';
import AudioWorker from './worker?worker&inline';

interface Slip { id: number; key: string; job: Job; by: number }

export class Library {
  private have = new Map<string, AudioBuffer>();
  private wait = new Map<string, Array<(b: AudioBuffer) => void>>();
  private todo: Slip[] = [];
  private busy = 0;
  private workers: Worker[] = [];
  private free: Worker[] = [];
  private at = new Map<number, Slip>();
  private id = 0;
  private quiet: Array<() => void> = [];
  /** Milliseconds of work so far (tools). */
  made = 0;

  constructor() {
    const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 2));
    try { for (let i = 0; i < n; i++) this.hire(); } catch { this.workers = []; this.free = []; }
  }
  private hire(): void {
    const w = new AudioWorker();
    w.onmessage = (e: MessageEvent<{ id: number; sr: number; ch: Float32Array[] }>) => { const s = this.at.get(e.data.id); this.at.delete(e.data.id); this.free.push(w); this.busy--; if (s) this.got(s, e.data.sr, e.data.ch); this.go(); };
    w.onerror = (e) => { e.preventDefault(); w.terminate(); this.workers = this.workers.filter((x) => x !== w); this.free = this.free.filter((x) => x !== w); for (const [id, s] of this.at) { this.at.delete(id); this.busy--; this.todo.unshift(s); } this.go(); };
    this.workers.push(w); this.free.push(w);
  }
  private got(s: Slip, sr: number, ch: Float32Array[]): void {
    const b = new AudioBuffer({ length: ch[0].length, numberOfChannels: ch.length, sampleRate: sr });
    ch.forEach((a, i) => b.copyToChannel(a as Float32Array<ArrayBuffer>, i));
    this.have.set(s.key, b);
    for (const f of this.wait.get(s.key) ?? []) f(b);
    this.wait.delete(s.key);
  }
  private go(): void {
    if (this.workers.length) { while (this.free.length && this.todo.length) { const w = this.free.pop()!, s = this.next(); this.at.set(s.id, s); this.busy++; w.postMessage({ id: s.id, job: s.job }); } }
    else if (this.todo.length && !this.busy) { this.busy = 1; setTimeout(() => { const s = this.next(), c = make(s.job); this.busy = 0; this.got(s, c.sr, c.ch); this.go(); }, 12); } // no workers (strict sandbox): one buffer per idle slice
    if (!this.busy && !this.todo.length) { const q = this.quiet; this.quiet = []; for (const f of q) f(); }
  }
  private next(): Slip { let k = 0; for (let i = 1; i < this.todo.length; i++) if (this.todo[i].by < this.todo[k].by) k = i; return this.todo.splice(k, 1)[0]; }

  /** by: when it is needed (any clock, smaller = sooner). */
  ask(job: Job, by = 0): void { this.when(job, () => {}, by); }
  when(job: Job, f: (b: AudioBuffer) => void, by = 0): void {
    const key = JSON.stringify(job), b = this.have.get(key);
    if (b) { f(b); return; }
    const l = this.wait.get(key);
    if (l) { l.push(f); return; }
    this.wait.set(key, [f]); this.todo.push({ id: this.id++, key, job, by }); this.go();
  }
  get(job: Job): AudioBuffer | undefined { return this.have.get(JSON.stringify(job)); }
  /** A note is struck once; afterwards nobody needs it. */
  drop(job: Job): void { this.have.delete(JSON.stringify(job)); }
  idle(): Promise<void> { return this.busy || this.todo.length ? new Promise((r) => this.quiet.push(r)) : Promise.resolve(); }
}
