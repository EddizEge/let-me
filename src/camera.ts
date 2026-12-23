/**
 * The one take: from pose to pose, always backwards, evenly in the logarithm of the distance to your table. Turning,
 * focus and lens follow. A pure function of story. The last pose is the first one, S times as large.
 */
import { HOME, type Beat, type Cam, type Frame, type Pose, type Stop } from './contracts';
import { add, clamp, cross, dot, lerp, mul, norm, smooth, sub, type Vec3 } from './math';

/** Slow start, slow end: a heavy camera on rails. */
export const glide = (k: number): number => { const x = clamp(k, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

interface Polar { r: number; el: number; az: number; pitch: number; yaw: number; dist: number; fov: number; focus: number; lens: number; drop: number; side: number }
/** An upright screen stands further back with a wider lens, so that what matters stays inside; a wide one leaves its left third to the text. */
function polar(p: Pose, tall: number): Polar {
  const v = sub(p.look, p.eye), k = 1 + ((p.tall ?? 1.3) - 1) * tall, eye = sub(p.look, mul(v, k)), dist = Math.hypot(...v) * k, from = sub(eye, HOME), flat = Math.hypot(from[0], from[2]), r = Math.hypot(flat, from[1]);
  return { r: Math.log(r), el: Math.atan2(from[1], flat), az: Math.atan2(from[0], from[2]), pitch: Math.atan2(-v[1], Math.hypot(v[0], v[2])), yaw: Math.atan2(-v[0], -v[2]), dist: Math.log(dist), fov: p.fov * (1 + 0.32 * tall), focus: Math.log(p.focus ?? 1), lens: p.lens ?? 0.6, drop: (p.drop ?? 0) * tall, side: (p.side ?? 0.2) * (1 - tall) };
}

export function camera(beats: Beat[], f: Pick<Frame, 'story' | 'since' | 'pointer'> & { beat?: number; done?: number; held?: number; stop?: number; calm?: boolean }, aspect: number): Cam {
  const tall = clamp((1.15 - aspect) / 0.65, 0, 1), i = clamp(Math.floor(f.story), 0, beats.length - 1), k = clamp(f.story - i, 0, 1), j = Math.min(i + 1, beats.length - 1), now = clamp(f.beat ?? Math.ceil(f.story), 0, beats.length - 1);
  // a beat with a way of its own begins at its first stop and goes on from stop to stop; whoever is on the way to it goes there first (calm: it cuts)
  const mixed = (p: Polar, q: Polar, x: number): Polar => { if (x <= 0) return p; if (x >= 1) return q; const o = { ...p }; for (const key of Object.keys(o) as (keyof Polar)[]) o[key] = lerp(p[key], q[key], x); return o; };
  const left = (s: Stop): number => { const c = s.after ? f.done ?? -1 : f.since; return f.calm ? (c >= (s.from + s.to) / 2 ? 1 : 0) : glide((c - s.from) / (s.to - s.from)); };
  const at = (n: number): Polar => { const p = beats[n].pose, end = polar(p, tall), way = p.way; if (!way || n < now) return end; const stop = (s: Stop): Polar => polar({ ...p, ...s }, tall); return n > now ? stop(way[0]) : way.reduce((q, s, x) => mixed(q, x + 1 < way.length ? stop(way[x + 1]) : end, left(s)), stop(way[0])); };
  const a = at(i), b = at(j);
  // a pull of focus belongs to the beat that is running: it is over when the camera leaves
  const on = beats[now].pose, pulled = on.rack ? smooth(on.rack.from, on.rack.to, on.rack.after ? f.done ?? -1 : f.since) : 0, q = pulled && on.rack ? (on === beats[i].pose ? a : on === beats[j].pose ? b : null) : null;
  if (q && on.rack) { q.focus = lerp(q.focus, Math.log(on.rack.focus), pulled); q.lens = lerp(q.lens, on.rack.lens, pulled); }
  if ((k > 0 || (f.beat ?? i) > i) && !q && beats[i].pose.rack) { a.focus = Math.log(beats[i].pose.rack!.focus); a.lens = beats[i].pose.rack!.lens; }
  const m = (n: keyof Polar): number => lerp(a[n], b[n], k), r = Math.exp(m('r')), el = m('el'), az = m('az'), dist = Math.exp(m('dist'));
  const pitch = m('pitch') + f.pointer[1] * 0.012, yaw = m('yaw') - f.pointer[0] * 0.018, lean = dist * 0.03;
  const fwd: Vec3 = [-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], side = norm(cross(fwd, [0, 1, 0])), up = cross(side, fwd);
  const eye = add(add(HOME, [Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r]), add(mul(side, f.pointer[0] * lean), mul(up, -f.pointer[1] * lean * 0.6)));
  // the eye goes to what stops: while the card is held, whatever has just gone dark is sharp
  let focus = m('focus'), lens = m('lens'); if (on.held && (f.stop ?? 0) > 0) { let F = focus, L = lens; for (const s of on.held) { const x = smooth(s.at, s.at + 0.5, f.held ?? 0); F = lerp(F, Math.log(s.focus), x); L = lerp(L, s.lens, x); } focus = lerp(focus, F, f.stop!); lens = lerp(lens, L, f.stop!); }
  return { eye, fwd, up, fov: m('fov'), shift: [m('side'), -0.12 - m('drop')], dist, near: dist * 0.02, far: dist * 80 + 60, focus: Math.exp(focus) * dist, lens };
}

/** Where a point of the world stands on the screen: x, y in 0..1 from the top left, z = metres in front of the lens (behind it: <= 0). */
export function project(c: Cam, p: Vec3, aspect: number): Vec3 {
  const v = sub(p, c.eye), z = dot(v, c.fwd), h = Math.tan((c.fov * Math.PI) / 360) * z, x = dot(v, cross(c.fwd, c.up)) / (h * aspect) + c.shift[0], y = dot(v, c.up) / h + c.shift[1];
  return [x * 0.5 + 0.5, 0.5 - y * 0.5, z];
}
