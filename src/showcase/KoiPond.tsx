"use client";
import { useEffect, useRef } from "react";

export type KoiPondProps = {
  fish?: number;
  mix?: string;
  fishSize?: number;
  pace?: number;
  shyness?: number;
  ripples?: number;
  sunlight?: number;
  shallow?: string;
  deep?: string;
  plants?: boolean;
  stones?: boolean;
  heading?: string;
  note?: string;
  textColor?: string;
};

/* engine:start */
/** Builds the pond inside `root`. No dependencies; returns update() and destroy(). */
function mountKoiPond(root: HTMLElement, initial: Required<KoiPondProps>) {
  type Vec = [number, number];
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let o = initial;

  /* ---------- page furniture ---------- */
  const el = (tag: string, css: string, parent: HTMLElement) => {
    const node = document.createElement(tag);
    node.style.cssText = css;
    parent.appendChild(node);
    return node;
  };
  const stage = el("div", "position:absolute;inset:0;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:pointer", root);
  const canvas = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block", stage) as HTMLCanvasElement;
  const copy = el("div", "position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;pointer-events:none;padding:6%;font-family:ui-sans-serif,system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif;text-shadow:0 1px 2px rgba(0,30,35,.55),0 4px 28px rgba(0,30,35,.6)", stage);
  const heading = el("h2", "margin:0;font-weight:700;letter-spacing:-.035em;line-height:1.05;text-wrap:balance", copy);
  const note = el("p", "margin:.9em 0 0;font-weight:500;line-height:1.45;max-width:34em;text-wrap:balance", copy);

  /* ---------- shaders ---------- */
  // Everything is measured in pond units: the view is 1600 x 1000 units on a wide screen.
  const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash2(vec2 p) { float n = hash(p); return vec2(n, hash(p + n + 7.1)); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .5; } return s; }
