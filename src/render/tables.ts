/**
 * Long tables of numbers inside a movement (the poses of the paper people: const vec4 POSE[213] = vec4[](...)) move to a buffer on the card. As constants of the shader they
 * cost the compiler more than a second each time, twice per movement; as data they cost it nothing. The scenes write them as they like. Binding 0 is Shared (glsl.ts).
 */
import type { GL } from '../gl/gl';

export class Tables {
  private readonly known = new Map<string, number>();
  constructor(private readonly gl: GL) {}
  /** The movement without its tables, and which block reads from which binding. */
  take(act: string): { act: string; blocks: [string, number][] } {
    const blocks: [string, number][] = [], gl = this.gl;
    const text = act.replace(/const vec4 (\w+)\[(\d+)\] = vec4\[\]\(((?:vec4\([^()]*\),?\s*)+)\);/g, (whole, name: string, n: string, body: string) => {
      const data = body.replace(/vec4/g, '').match(/-?\d*\.?\d+(?:e-?\d+)?/g)?.map(Number) ?? []; let at = this.known.get(body);
      if (data.length !== +n * 4 || (at === undefined && this.known.size > 9)) return whole; // not plain numbers, or too many of them: as it was
      if (at === undefined) { this.known.set(body, (at = this.known.size + 1)); const b = gl.createBuffer()!; gl.bindBuffer(gl.UNIFORM_BUFFER, b); gl.bufferData(gl.UNIFORM_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, at, b); }
      blocks.push([`Table_${name}`, at]); return `layout(std140) uniform Table_${name} { vec4 ${name}[${n}]; };`;
    });
    return { act: text, blocks };
  }
}
