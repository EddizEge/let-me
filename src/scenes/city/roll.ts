/** GLSL shared by everything that turns with the planet. The angle travels in uBatch.x (Batch.boil) and the voice in uBatch.y (Batch.crooked, a millionth): nothing here trembles or is crooked, so those numbers are free. */
import { BEATS } from '../../story';
import { DUSK, PLANET, TACT, TICKS } from './dawn';
import { RINGS } from './release';

/** The button of 2060 presses itself (seconds since 'planet' began). Each time light runs over the world, from where the threads went up to the other pole; none overtakes the one before. */
const PRESSED = BEATS[PLANET].alone ?? [], LAST = PRESSED[PRESSED.length - 1] ?? 0, N = PRESSED.length, LONG = PRESSED.map((_, i) => 2.2 - (1.5 * i) / Math.max(1, N - 1)), list = (l: number[]): string => `float[${N}](${l.map((x) => x.toFixed(2)).join(', ')})`;
/** How many times. */
export const WAVES = N;
export const ROLL = `
const float RR = 1600.0, PRESSED[${N}] = ${list(PRESSED)}, LONG[${N}] = ${list(LONG)};
/** Set by press(): the light that is passing here now, and how much of it has passed (1 = all). Set by roll(): the syllable that is just being said. */
float flash = 0.0, after = 0.0, voice = 0.0;
/** Set by roll(): which half of the cities this one belongs to (0, 1; below 0: to none). */
float turn1 = -1.0;
/** Where a thing was before the planet turned: a whole city has one place; 0 = the capital, or something that lies round the whole world. Set by press(): 1 while there is power here, 0 when it is gone; 1 = the ring of 2048 has passed and nobody is tied to anybody any more. */
vec3 town = vec3(0.0); float power = 1.0, cold = 0.0;
${TICKS}
${TACT}
${RINGS}
/** The room is there. (In its very first picture the story has not moved on yet, but the clock begins again.) */
bool past() { return uStory > ${PLANET}.0 || (uStory == ${PLANET}.0 && uSince <= 0.0); }
/** "Nobody is needed.": the lights go out, city by city and continent by continent, from the far side of the world up to your house; the capital from its edge inwards. Seconds of 'planet' at which this place goes dark. */
float ends(vec3 at) {
  vec3 c = dot(town, town) > 1.0 ? town : at; if (dot(town, town) < 1.0 && length(at.xz) < 720.0 && at.y > -400.0) return mix(${(DUSK[1] - 0.75).toFixed(2)}, ${DUSK[1].toFixed(2)}, 1.0 - clamp(length(at.xz - vec2(0.0, 193.0)) / 860.0, 0.0, 1.0));
  vec3 g = normalize(c + vec3(0.0, RR, 0.0)); float a = acos(clamp(g.y, -1.0, 1.0)) / 2.1, w = atan(g.x, g.z), land = floor((1.0 - a) * 5.5 + 0.9 * sin(w * 2.3 + 1.0) + 0.55 * sin(w * 5.1 + a * 7.0));
  return mix(${DUSK[0].toFixed(2)}, ${(DUSK[1] - 0.8).toFixed(2)}, clamp(land / 5.0, 0.0, 1.0)) + 0.10 * fract(sin(dot(town, vec3(0.013, 0.029, 0.021))) * 917.3);
}
/** at = a place in the world. */
void press(vec3 at) {
  if (uStory > ${PLANET - 2}.0 && uStory <= ${PLANET - 1}.0 && !(uStory == ${PLANET - 1}.0 && uSince < 1.0)) { cold = smoothstep(0.0, 0.45, ringed(at) - 0.12); return; } cold = uStory > ${PLANET - 2}.0 ? 1.0 : 0.0;
  if (past()) { after = 1.0; power = 0.0; return; } if (uStory <= ${PLANET - 1}.0) return;
  if (uSince > ${(DUSK[0] - 0.2).toFixed(2)}) { float t = uSince - ends(at); power = t < 0.0 ? 1.0 + 0.8 * smoothstep(-0.10, 0.0, t) : exp(-t * 16.0) * step(t, 0.5); }
  if (uSince > ${(LAST + 0.7 + 0.8).toFixed(2)}) { after = 1.0; return; }
  vec3 g = at + vec3(0.0, RR, 0.0); float th = acos(clamp(g.y / length(g), -1.0, 1.0)) / 3.14159, w = mix(0.014, 0.07, smoothstep(0.6, 4.6, uSince));
  for (int k = 0; k < ${N}; k++) { float t = uSince - PRESSED[k]; if (t <= 0.0) break; float d = pow(t / LONG[k], 1.25) - th; flash += smoothstep(-0.10 * w, 0.0, d) * exp(-max(d, 0.0) / w); after += smoothstep(0.0, w, d) / ${N}.0; }
  flash = min(flash, 1.6);
}
/** A white wall as the light passes. */
void shine(inout One i, float much) { if (flash > 0.02) { i.glow = max(i.glow, much * flash); i.tint *= mix(vec3(1.0), vec3(1.0, 0.86, 0.62), min(flash, 1.0)); } }
vec4 qq(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
void roll(inout One i) { town = i.pos; turn1 = step(0.5, fract(sin(dot(i.pos, vec3(0.0127, 0.0311, 0.0247))) * 4375.85)); float h = uBatch.x * 0.5; vec4 q = vec4(0.0, sin(h), 0.0, cos(h)); i.pos = vec3(0.0, -RR, 0.0) + spin(q, i.pos + vec3(0.0, RR, 0.0)); i.rot = qq(q, i.rot); voice = uBatch.y * 1e6; }
/** A place in the polar plan of a city: r metres from its middle, azimuth w, h metres above the ground; and which way is out, along the street, up. */
vec3 plan(float r, float w, float h, out vec3 er, out vec3 ew, out vec3 up) {
  float a = r / RR, s = sin(a), c = cos(a); vec2 d = vec2(cos(w), sin(w)); up = vec3(s * d.x, c, s * d.y); er = vec3(c * d.x, -s, c * d.y); ew = vec3(-d.y, 0.0, d.x);
  return vec3(RR * s * d.x, RR * (c - 1.0), RR * s * d.y) + up * h;
}
/** The light of 2076 on the globe: the renderer's own mask (handAt: only the side that faces the lamp turns back into paper), so that shape and material share one edge. As the lamp swings, it wanders over the globe. */
float lit(vec3 w) { return uLamp > 0.0 ? handAt(w) : 0.0; }
/** The city sinks into the paper where the light falls. at = where it stands. */
float gone(vec3 at) { return smoothstep(0.12, 0.45, lit(at)); }
/** How much of the world's clock shows in its lights: from the first time the button presses itself until the room is there. */
float order() { return uStory <= ${PLANET - 1}.0 || past() ? 0.0 : smoothstep(0.55, 0.75, uSince) * (1.0 - smoothstep(${DUSK[0].toFixed(2)}, ${(DUSK[0] + 0.4).toFixed(2)}, uSince)); }
/** Warm as long as people are tied to each other; the ring has passed, and it is cold. */
void chilled(inout One i) { bool eve = uStory > ${PLANET - 2}.0 && uStory <= ${PLANET - 1}.0; i.tint *= mix(eve ? vec3(1.0, 0.86, 0.66) : vec3(1.0), vec3(0.60, 0.86, 1.75), cold * (1.0 - after)); if (eve) i.glow *= mix(1.35, 0.42, cold); }
/**
 * The light of a window or a street. 2048: warm as long as people are tied to each other, and cold from the moment on in which the ring has passed. 2060: half of the cities take a rest while the others shine, and all of them
 * change over in the same instant; with every press the light of the big lamp makes them more golden. Then they go out (power). In the room the model is dead; only when a lamp burns there the side it does not reach is a night with all its windows once more.
 */
void dark(inout One i) {
  if (turn1 >= 0.0) { vec3 t = tact(int(turn1)); i.glow *= mix(1.0, mix(0.42, 1.25 + 1.5 * t.z, t.y), order()); }
  chilled(i);
  i.glow = max(i.glow * mix(power * mix(1.0, 1.5, uStory > ${PLANET - 1}.0 && uStory <= ${PLANET}.0 ? smoothstep(3.0, 9000.0, length(uEye)) : 0.0), 1.23, uLamp) * (1.0 + 0.3 * after + 4.5 * flash) * (1.0 + voice), 1e-4);
}
/** 0 before its year .. 1 grown; quick at first, then it settles. */
float grown(One i, float years) { float k = clamp((uYear - i.born) / years, 0.0, 1.0); return 1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k); }
`;
