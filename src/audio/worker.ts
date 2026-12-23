/** Makes one buffer at a time and hands the samples over without copying. */
import { make, type Job } from './make';

self.onmessage = (e: MessageEvent<{ id: number; job: Job }>) => {
  const c = make(e.data.job);
  (self as unknown as Worker).postMessage({ id: e.data.id, sr: c.sr, ch: c.ch }, c.ch.map((a) => a.buffer));
};
