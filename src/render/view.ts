/** The camera of one picture, or of one of the many a film picture is made of: shifted inside its pixel and inside its lens. */
import type { Frame } from '../contracts';
import { add, cross, dot, mad, mul, norm, type Mat4, type Vec3 } from '../math';
import type { Prog } from './glx';

export interface View {
  /** Place relative to cam.eye -> clip. */
  vp: Mat4;
  org: Vec3; ray0: Vec3; rayX: Vec3; rayY: Vec3; // pixel -> place: org + (ray0 + rayX * x + rayY * y) * depth
  right: Vec3; up: Vec3; fwd: Vec3; tan: [number, number]; jitter: [number, number];
  /** Where in the lens, for the vertex shader: see uLensAt in glsl.ts. */
  lens: [number, number, number, number];
}

/** jx, jy in clip units, lens in metres off the axis: what lies at cam.focus stays where it is. */
export function viewOf(f: Frame, jx = 0, jy = 0, lens: [number, number] = [0, 0], radius = 0): View {
  const c = f.cam, fwd = norm(c.fwd), right = norm(cross(fwd, c.up)), up = cross(right, fwd), ty = Math.tan((c.fov * Math.PI) / 360), tx = (ty * f.width) / f.height, [ox, oy] = lens, k = 1 / Math.max(c.focus, 1e-6);
  const sx = jx + c.shift[0], sy = jy + c.shift[1], rx = mad(mul(right, 1 / tx), fwd, (ox * k) / tx + sx), ry = mad(mul(up, 1 / ty), fwd, (oy * k) / ty + sy), n = c.near, a = (c.far + n) / (c.far - n), b = (-2 * c.far * n) / (c.far - n);
  const vp = new Float32Array([rx[0], ry[0], fwd[0] * a, fwd[0], rx[1], ry[1], fwd[1] * a, fwd[1], rx[2], ry[2], fwd[2] * a, fwd[2], -ox / tx, -oy / ty, b, 0]);
  const org = add(mul(right, ox), mul(up, oy)), ray0 = mad(mad(fwd, right, -sx * tx - ox * k), up, -sy * ty - oy * k);
  return { vp, org, ray0, rayX: mul(right, tx), rayY: mul(up, ty), right, up, fwd, tan: [tx, ty], jitter: [jx, jy], lens: [ox / tx, oy / ty, k, radius / ty] };
}
/** The same matrix for places relative to another eye. */
export function shifted(m: Mat4, d: Vec3): Mat4 { const o = new Float32Array(m); for (let r = 0; r < 4; r++) o[12 + r] = m[12 + r] + m[r] * d[0] + m[4 + r] * d[1] + m[8 + r] * d[2]; return o; }
export const place = (p: Prog, f: Frame, v: View): Prog => { p.f('uZ', f.cam.near, f.cam.far).v3('uOrg', v.org).v3('uRay0', v.ray0).v3('uRayX', v.rayX).v3('uRayY', v.rayY); return p; };
export const depthOf = (v: View, p: Vec3): number => dot(p, v.fwd);
export const halton = (i: number, b: number): number => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
