/**
 * How bright is the picture behind the words? Three thin lines of pixels are read back a few times a second - without
 * waiting for the graphics card, except in a film, which has to come out the same twice. Dark ground: cream. Bright ground: ink.
 */
import { clamp } from '../math';

const ROWS = 3, EVERY = 9;
export class Tone {
  /** Mean brightness 0..1 behind the words, and how restless it is there. */
  mean = -1; rough = 0; /** The brightest quarter of a line: a pale wall behind three words is enough to lose them. */ peak = 0;
  private buf: WebGLBuffer | null = null; private wait: WebGLSync | null = null; private n = 0; private size = 0; private i = 0;
  constructor(private readonly canvas: HTMLCanvasElement, private readonly film: boolean) {}
  /** The picture has jumped: what is still on its way from the card belongs to the old one. */
  forget(): void { this.mean = -1; this.i = 0; if (this.wait) { this.canvas.getContext('webgl2')?.deleteSync(this.wait); this.wait = null; } }
  /** The rectangle in px of the page; k = drawing pixels per page pixel. */
  look(x: number, y: number, w: number, h: number, W: number, H: number, pageW: number, pageH: number): void {
    const gl = this.canvas.getContext('webgl2'); if (!gl || gl.isContextLost()) return; this.buf ??= gl.createBuffer(); // (not before the first picture: the card is busy until then)
    if (this.wait) { const s = gl.clientWaitSync(this.wait, 0, 0); if (s === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(this.wait); this.wait = null; const px = new Uint8Array(this.n); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.weigh(px); }
    if (this.mean >= 0 && this.i++ % EVERY) return;
    const kx = W / pageW, ky = H / pageH, X = clamp(Math.floor(x * kx), 0, W - 2), w1 = clamp(Math.floor(w * kx), 1, W - X), line = w1 * 4;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.pixelStorei(gl.PACK_ALIGNMENT, 4); this.n = line * ROWS;
    const at = (r: number): number => clamp(H - 1 - Math.floor((y + (h * (r + 0.5)) / ROWS) * ky), 0, H - 1);
    if (this.film) { const px = new Uint8Array(this.n); for (let r = 0; r < ROWS; r++) gl.readPixels(X, at(r), w1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px, r * line); this.weigh(px); return; }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buf); if (this.size !== this.n) { this.size = this.n; gl.bufferData(gl.PIXEL_PACK_BUFFER, this.n, gl.STREAM_READ); }
    for (let r = 0; r < ROWS; r++) gl.readPixels(X, at(r), w1, 1, gl.RGBA, gl.UNSIGNED_BYTE, r * line);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.wait = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
  private weigh(px: Uint8Array): void {
    let s = 0, q = 0, n = 0; for (let i = 0; i + 3 < px.length; i += 12) { const v = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255; s += v; q += v * v; n++; }
    this.peak = 0; const part = Math.max(4, (px.length / ROWS / 4) & ~3); for (let a = 0; a + part <= px.length; a += part) { let v = 0, m = 0; for (let i = a; i < a + part; i += 12) { v += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11; m++; } this.peak = Math.max(this.peak, v / m / 255); }
    this.mean = s / n; this.rough = Math.sqrt(Math.max(0, q / n - this.mean ** 2));
  }
}
