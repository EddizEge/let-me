import { crowded } from '../../gl/gl';

/** Work that can wait. The city is first seen half a minute into the piece: it is built in small portions between the pictures, and at once to the end if somebody jumps there. */
export type Work<T = void> = Generator<void, T>;
/** To the end, now. */
export function all<T>(work: Work<T>): T { for (;;) { const r = work.next(); if (r.done) return r.value; } }

export class Later {
  private readonly queue: Work[] = []; private asleep = true;
  /** There is a picture on the screen already: smaller portions, longer breaks, so that no picture comes late. */
  shown = false;
  add(work: Work): void { this.queue.push(work); if (this.asleep) { this.asleep = false; setTimeout(this.go, 0); } }
  private readonly go = (): void => {
    if (crowded()) { setTimeout(this.go, 30); return; } // writing to the card while its shader queue is full stands still for seconds in Firefox
    const until = performance.now() + (this.shown ? 4 : 10); while (this.queue.length && performance.now() < until) this.step();
    if (this.queue.length) { setTimeout(this.go, this.shown ? 22 : 1); return; }
    this.asleep = true;
  };
  /** (Shaders made here sleep until the renderer wakes them, a few at a time, in the order of the story.) */
  private step(): void { const { done } = this.queue[0].next(); if (done) this.queue.shift(); }
  finish(): void { while (this.queue.length) this.step(); }
}