`;
  const HEAD = "#version 300 es\nprecision highp float;\n";
  const FULL = HEAD + `out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;
  // Smooth (cubic) reading of a coarse texture.
  const CUBIC = `
vec4 cubic(sampler2D t, vec2 uv) {
  vec2 size = vec2(textureSize(t, 0)), p = uv * size - .5, f = fract(p); p -= f;
  vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w3 = f * f * f / 6., w2 = 1. - w0 - w1 - w3;
  vec2 a = w0 + w1, b = w2 + w3, x = p - .5 + w1 / a, y = p + 1.5 + w3 / b;
  return (texture(t, vec2(x.x, x.y) / size) * a.x + texture(t, vec2(y.x, x.y) / size) * b.x) * a.y + (texture(t, vec2(x.x, y.y) / size) * a.x + texture(t, vec2(y.x, y.y) / size) * b.x) * b.y;
}
`;
  const STONE = NOISE + `
uniform vec4 rocks[20]; // x, y, radius, 1 when above the water
float lump(vec2 p, vec4 k) {
  vec2 q = (p - k.xy) / k.z;
  float seed = k.x * .013 + k.y * .017;
  q = mat2(cos(seed), sin(seed), -sin(seed), cos(seed)) * q * vec2(1., 1.18);
  float a = atan(q.y, q.x);
  float edge = 1. + .10 * sin(a * 2. + seed * 5.) + .07 * sin(a * 3. - seed * 3.) + .04 * sin(a * 5. + seed);
  return length(q) / edge;
}
float rise(vec2 p, vec4 k) {
  float d = lump(p, k);
  float dome = d < 1. ? pow(1. - pow(d, 2.6), .55) : 0.;
  return (dome * .62 + dome * (fbm(p * .018 + k.xy) - .5) * .5 + dome * (fbm(p * .07 + k.yx) - .5) * .14) * k.z;
}
vec4 stone(vec2 p, vec4 k, float aa) {
  float d = lump(p, k);
  if (d > 1.06) return vec4(0.);
  float e = 1.6;
  float h = rise(p, k);
  vec3 n = normalize(vec3(h - rise(p + vec2(e, 0.), k), h - rise(p + vec2(0., e), k), e * 1.1));
  float lit = clamp(dot(n, normalize(vec3(.42, -.62, .66))), 0., 1.);
  float speck = fbm(p * .16 + k.xy);
  vec3 c = mix(vec3(.36, .37, .35), vec3(.66, .63, .56), fbm(p * .022 + k.yx));
  c *= .82 + .36 * speck;
  float moss = smoothstep(.47, .58, fbm(p * .021 + k.xy * .5) + (1. - d) * .06);
  float tuft = fbm(p * .24);
  c = mix(c, mix(vec3(.20, .27, .08), vec3(.52, .60, .20), tuft * 1.15) * (.8 + .5 * noise(p * .55)), moss * .92);
  c *= .20 + 1.05 * lit;
  c *= mix(.45, 1., smoothstep(1., .72, d));
  float s = 1. - smoothstep(1. - aa / k.z * 1.5, 1. + aa / k.z * 1.5, d);
  return vec4(c, s);
}
`;
  const FLOOR = HEAD + STONE + `
in vec2 uv; out vec4 color; uniform vec2 view; uniform vec3 shallow; uniform vec3 deep; uniform float stones;
vec3 pebble(vec2 p, float cell, vec3 water, out float cover) {
  vec2 g = floor(p / cell), best = vec2(9.), id = vec2(0.);
  float near = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 k = g + vec2(i, j), r = hash2(k + 3.);
    vec2 q = p / cell - k - .2 - r * .6;
    float a = r.x * 6.28; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    float d = length(q * vec2(1., 1.25 + r.y * .5)) / (.24 + .2 * hash(k + 9.));
    if (d < near) { near = d; best = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; id = k; }
  }
  cover = 1. - smoothstep(.9, 1., near);
  float dome = sqrt(max(0., 1. - near * near));
  float lit = clamp(dot(normalize(vec3(best * 2.4, dome + .25)), normalize(vec3(.42, -.62, .66))), 0., 1.);
  return mix(water * (.62 + .5 * hash(id)), vec3(.55, .62, .52), .16 * hash(id + 5.)) * (.55 + .75 * lit);
}
void main() {
  vec2 p = (uv - .5) * vec2(1., -1.) * view;
  vec2 q = p / view;
  float glow = 1. - smoothstep(.05, .74, length(q * vec2(.95, 1.12) + vec2(-.03, .05)) + (fbm(p * .0035) - .5) * .28);
  vec3 c = mix(deep, shallow, glow);
  c *= .93 + .16 * fbm(p * .011 + 5.);
  float rim = smoothstep(.27, .5, max(abs(q.x), abs(q.y)) + (fbm(p * .006 + 9.) - .5) * .26);
  float few = smoothstep(.50, .70, fbm(p * .004 + 20.)) * .45;
  float wet, wet2;
  vec3 small = pebble(p, 46., c, wet), big = pebble(p + 31., 88., c, wet2);
  float gate = step(1. - max(rim * .9, few), hash(floor(p / 46.) + 1.7));
  c = mix(c, c * .62, max(rim * .5, 0.));
  c = mix(c, small, wet * max(rim, few * .8) * .9 * mix(.6, 1., gate));
  c = mix(c, big, wet2 * smoothstep(.45, 1., rim) * .95);
  if (stones > .5) for (int i = 0; i < 20; i++) {
    if (rocks[i].z < 1. || rocks[i].w > .5) continue;
    float shade = lump(p - vec2(-22., 34.), rocks[i]);
    c *= mix(.5, 1., smoothstep(.75, 1.25, shade));
    vec4 s = stone(p, rocks[i], 1.5);
    c = mix(c, mix(s.rgb * vec3(.55, .95, .9), c, .42), s.a);
  }
  color = vec4(c, 1.);
}`;
  const BANK = HEAD + STONE + `
in vec2 uv; out vec4 color; uniform vec2 view; uniform float px;
void main() {
  vec2 p = (uv - .5) * vec2(1., -1.) * view;
  vec3 c = vec3(0.); float a = 0.;
  for (int i = 0; i < 20; i++) {
    if (rocks[i].z < 1. || rocks[i].w < .5) continue;
    // contact shadow and a bright wet line where the stone meets the water
    float d = lump(p - vec2(-14., 22.), rocks[i]);
    float dark = .55 * (1. - smoothstep(.86, 1.16, d));
    c *= 1. - dark; a = dark + a * (1. - dark);
    float line = lump(p, rocks[i]);
    float wet = .5 * smoothstep(1.045, 1.012, line);
    c = c * (1. - wet) + vec3(.10, .16, .15) * wet; a = wet + a * (1. - wet);
    vec4 s = stone(p, rocks[i], px);
    c = c * (1. - s.a) + s.rgb * s.a; a = s.a + a * (1. - s.a);
  }
  color = vec4(c, a);
}`;
  // Ripples: a height field that spreads and fades, pushed by drops.
  const WAVE = HEAD + `
in vec2 uv; out vec4 color; uniform sampler2D last; uniform vec2 view; uniform vec4 drops[12]; uniform int count;
void main() {
  vec2 e = 1. / vec2(textureSize(last, 0));
  vec2 h = texture(last, uv).xy;
  float side = texture(last, uv + vec2(e.x, 0.)).x + texture(last, uv - vec2(e.x, 0.)).x + texture(last, uv + vec2(0., e.y)).x + texture(last, uv - vec2(0., e.y)).x;
  float diag = texture(last, uv + e).x + texture(last, uv - e).x + texture(last, uv + vec2(e.x, -e.y)).x + texture(last, uv + vec2(-e.x, e.y)).x;
  float lap = side * .6667 + diag * .1667 - h.x * 3.3333;
  float v = (h.x - h.y) * .986;
  float n = (h.x + v + .27 * lap) * .9985;
  vec2 p = (uv - .5) * vec2(1., -1.) * view;
  for (int i = 0; i < count; i++) { vec2 d = (p - drops[i].xy) / drops[i].z; n -= drops[i].w * exp(-dot(d, d)); }
  vec2 m = min(uv, 1. - uv) / e;
  n *= smoothstep(-1., 9., min(m.x, m.y)) * .06 + .94;
  color = vec4(clamp(n, -4., 4.), h.x, 0., 1.);
}`;
  // Sunlight gathered by the surface: soft cells that wander and merge.
  const LIGHT = HEAD + NOISE + `
in vec2 uv; out vec4 color; uniform vec2 view; uniform float time;
float web(vec2 p, float t) {
  vec2 g = floor(p); float a = 9., b = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 k = g + vec2(i, j), r = hash2(k);
    vec2 d = k + .5 + .42 * sin(t * (.6 + r.yx * .8) + r * 6.2832) - p;
    float l = dot(d, d);
    if (l < a) { b = a; a = l; } else if (l < b) b = l;
  }
  return sqrt(b) - sqrt(a);
}
void main() {
  vec2 p = (uv - .5) * vec2(1., -1.) * view;
  vec2 bend = vec2(noise(p * .006 + time * .07), noise(p * .006 + 40. - time * .06)) - .5;
  vec2 q = p + bend * 90.;
  float a = web(q / 150., time * .55), b = web(q / 96. + 17., time * .7 + 4.);
  float thick = .5 + .9 * noise(p * .009 + 11.);
  float l = .42 * exp(-a * 19. / thick) + .20 * exp(-b * 16. / thick);
  l += .55 * exp(-a * 13.) * exp(-b * 11.);
  l *= .25 + 1.15 * noise(p * .0045 + vec2(time * .05, 3.));
  color = vec4(l, 0., 0., 1.);
}`;
  // Fish: a ribbon laid along the spine. s runs nose to tail tip, t across.
  const SPINE = `
uniform vec4 spine[33]; uniform vec2 view; uniform float len; uniform vec2 shift; uniform float swell;
vec4 along(float s) {
  float f = clamp(s, 0., 1.) * 32.; int i = int(min(floor(f), 31.)); f -= float(i);
  vec4 a = spine[i], b = spine[i + 1];
  vec2 m = a.zw * len / 32., n = b.zw * len / 32.; // tangents make the curve smooth between samples
  float g = f * f, h = g * f;
  vec2 p = (2. * h - 3. * g + 1.) * a.xy + (h - 2. * g + f) * m + (3. * g - 2. * h) * b.xy + (h - g) * n;
  return vec4(p, normalize(mix(a.zw, b.zw, f)));
}
float girth(float s) {
  float head = pow(1. - pow(1. - min(s / .19, 1.), 2.3), .56);
  float body = mix(1., .15, smoothstep(.30, .82, s)) * (1. + .05 * sin(s * 9.));
  return .1 * head * body * swell;
}
vec4 place(vec2 p) { return vec4((p + shift) / view * vec2(2., -2.), 0., 1.); }
`;
  const FISH_VERT = HEAD + SPINE + `
in vec2 at; uniform float fan; out vec2 st; out vec3 side; out vec3 fore;
void main() {
  float s = at.x, t = at.y * 1.03;
  vec4 c = along(s); vec2 n = vec2(-c.w, c.z);
  float w = girth(s);
  w = max(w, mix(.0, .018 + .036 * fan, smoothstep(.79, .99, s)));
  st = vec2(s, t); side = vec3(n, 0.); fore = vec3(-c.zw, 0.);
  gl_Position = place(c.xy + n * t * w * len);
}`;
  const FISH_FRAG = HEAD + NOISE + `
in vec2 st; in vec3 side; in vec3 fore; out vec4 color;
uniform float seed; uniform int kind; uniform float depth; uniform vec3 water; uniform float dark; uniform float len;
float patchy(vec2 p, float at, float soft) { return smoothstep(at - soft, at + soft, fbm(p)); }
void main() {
  float s = st.x, t = st.y, across = abs(t);
  float aa = fwidth(t) * 1.1;
  float a = 1. - smoothstep(1. - aa, 1. + aa * .2, across);
  float tail = smoothstep(.80, .84, s);
  // forked tail with a soft edge
  float tip = .90 + .10 * pow(across, 1.25);
  a *= 1. - tail * smoothstep(tip - fwidth(s) * 1.5, tip, s);
  if (a < .004) discard;
  if (dark > .5) { color = vec4(0., 0., 0., a * mix(1., .55, tail)); return; }
  vec2 m = vec2(s * 5.2, t * .62) + seed * 7.3;
  vec3 white = vec3(.97, .95, .91), red = vec3(1., .20, .03), black = vec3(.07, .075, .10), gold = vec3(1., .66, .05), silver = vec3(.86, .89, .93), c;
  float r = patchy(m, .5, .012), k = patchy(m * vec2(1.35, 1.5) + 31., .56, .010);
  float cap = 1. - smoothstep(.055, .065, length(vec2((s - .115) * 1.05, t * .062)));
  float nose = smoothstep(.05, .035, s);
  if (kind == 0) c = mix(white, red, max(r, cap) * (1. - nose));
  else if (kind == 1) { c = mix(white, red, max(r, cap) * (1. - nose)); c = mix(c, black, k * smoothstep(.2, .3, s) * .96); }
  else if (kind == 2) { c = mix(black, red, patchy(m * .9 + 5., .47, .012)); c = mix(c, white, patchy(m * 1.3 + 50., .60, .012)); }
  else if (kind == 3) c = mix(gold, vec3(1., .84, .34), .5 * fbm(m * 2.));
  else if (kind == 4) c = mix(silver, vec3(1.), .5 * fbm(m * 2.));
  else { c = mix(vec3(.98, .45, .09), white, patchy(m + 12., .55, .012)); }
  c = mix(c, mix(c, white, .35), smoothstep(.55, .95, across) * (kind == 2 ? .15 : .7));
  // round body, lit from the upper right
  float z = sqrt(max(0., 1. - t * t * .96));
  vec3 N = normalize(vec3(side.xy * t * 1.05, z + .12));
  vec3 L = normalize(vec3(.42, -.62, .70));
  // scales
  vec2 q = vec2(s * 62., t * 7.5 * (.6 + .4 * z)); q.x += .5 * mod(floor(q.y), 2.);
  vec2 cell = fract(q) - vec2(.35, .5);
  float scale = smoothstep(.62, .40, length(cell * vec2(.95, 1.05)));
  float where = smoothstep(.20, .30, s) * (1. - smoothstep(.72, .82, s)) * smoothstep(1., .75, across);
  float fine = 1. - smoothstep(.35, .9, fwidth(q.x));
  c *= 1. - .17 * (1. - scale) * where * fine;
  N = normalize(N + (side * cell.y + fore * cell.x * -1.) * .35 * where * fine);
  float lit = clamp(dot(N, L), 0., 1.);
  c *= .52 + .74 * lit;
  c += vec3(1., .98, .92) * (.34 * pow(clamp(dot(N, normalize(L + vec3(0., 0., 1.))), 0., 1.), 26.) + (kind > 2 && kind < 5 ? .22 * pow(lit, 5.) : 0.));
  // back fin: a slim translucent blade resting to one side
  float ridge = smoothstep(.30, .36, s) * (1. - smoothstep(.56, .68, s));
  float blade = 1. - smoothstep(.0, .05 + aa, abs(t - .10 * sin(seed * 9.) - .02 * sin(s * 30.)) - .085 * ridge);
  c = mix(c, c * .74 + white * .07 + .04 * sin(s * 420.) * fine, blade * step(.01, ridge) * .7);
  // gill line, eyes, nostrils
  float gill = smoothstep(.012, .0, abs(s - .185 - .035 * (1. - across * across))) * smoothstep(.25, .6, across);
  c *= 1. - .30 * gill;
  vec2 eye = vec2((s - .088) * 1.0, (across - .74) * .075);
  float w = fwidth(s) * 1.2;
  c = mix(c, vec3(.03), 1. - smoothstep(.0085 - w, .0085 + w, length(eye)));
  c += (1. - smoothstep(.0025 - w * .5, .0025 + w, length(eye - vec2(-.003, .002)))) * .8;
  c = mix(c, c * .45, 1. - smoothstep(.0025, .0025 + w, length(vec2(s - .03, (across - .34) * .05))));
  // tail membrane with rays
  float rays = .5 + .5 * sin(t * 26.);
  vec3 web = mix(c, kind == 2 ? vec3(.16, .15, .17) : white, .55) * (.78 + .22 * rays);
  c = mix(c, web, tail);
  a *= mix(1., .80 - .22 * rays * smoothstep(.86, 1., s), tail);
  c = mix(c, water, .03 + .20 * depth);
  color = vec4(c * a, a);
}`;
  const FIN_VERT = HEAD + SPINE + `
in vec2 at; uniform vec4 fin; uniform float hand; out vec2 st; // fin: spine position, angle, length, width
void main() {
  float a = (at.x + 1.) * .5, b = at.y;
  vec4 c = along(fin.x); vec2 n = vec2(-c.w, c.z) * hand;
  vec2 from = c.xy + n * girth(fin.x) * len * .72;
  float turn = fin.y + .5 * a * a;
  vec2 d = -c.zw * cos(turn) + n * sin(turn), e = vec2(-d.y, d.x) * hand;
  float w = pow(max(0., sin(pow(a, .8) * 3.02)), .72);
  st = vec2(a, b);
  gl_Position = place(from + (d * a * fin.z + e * b * w * fin.w + e * a * a * fin.w * .5) * len);
}`;
  const FIN_FRAG = HEAD + `
in vec2 st; out vec4 color; uniform vec3 tint; uniform vec3 water; uniform float depth; uniform float dark;
void main() {
  float a = 1. - smoothstep(1. - fwidth(st.y) * 1.4, 1., abs(st.y));
  a *= 1. - smoothstep(1. - fwidth(st.x) * 1.5, 1., st.x);
  float ray = .5 + .5 * sin(st.y * 21.);
  if (dark > .5) { color = vec4(0., 0., 0., a * .6); return; }
  vec3 c = mix(tint, vec3(.98, .96, .93), .35 + .5 * smoothstep(.0, .5, st.x)) * (.80 + .20 * ray);
  a *= mix(.95, .62 + .16 * ray, smoothstep(.05, .8, st.x));
  c = mix(c, water, .05 + .22 * depth);
  color = vec4(c * a, a);
}`;
  // Things that float on top: 0 pad, 1 lotus, 2 maple leaf, 3 food.
  const FLOAT_VERT = HEAD + `
in vec2 at; uniform vec2 view; uniform vec4 put; uniform vec2 shift; out vec2 q; // put: x, y, radius, turn
void main() { q = at * 1.08; vec2 p = mat2(cos(put.w), sin(put.w), -sin(put.w), cos(put.w)) * q * put.z + put.xy + shift; gl_Position = vec4(p / view * vec2(2., -2.), 0., 1.); }`;
  const FLOAT_FRAG = HEAD + NOISE + `
in vec2 q; out vec4 color; uniform int kind; uniform float seed; uniform float dark; uniform vec4 put;
vec4 over(vec4 a, vec3 c, float k) { return vec4(mix(a.rgb, c, k), k + a.a * (1. - k)); }
void main() {
  float r = length(q), ang = atan(q.y, q.x), aa = fwidth(r) * 1.1;
  vec2 L = mat2(cos(put.w), -sin(put.w), sin(put.w), cos(put.w)) * vec2(.56, -.83);
  vec4 c = vec4(0.);
  if (kind == 0) {
    float rim = .95 + .018 * sin(ang * 5. + seed) + .012 * sin(ang * 11. - seed * 2.);
    float cut = smoothstep(-aa, aa, abs(ang) * r - .15 * r - .03 * (1. - r) + .02);
    float a = (1. - smoothstep(rim - aa, rim, r)) * (r < .06 ? 1. : cut);
    float vein = abs(fract((ang / 6.2832 + .5) * 17. + .5) - .5) * r;
    vec3 g = mix(vec3(.25, .42, .13), vec3(.56, .67, .25), fbm(q * 1.9 + seed) * .9 + .12 * sin(seed * 5.));
    g = mix(g, vec3(.70, .76, .38), (1. - smoothstep(.02, .055 + aa, vein)) * .42 * smoothstep(.04, .25, r) * smoothstep(.98, .6, r));
    g = mix(g, vec3(.74, .78, .42), 1. - smoothstep(.02, .10, r));
    g *= .86 + .24 * fbm(q * 9. + seed) + .22 * dot(q, L);
    g = mix(g, vec3(.50, .33, .14), smoothstep(.055, .0, rim - r) * .7);
    g *= .75 + .25 * smoothstep(.15, .21, abs(ang) + (r < .1 ? 1. : 0.));
    c = vec4(g, a);
  } else if (kind == 1) {
    for (int k = 0; k < 4; k++) {
      float n = k == 0 ? 9. : k == 1 ? 9. : k == 2 ? 7. : 6., R = k == 0 ? .98 : k == 1 ? .80 : k == 2 ? .60 : .42;
      float th = ang + float(k) * .37 + seed;
      for (int pass = 0; pass < 2; pass++) {
        float slot = 6.2832 / n * 2., f = mod(th + float(pass) * slot * .5, slot) - slot * .5;
        vec2 u = r * vec2(cos(f), sin(f)) / R;
        float w = .30 * pow(max(0., sin(3.1416 * pow(clamp(u.x, 0., 1.), 1.25))), .75);
        float d = abs(u.y) - w, e = fwidth(u.y) * 1.2;
        float on = (1. - smoothstep(-e, e * .3, d)) * step(0., u.x) * step(u.x, 1.) * smoothstep(3., 2., abs(f) * 2.);
        vec3 pet = mix(vec3(1., .90, .95), vec3(.90, .38, .62), smoothstep(.25, 1., u.x) * .85);
        pet *= .80 + .24 * smoothstep(-w, .02, -abs(u.y)) - .20 * smoothstep(.45, .1, u.x) + .10 * (1. - smoothstep(.0, .03, abs(u.y)));
        pet += .10 * dot(q, L);
        c = over(c, pet * (pass == 0 ? .88 : 1.), on);
      }
    }
    float mid = 1. - smoothstep(.17 - aa, .17, r);
    vec2 g = fract(q * 21.) - .5;
    c = over(c, mix(vec3(.82, .52, .08), vec3(1., .86, .30), smoothstep(.45, .15, length(g))) * (1.05 - r * 1.6), mid);
  } else if (kind == 2) {
    float a = 0., rib = 1.;
    for (int i = -3; i <= 3; i++) {
      float f = float(i), th = f * .66, l = abs(f) < .5 ? 1. : abs(f) < 1.5 ? .95 : abs(f) < 2.5 ? .74 : .46;
      vec2 d = vec2(cos(th), sin(th)), u = vec2(dot(q, d), dot(q, vec2(-d.y, d.x))) / l;
      float saw = 1. + .16 * (fract(u.x * 7.) - .5);
      float w = .31 * saw * pow(max(0., 1. - u.x), .9) * smoothstep(-.16, .40, u.x + .05);
      float e = fwidth(u.y) * 1.2;
      float on = (1. - smoothstep(w - e, w, abs(u.y))) * step(-.1, u.x) * step(u.x, 1.);
      a = max(a, on);
      rib = min(rib, on > .5 && u.x > 0. ? abs(u.y) : 1.);
    }
    float stalk = (1. - smoothstep(.016, .016 + aa, abs(q.y + .06 * q.x * q.x))) * step(q.x, 0.) * step(-.62, q.x);
    vec3 m = mix(vec3(.80, .13, .05), vec3(.98, .42, .10), fbm(q * 2.4 + seed));
    m = mix(m, vec3(1., .66, .34), (1. - smoothstep(.006, .018 + aa, rib)) * .55);
    m *= .90 + .22 * dot(q, L) + .10 * fbm(q * 14.);
    c = vec4(mix(vec3(.55, .16, .07), m, a), max(a, stalk));
  } else {
    float a = 1. - smoothstep(.8 - aa, .8, r);
    c = vec4(mix(vec3(.62, .36, .14), vec3(.95, .74, .40), .5 + .7 * dot(q, L)), a);
  }
  if (c.a < .004) discard;
  color = dark > .5 ? vec4(0., 0., 0., c.a) : vec4(c.rgb * c.a, c.a);
}`;
  // Bed and shadows, before the fish are drawn on top.
  const BED = HEAD + CUBIC + `
in vec2 uv; out vec4 color; uniform sampler2D bed; uniform sampler2D shade; uniform sampler2D light; uniform float sun;
void main() {
  float s = cubic(shade, uv).a;
  float l = cubic(light, uv).r * sun;
  vec3 c = texture(bed, uv).rgb;
  c *= mix(vec3(1.), vec3(.40, .50, .56), min(1., s * .95));
  l *= 1. - .85 * min(1., s);
  c = c * (.98 + .7 * l) + vec3(.46, .54, .47) * l * .46;
  color = vec4(c, 1.);
}`;
  // The surface: bends what is below, adds glints.
  const SURFACE = HEAD + CUBIC + `
in vec2 uv; out vec4 color; uniform sampler2D scene; uniform sampler2D wave; uniform sampler2D light; uniform vec2 view; uniform float time; uniform float power; uniform float sun;
void main() {
  vec2 p = (uv - .5) * vec2(1., -1.) * view;
  vec2 e = 1.4 / vec2(textureSize(wave, 0));
  float x0 = cubic(wave, uv - vec2(e.x, 0.)).x, x1 = cubic(wave, uv + vec2(e.x, 0.)).x, y0 = cubic(wave, uv - vec2(0., e.y)).x, y1 = cubic(wave, uv + vec2(0., e.y)).x;
  vec2 g = vec2(x1 - x0, y0 - y1) * power * 1.9;
  vec2 calm = vec2(sin(p.x * .013 + p.y * .006 + time * .8) + .6 * sin(p.y * .021 - time * 1.1 + 1.), sin(p.y * .012 - p.x * .007 + time * .7) + .6 * sin(p.x * .019 + time * .9 + 2.));
  vec2 push = g * 28.;
  push *= 1. / (1. + length(push) / 20.);
  vec2 at = uv - (push + calm * .9) / view * vec2(1., -1.);
  vec3 c = texture(scene, clamp(at, .001, .999)).rgb;
  // a little of the light net lies over the fish too
  c += vec3(.75, .95, .86) * cubic(light, at).r * sun * .14;
  float slope = dot(g, vec2(.56, -.83));
  c += vec3(.86, .97, .95) * clamp(slope * .7, 0., .5) - vec3(.10, .12, .12) * clamp(-slope * 1.5, 0., 1.);
  color = vec4(c, 1.);
}`;
  const PASTE = HEAD + `in vec2 uv; out vec4 color; uniform sampler2D scene; void main() { color = texture(scene, uv); }`;

  /* ---------- WebGL ---------- */
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true });
  type Program = { p: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };
  type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };
  type Gpu = { floor: Program; bank: Program; wave: Program; light: Program; fish: Program; fin: Program; floats: Program; bed: Program; surface: Program; paste: Program; ribbon: WebGLVertexArrayObject; ribbonCount: number; card: WebGLVertexArrayObject; cardCount: number; empty: WebGLVertexArrayObject; waves: boolean };
  type Targets = { floor: Target; bank: Target; scene: Target; shade: Target; light: Target; a: Target | null; b: Target | null };
  const program = (vs: string, fs: string): Program => {
    const p = gl!.createProgram()!;
    for (const [type, src] of [[gl!.VERTEX_SHADER, vs], [gl!.FRAGMENT_SHADER, fs]] as const) {
      const s = gl!.createShader(type)!;
      gl!.shaderSource(s, src);
      gl!.compileShader(s);
      gl!.attachShader(p, s);
      gl!.deleteShader(s);
    }
    gl!.bindAttribLocation(p, 0, "at");
    gl!.linkProgram(p);
    const seen: Record<string, WebGLUniformLocation | null> = {};
    return { p, at: (name) => (name in seen ? seen[name] : (seen[name] = gl!.getUniformLocation(p, name))) };
  };
  /** A grid of points from (x0, -1) to (1, 1). */
  const grid = (nx: number, ny: number, x0: number) => {
    const v: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) v.push(x0 + ((1 - x0) * i) / nx, (j / ny) * 2 - 1);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const k = i * (ny + 1) + j; idx.push(k, k + 1, k + ny + 1, k + 1, k + ny + 2, k + ny + 1); }
    const vao = gl!.createVertexArray()!;
    gl!.bindVertexArray(vao);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array(v), gl!.STATIC_DRAW);
    gl!.enableVertexAttribArray(0);
    gl!.vertexAttribPointer(0, 2, gl!.FLOAT, false, 0, 0);
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl!.STATIC_DRAW);
    gl!.bindVertexArray(null);
    return [vao, idx.length] as const;
  };
  const setup = (): Gpu | null => {
    if (!gl) return null;
    const waves = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
    const [ribbon, ribbonCount] = grid(96, 12, 0);
    const [card, cardCount] = grid(14, 6, -1);
    return {
      floor: program(FULL, FLOOR), bank: program(FULL, BANK), wave: program(FULL, WAVE), light: program(FULL, LIGHT), fish: program(FISH_VERT, FISH_FRAG), fin: program(FIN_VERT, FIN_FRAG),
      floats: program(FLOAT_VERT, FLOAT_FRAG), bed: program(FULL, BED), surface: program(FULL, SURFACE), paste: program(FULL, PASTE), ribbon, ribbonCount, card, cardCount, empty: gl.createVertexArray()!, waves,
    };
  };
  const target = (w: number, h: number, half = false): Target => {
    const tex = gl!.createTexture()!;
    gl!.bindTexture(gl!.TEXTURE_2D, tex);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, half ? gl!.RGBA16F : gl!.RGBA8, w, h, 0, gl!.RGBA, half ? gl!.HALF_FLOAT : gl!.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl!.TEXTURE_MIN_FILTER, gl!.LINEAR], [gl!.TEXTURE_MAG_FILTER, gl!.LINEAR], [gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE]] as const) gl!.texParameteri(gl!.TEXTURE_2D, k, v);
    const fbo = gl!.createFramebuffer()!;
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo);
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, tex, 0);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  };
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  let gpu = setup();
  let targets: Targets | null = null;

  /* ---------- the pond ---------- */
  let W = 0; // css size
  let H = 0;
  let u = 1; // css pixels per pond unit
  let vw = 1600; // visible pond units
  let vh = 1000;
  let time = 0;
  let last = -1;
  let raf = 0;
  let onScreen = true;
  let stepDebt = 0;
  let nextDrop = 1.2;
  const drops: number[][] = [];
  const drop = (x: number, y: number, r: number, amp: number) => { if (drops.length < 48) drops.push([x, y, r, amp]); };
  const pointer = { x: 0, y: 0, on: false, stir: 0 };
  let food: { x: number; y: number; r: number; turn: number; age: number }[] = [];

  type Fish = { x: number; y: number; dir: number; v: number; bend: number; fear: number; beat: number; effort: number; len: number; depth: number; kind: number; seed: number; mood: number; trail: number[]; fresh: number; spine: Float32Array; fan: number };
  let school: Fish[] = [];
  const NODE = 4; // spacing of the remembered path
  const KINDS: Record<string, number[]> = { mixed: [0, 1, 3, 2, 4, 0, 5, 1, 3, 2], gold: [3, 5, 3, 3, 4], "red and white": [0, 0, 1, 0], dark: [2, 2, 1, 2, 4] };
  // steady pseudo-random numbers, so a pond looks the same each time it opens
  const rand = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const spawn = (i: number): Fish => {
    const a = (i * 2.4) % (Math.PI * 2);
    const x = Math.cos(a) * vw * (0.14 + 0.2 * rand(i + 1));
    const y = Math.sin(a) * vh * (0.14 + 0.2 * rand(i + 9));
    const dir = a + Math.PI / 2 + (rand(i + 4) - 0.5) * 1.2;
    const len = 250 * (0.86 + 0.3 * rand(i + 2));
    const trail: number[] = [];
    // start on a gentle curve instead of a ruler-straight line
    let tx = x, ty = y, td = dir;
    const curl = (rand(i + 5) - 0.5) * 0.004;
    for (let k = 0; k < 160; k++) { trail.push(tx, ty); tx -= Math.cos(td) * NODE; ty -= Math.sin(td) * NODE; td += curl * NODE; }
    return { x, y, dir, v: 24, bend: 0, fear: 0, beat: rand(i + 6) * 6, effort: 0.3, len, depth: rand(i + 3), kind: 0, seed: rand(i + 20) * 10 + i, mood: rand(i + 7) * 100, trail, fresh: 0, spine: new Float32Array(33 * 4), fan: 1 };
  };
  const stock = () => {
    // Small views hold fewer fish, so they never crowd.
    const n = Math.max(1, Math.round(o.fish * Math.min(1, Math.max(0.45, (vw * vh) / 1.5e6))));
    while (school.length < n) school.push(spawn(school.length));
    school = school.slice(0, n);
    const kinds = KINDS[o.mix] ?? KINDS.mixed;
    school.forEach((f, i) => { f.kind = kinds[i % kinds.length]; });
  };
  const sizeOf = (f: Fish) => (f.len * o.fishSize) / 100;

  // Floating pieces, tied to the nearest corner so they frame any shape of box. x, y inward from the corner.
  type Floater = { kind: number; sx: number; sy: number; x: number; y: number; r: number; turn: number; dx: number; dy: number };
  const piece = (kind: number, sx: number, sy: number, x: number, y: number, r: number, turn: number): Floater => ({ kind, sx, sy, x, y, r, turn, dx: 0, dy: 0 });
  const FLOATERS: Floater[] = [
    piece(0, -1, -1, 458, 86, 56, 0.6), piece(0, -1, -1, 610, 104, 50, 2.7), piece(0, -1, -1, 318, 172, 44, -0.4), piece(0, -1, -1, 500, 214, 54, 4.2), piece(1, -1, -1, 556, 172, 42, 0),
    piece(2, -1, -1, 250, 262, 40, 2.1),
    piece(0, -1, 1, 440, 214, 50, 5.4), piece(0, -1, 1, 384, 158, 50, 2.4), piece(0, -1, 1, 484, 150, 46, 0.2), piece(0, -1, 1, 540, 70, 48, 1.4), piece(1, -1, 1, 446, 146, 45, 1),
    piece(2, 1, 1, 158, 112, 44, -0.8), piece(2, 1, -1, 262, 78, 40, 1), piece(0, 1, 1, 26, 226, 42, 3), piece(0, 1, 1, 96, 292, 36, 0.9),
  ];
  const spot = (f: Floater): Vec => {
    // Tall, narrow views pull the pieces in toward their corner.
    const k = Math.min(1, vw / 1250);
    return [f.sx * (vw / 2 - f.x * k) + f.dx, f.sy * (vh / 2 - f.y * k) + f.dy];
  };
  const rocks = () => {
    const k = Math.min(1, vw / 1250);
    const list: [number, number, number, number, number, number][] = [
      [-1, -1, 60, 40, 118, 1], [-1, -1, 20, 214, 78, 1], [-1, -1, 196, 24, 74, 0], [-1, -1, 160, 140, 66, 0], [-1, -1, 316, 26, 60, 0], [-1, -1, 116, 268, 58, 0],
      [-1, 1, 26, 226, 92, 1], [-1, 1, 150, 40, 116, 1], [-1, 1, 14, 70, 84, 1], [-1, 1, 330, 6, 62, 1], [-1, 1, 122, 190, 52, 0],
      [1, -1, 26, 14, 92, 1], [1, -1, 150, 16, 74, 0], [1, -1, 40, 146, 62, 0], [1, -1, 60, 236, 36, 0],
      [1, 1, 30, 12, 104, 1], [1, 1, 176, 26, 58, 0], [1, 1, 20, 150, 46, 0], [1, 1, 262, 40, 34, 0], [1, 1, 118, 92, 34, 0],
    ];
    return new Float32Array(list.flatMap(([sx, sy, x, y, r, up]) => [sx * (vw / 2 - x * k), sy * (vh / 2 - y * k), r * (0.6 + 0.4 * k), up]));
  };

  /* ---------- swimming ---------- */
  const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const ease = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const swim = (f: Fish, i: number, dt: number) => {
    const L = sizeOf(f);
    const hx = Math.cos(f.dir), hy = Math.sin(f.dir);
    // Wander: a slow, smooth change of mind.
    const w = f.mood + time * 0.16 * Math.max(0.4, o.pace);
    const turn = Math.sin(w) + 0.6 * Math.sin(w * 1.9 + f.seed) + 0.35 * Math.sin(w * 3.3 + 2 * f.seed);
    let gx = Math.cos(f.dir + turn * 0.5), gy = Math.sin(f.dir + turn * 0.5);
    // Banks: look ahead and curve away in good time.
    const ax = f.x + hx * L * 0.9, ay = f.y + hy * L * 0.9;
    const bx = vw * 0.5 - Math.min(110, vw * 0.1), by = vh * 0.5 - Math.min(100, vh * 0.12);
    const ox = Math.max(0, Math.abs(ax) / bx - 0.72) * 3.4, oy = Math.max(0, Math.abs(ay) / by - 0.68) * 3.2;
    gx -= Math.sign(ax) * ox;
    gy -= Math.sign(ay) * oy;
    // Elbow room.
    for (const n of school) {
      if (n === f) continue;
      const dx = f.x + hx * L * 0.15 - (n.trail[60] ?? n.x), dy = f.y + hy * L * 0.15 - (n.trail[61] ?? n.y);
      const d = Math.hypot(dx, dy), room = L * 0.72;
      if (d < room && d > 1) { const k = (1 - d / room) * 1.3; gx += (dx / d) * k; gy += (dy / d) * k; }
    }
    // Pointer: a stirring hand startles, a resting one is only avoided.
    let pull = 0;
    if (pointer.on && o.shyness > 0) {
      const mx = f.x + hx * -L * 0.2, my = f.y + hy * -L * 0.2;
      const dx = mx - pointer.x, dy = my - pointer.y, d = Math.hypot(dx, dy) || 1;
      const reach = 235 * Math.sqrt(o.shyness);
      if (d < reach) {
        const k = 1 - d / reach;
        f.fear = Math.min(1, f.fear + dt * (1.2 + 9 * pointer.stir) * k * 2.2);
        gx += (dx / d) * k * 5;
        gy += (dy / d) * k * 5;
      }
    }
    // Food: calm fish drift over and take it.
    if (food.length && f.fear < 0.35) {
      let best = food[0], far = Infinity;
      for (const m of food) { const d = Math.hypot(m.x - f.x, m.y - f.y); if (d < far) { far = d; best = m; } }
      if (far < 620 && best.age > 0.35) {
        const k = 2.6;
        gx += ((best.x - f.x) / far) * k;
        gy += ((best.y - f.y) / far) * k;
        pull = 1;
        if (far < 20) { food = food.filter((m) => m !== best); drop(best.x, best.y, 15, 0.4); }
      }
    }
    f.fear = Math.max(0, f.fear - dt * 0.5 * (0.35 + f.fear));
    const rush = f.fear * f.fear * (3 - 2 * f.fear);
    // Speed: a drift of about 24 units a second, 200 and more when startled.
    const cruise = (21 + 7 * Math.sin(w * 0.7 + i)) * o.pace + pull * 62;
    const goal = cruise + rush * 190 * Math.max(0.6, o.pace);
    f.v = ease(f.v, goal, goal > f.v ? 6 : 1.5, dt);
    // Turning: the body can only bend so far, and it changes its bend smoothly.
    const off = near(Math.atan2(gy, gx) - f.dir);
    const tight = 1 / (L * (0.62 - 0.17 * rush));
    const want = Math.max(-tight, Math.min(tight, (off * 1.9) / L));
    f.bend = ease(f.bend, want, 1.5 + 5.5 * rush + pull, dt);
    f.dir += f.bend * f.v * dt;
    f.x += Math.cos(f.dir) * f.v * dt;
    f.y += Math.sin(f.dir) * f.v * dt;
    // Tail beat keeps step with speed.
    const pace = f.v / L;
    f.effort = ease(f.effort, 0.42 + Math.min(1, pace * 1.15) * 0.75, 4, dt);
    f.beat += dt * (2.1 + pace * 13.5);
    f.fan = 0.55 + 0.45 * Math.cos(f.beat * 0.5 + 1);
    // Remember the way: the body follows exactly where the head has been.
    f.fresh += f.v * dt;
    while (f.fresh >= NODE) {
      f.fresh -= NODE;
      f.trail.unshift(f.x - Math.cos(f.dir) * f.fresh, f.y - Math.sin(f.dir) * f.fresh);
    }
    const keep = (Math.ceil((L * 1.12) / NODE) + 4) * 2;
    if (f.trail.length > keep) f.trail.length = keep;
    // A fleeing tail breaks the surface.
    if (rush > 0.45 && Math.random() < dt * 9) { const s = f.spine; drop(s[27 * 4], s[27 * 4 + 1], 14, 0.10 * rush); }
  };
  const shape = (f: Fish) => {
    const L = sizeOf(f);
    const n = 33;
    const px: number[] = [], py: number[] = [];
    const count = f.trail.length / 2;
    for (let i = 0; i < n; i++) {
      const d = (i / (n - 1)) * L;
      // the first stretch runs from the nose to the newest remembered point
      if (d <= f.fresh) { px.push(f.x - Math.cos(f.dir) * d); py.push(f.y - Math.sin(f.dir) * d); continue; }
      const q = (d - f.fresh) / NODE;
      const k = Math.min(count - 2, Math.floor(q));
      const g = q - k;
      px.push(f.trail[k * 2] + (f.trail[k * 2 + 2] - f.trail[k * 2]) * g);
      py.push(f.trail[k * 2 + 1] + (f.trail[k * 2 + 3] - f.trail[k * 2 + 1]) * g);
    }
    // Smooth the remembered path a touch, then lay the swimming wave on it.
    for (let r = 0; r < 2; r++) for (let i = 1; i < n - 1; i++) { px[i] = (px[i - 1] + 2 * px[i] + px[i + 1]) / 4; py[i] = (py[i - 1] + 2 * py[i] + py[i + 1]) / 4; }
    const wx: number[] = [], wy: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const tx = px[a] - px[b], ty = py[a] - py[b], l = Math.hypot(tx, ty) || 1;
      const s = i / (n - 1);
      const amp = L * (0.012 + 0.082 * s * s) * f.effort;
      const y = amp * Math.sin(f.beat - s * 5.1);
      wx.push(px[i] - (ty / l) * y);
      wy.push(py[i] + (tx / l) * y);
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const tx = wx[b] - wx[a], ty = wy[b] - wy[a], l = Math.hypot(tx, ty) || 1;
      f.spine.set([wx[i], wy[i], tx / l, ty / l], i * 4);
    }
  };

  /* ---------- drawing ---------- */
  const into = (t: Target | null) => {
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, t ? t.fbo : null);
    gl!.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height);
  };
  const feed = (p: Program, name: string, t: Target, unit: number) => { gl!.activeTexture(gl!.TEXTURE0 + unit); gl!.bindTexture(gl!.TEXTURE_2D, t.tex); gl!.uniform1i(p.at(name), unit); };
  const cover = (p: Program) => { gl!.useProgram(p.p); gl!.bindVertexArray(gpu!.empty); gl!.uniform2f(p.at("view"), vw, vh); };
  const fill = () => gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  const TINTS = [[0.97, 0.9, 0.86], [0.97, 0.93, 0.9], [0.3, 0.26, 0.26], [0.96, 0.72, 0.2], [0.9, 0.92, 0.95], [0.98, 0.62, 0.3]];
  const drawFish = (f: Fish, dark: boolean, water: number[]) => {
    const L = sizeOf(f);
    const lift = 0.7 + (1 - f.depth) * 0.9; // higher fish throw their shadow further
    for (const p of [gpu!.fin, gpu!.fish]) {
      gl!.useProgram(p.p);
      gl!.uniform4fv(p.at("spine"), f.spine);
      gl!.uniform2f(p.at("view"), vw, vh);
      gl!.uniform1f(p.at("len"), L);
      gl!.uniform1f(p.at("swell"), 1);
      gl!.uniform2f(p.at("shift"), dark ? -38 * lift : 0, dark ? 58 * lift : 0);
      gl!.uniform1f(p.at("dark"), dark ? 1 : 0);
      gl!.uniform1f(p.at("depth"), f.depth);
      gl!.uniform3fv(p.at("water"), water);
      if (p === gpu!.fin) {
        gl!.bindVertexArray(gpu!.card);
        gl!.uniform3fv(p.at("tint"), TINTS[f.kind]);
        const fold = Math.min(1, f.v / 190);
        for (const hand of [-1, 1]) {
          gl!.uniform1f(p.at("hand"), hand);
          const row = Math.sin(f.beat * 0.62 + (hand > 0 ? 0 : 1.1)) * 0.2 * (1 - fold * 0.7) + f.bend * L * 0.22 * hand;
          gl!.uniform4f(p.at("fin"), 0.235, 0.98 - fold * 0.5 + row, 0.135, 0.046);
          gl!.drawElements(gl!.TRIANGLES, gpu!.cardCount, gl!.UNSIGNED_SHORT, 0);
          gl!.uniform4f(p.at("fin"), 0.54, 0.62 - fold * 0.28 + row * 0.6, 0.082, 0.028);
          gl!.drawElements(gl!.TRIANGLES, gpu!.cardCount, gl!.UNSIGNED_SHORT, 0);
        }
      } else {
        gl!.bindVertexArray(gpu!.ribbon);
        gl!.uniform1f(p.at("seed"), f.seed);
        gl!.uniform1i(p.at("kind"), f.kind);
        gl!.uniform1f(p.at("fan"), f.fan);
        gl!.drawElements(gl!.TRIANGLES, gpu!.ribbonCount, gl!.UNSIGNED_SHORT, 0);
      }
    }
  };
  const drawFloaters = (dark: boolean) => {
    const p = gpu!.floats;
    gl!.useProgram(p.p);
    gl!.bindVertexArray(gpu!.card);
    gl!.uniform2f(p.at("view"), vw, vh);
    gl!.uniform1f(p.at("dark"), dark ? 1 : 0);
    const put = (kind: number, x: number, y: number, r: number, turn: number, seed: number, far: number) => {
      gl!.uniform1i(p.at("kind"), kind);
      gl!.uniform4f(p.at("put"), x, y, r, turn);
      gl!.uniform1f(p.at("seed"), seed);
      gl!.uniform2f(p.at("shift"), dark ? -46 * far : 0, dark ? 74 * far : 0);
      gl!.drawElements(gl!.TRIANGLES, gpu!.cardCount, gl!.UNSIGNED_SHORT, 0);
    };
    if (o.plants) {
      const k = 0.72 + 0.28 * Math.min(1, vw / 1250);
      FLOATERS.forEach((f, i) => { const [x, y] = spot(f); put(f.kind, x, y, f.r * k, f.turn + 0.06 * Math.sin(time * 0.35 + i * 1.7), i * 1.37, 1); });
    }
    for (const m of food) put(3, m.x, m.y, m.r * Math.min(1, m.age * 5 + 0.2), m.turn, 0, 0.5);
  };

  const paintStill = () => {
    if (!gl || !gpu || !targets) return;
    gl.disable(gl.BLEND);
    const list = rocks();
    for (const [p, t] of [[gpu.floor, targets.floor], [gpu.bank, targets.bank]] as const) {
      into(t);
      cover(p);
      gl.uniform4fv(p.at("rocks"), list);
      gl.uniform3fv(p.at("shallow"), rgb(o.shallow));
      gl.uniform3fv(p.at("deep"), rgb(o.deep));
      gl.uniform1f(p.at("stones"), o.stones ? 1 : 0);
      gl.uniform1f(p.at("px"), vw / t.w);
      fill();
    }
  };
  const draw = (steps: number) => {
    if (!gl || !gpu || !targets) return;
    const T = targets;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    if (T.a && T.b) for (let i = 0; i < steps; i++) {
      const batch = drops.splice(0, 12);
      into(T.b);
      cover(gpu.wave);
      feed(gpu.wave, "last", T.a, 0);
      gl.uniform1i(gpu.wave.at("count"), batch.length);
      if (batch.length) gl.uniform4fv(gpu.wave.at("drops"), new Float32Array(batch.flat()));
      fill();
      [T.a, T.b] = [T.b, T.a];
    }
    into(T.light);
    cover(gpu.light);
    gl.uniform1f(gpu.light.at("time"), time);
    fill();

    const sorted = [...school].sort((a, b) => b.depth - a.depth);
    const water = rgb(o.shallow).map((v, i) => (v + rgb(o.deep)[i]) / 2);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    into(T.shade);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const f of sorted) drawFish(f, true, water);
    drawFloaters(true);

    into(T.scene);
    gl.disable(gl.BLEND);
    cover(gpu.bed);
    feed(gpu.bed, "bed", T.floor, 0);
    feed(gpu.bed, "shade", T.shade, 1);
    feed(gpu.bed, "light", T.light, 2);
    gl.uniform1f(gpu.bed.at("sun"), o.sunlight);
    fill();
    gl.enable(gl.BLEND);
    for (const f of sorted) drawFish(f, false, water);

    into(null);
    gl.disable(gl.BLEND);
    cover(gpu.surface);
    feed(gpu.surface, "scene", T.scene, 0);
    feed(gpu.surface, "wave", T.a ?? T.light, 1);
    feed(gpu.surface, "light", T.light, 2);
    gl.uniform1f(gpu.surface.at("time"), still.matches ? 0 : time);
    gl.uniform1f(gpu.surface.at("power"), T.a ? o.ripples : 0);
    gl.uniform1f(gpu.surface.at("sun"), o.sunlight);
    fill();
    gl.enable(gl.BLEND);
    drawFloaters(false);
    if (o.stones) { cover(gpu.paste); feed(gpu.paste, "scene", T.bank, 0); fill(); }
    gl.bindVertexArray(null);
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (last < 0) last = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!onScreen || !W || !targets) return;
    if (still.matches) {
      // Reduced motion: a still picture, redrawn only when something changes.
      if (dirty) { dirty = false; school.forEach(shape); draw(0); }
      return;
    }
    time += dt;
    pointer.stir = ease(pointer.stir, 0, 5, dt);
    // Several small steps keep the turns smooth on slow frames.
    const n = Math.ceil(dt / 0.009) || 1;
    for (let k = 0; k < n; k++) school.forEach((f, i) => swim(f, i, dt / n));
    school.forEach(shape);
    food = food.filter((m) => m.age < 25);
    for (const m of food) { m.age += dt; m.x += Math.sin(time * 0.5 + m.turn) * 2 * dt; }
    for (const f of FLOATERS) {
      // Pads are nudged by the pointer and drift home.
      let hx = 0, hy = 0;
      if (pointer.on) { const [x, y] = spot(f); const dx = x - pointer.x, dy = y - pointer.y, d = Math.hypot(dx, dy) || 1; const r = f.r + 70; if (d < r) { const k = (1 - d / r) * 42; hx = (dx / d) * k; hy = (dy / d) * k; } }
      f.dx = ease(f.dx, hx, 1.8, dt);
      f.dy = ease(f.dy, hy, 1.8, dt);
    }
    // Now and then something small touches the water.
    nextDrop -= dt;
    if (nextDrop < 0) { nextDrop = 2.4 + Math.random() * 3; drop((Math.random() - 0.5) * vw * 0.7, (Math.random() - 0.5) * vh * 0.7, 13, 0.3); }
    stepDebt = Math.min(4, stepDebt + dt * 60);
    const steps = Math.floor(stepDebt);
    stepDebt -= steps;
    draw(steps);
  };
  let dirty = true;

  const layout = () => {
    W = root.clientWidth;
    H = root.clientHeight;
    copy.style.color = o.textColor;
    // Shade the water behind the words, so a pale koi swimming past never hides them.
    copy.style.background = o.heading || o.note ? "radial-gradient(62% 46% at 50% 50%, rgba(5,38,46,.62), rgba(5,38,46,.42) 45%, rgba(5,38,46,0))" : "none";
    heading.textContent = o.heading;
    note.textContent = o.note;
    heading.style.display = o.heading ? "" : "none";
    note.style.display = o.note ? "" : "none";
    heading.style.fontSize = `${Math.max(26, Math.min(W * 0.052, H * 0.11))}px`;
    note.style.fontSize = `${Math.max(14, Math.min(20, W * 0.0145))}px`;
    if (!W || !H || !gl || !gpu) return;
    const old = [vw, vh];
    // Fill the box; small boxes zoom out less so the fish stay easy to see.
    u = Math.max(W / 1600, H / 1000, 0.3);
    vw = W / u;
    vh = H / u;
    // Sharp on dense screens, within a sensible pixel budget.
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / (W * H)));
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    stock();
    if (!targets || canvas.width !== cw || canvas.height !== ch || old[0] !== vw || old[1] !== vh) {
      canvas.width = cw;
      canvas.height = ch;
      if (targets) for (const t of Object.values(targets)) if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
      const cells: Vec = [Math.round(vw / 5), Math.round(vh / 5)];
      targets = {
        floor: target(cw, ch), bank: target(cw, ch), scene: target(cw, ch), shade: target(Math.round(vw / 7), Math.round(vh / 7)), light: target(Math.round(vw / 2.6), Math.round(vh / 2.6)),
        a: gpu.waves ? target(cells[0], cells[1], true) : null, b: gpu.waves ? target(cells[0], cells[1], true) : null,
      };
    }
    paintStill();
    dirty = true;
    school.forEach(shape);
    draw(0);
  };

  /* ---------- pointer and keys ---------- */
  const spotOf = (e: PointerEvent | MouseEvent): Vec => {
    // Previews are scaled with CSS, so convert from screen to pond units.
    const r = stage.getBoundingClientRect();
    return [((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * vw, ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * vh];
  };
  const onMove = (e: PointerEvent) => {
    const [x, y] = spotOf(e);
    const far = pointer.on ? Math.hypot(x - pointer.x, y - pointer.y) : 0;
    const n = Math.min(6, Math.ceil(far / 12));
    for (let i = 1; i <= n; i++) drop(pointer.x + ((x - pointer.x) * i) / n, pointer.y + ((y - pointer.y) * i) / n, 12, Math.min(0.24, 0.05 + far * 0.004));
    pointer.stir = Math.min(1, pointer.stir + far / 90);
    Object.assign(pointer, { x, y, on: true });
  };
  const onLeave = () => { pointer.on = false; };
  const scatter = (x: number, y: number) => {
    drop(x, y, 17, 0.9);
    for (let i = 0; i < 3; i++) food.push({ x: x + (Math.random() - 0.5) * 46, y: y + (Math.random() - 0.5) * 46, r: 5.5 + Math.random() * 2.5, turn: Math.random() * 6, age: -i * 0.08 });
    if (food.length > 18) food.splice(0, food.length - 18);
    dirty = true;
  };
  const onClick = (e: MouseEvent) => {
    const [x, y] = spotOf(e);
    // The hand withdraws after feeding, so the fish dare to come.
    pointer.on = false;
    scatter(x, y);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    scatter((Math.random() - 0.5) * vw * 0.4, (Math.random() - 0.5) * vh * 0.4);
  };
  const onLost = (e: Event) => { e.preventDefault(); gpu = null; targets = null; };
  const onRestored = () => { gpu = setup(); layout(); };

  if (getComputedStyle(root).position === "static") root.style.position = "relative";
  stage.tabIndex = 0;
  stage.setAttribute("role", "group");
  stage.setAttribute("aria-label", "Koi swimming in a sunlit pond. Click, or press Enter, to feed them.");
  const ro = new ResizeObserver(layout);
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; });
  layout();
  ro.observe(root);
  io.observe(root);
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerleave", onLeave);
  stage.addEventListener("pointercancel", onLeave);
  stage.addEventListener("click", onClick);
  stage.addEventListener("keydown", onKey);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  raf = requestAnimationFrame(frame);

  return {
    update(next: Required<KoiPondProps>) {
      o = next;
      layout();
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      stage.remove();
    },
  };
}
/* engine:end */

export default function KoiPond({
  fish = 9,
  mix = "mixed",
  fishSize = 100,
  pace = 1,
  shyness = 1,
  ripples = 1,
  sunlight = 1,
  shallow = "#6fb5a2",
  deep = "#1d5561",
  plants = true,
  stones = true,
  heading = "",
  note = "",
  textColor = "#ffffff",
}: KoiPondProps) {
  const ref = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof mountKoiPond> | null>(null);

  useEffect(() => {
    const options = { fish, mix, fishSize, pace, shyness, ripples, sunlight, shallow, deep, plants, stones, heading, note, textColor };
    if (engine.current) engine.current.update(options);
    else if (ref.current) engine.current = mountKoiPond(ref.current, options);
  }, [fish, mix, fishSize, pace, shyness, ripples, sunlight, shallow, deep, plants, stones, heading, note, textColor]);

  useEffect(
    () => () => {
      engine.current?.destroy();
      engine.current = null;
    },
    [],
  );

  return <div ref={ref} style={{ position: "relative", width: "100%", height: "100%", minHeight: 220, overflow: "hidden" }} />;
}
