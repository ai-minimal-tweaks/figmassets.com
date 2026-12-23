"use client";
import { useEffect, useRef } from "react";

export type WardrobeRailProps = {
  brand?: string;
  names?: string;
  ticker?: string;
  size?: number;
  detailSize?: number;
  tour?: boolean;
  tourPace?: number;
  turnTime?: number;
  push?: number;
  swing?: number;
  background?: string;
  ink?: string;
  bar?: string;
};

/* engine:start */
/** Builds the clothes rail inside `root`. No dependencies; returns update() and destroy(). */
function mountWardrobeRail(root: HTMLElement, initial: Required<WardrobeRailProps>) {
  type Ctx = CanvasRenderingContext2D;
  type Spring = { x: number; v: number; to: number };
  type Garment = { long: boolean; cloth: string; wood: string; print: (c: Ctx) => void };
  const STAGE_W = 1824;
  const STAGE_H = 1014;
  const RAIL_Y = 275;
  const RAIL_X = [225, 1575];
  const FIRST = 352;
  const GAP = 120.4;
  const REST = 1.45; // side-on, with a sliver of the front showing
  const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let o = initial;

  /* ---------- prints, drawn in a 160 x 210 space on the chest ---------- */
  const shape = (c: Ctx, fill: string, draw: () => void) => { c.fillStyle = fill; c.beginPath(); draw(); c.fill(); };
  const disc = (c: Ctx, fill: string, x: number, y: number, rx: number, ry = rx, turn = 0) => shape(c, fill, () => c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2));
  const box = (c: Ctx, fill: string, x: number, y: number, w: number, h: number, r = 0) => shape(c, fill, () => c.roundRect(x, y, w, h, r));
  const words = (c: Ctx, fill: string, lines: [string, number, number][], weight = 800) => {
    c.fillStyle = fill;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    for (const [text, y, size] of lines) { c.font = `${weight} ${size}px ${FONT}`; c.fillText(text, 80, y); }
  };
  const flower = (c: Ctx, x: number, y: number, r: number, petal: string, eye: string) => {
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; disc(c, petal, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.46, r * 0.3, a); }
    disc(c, eye, x, y, r * 0.3);
  };

  const GARMENTS: Garment[] = [
    { long: true, cloth: "#b9472a", wood: "#a8683a", print: (c) => { for (let i = 0; i < 5; i++) { c.lineWidth = 7; c.strokeStyle = ["#ffd9a0", "#ffc83d", "#ff9d5c", "#ffd9a0", "#ffc83d"][i]; c.beginPath(); c.arc(80, 104, 18 + i * 12, Math.PI, 0); c.stroke(); } box(c, "#ffd9a0", 12, 110, 136, 6); } },
    { long: false, cloth: "#1b1b20", wood: "#b0703c", print: (c) => { disc(c, "#ffc83d", 80, 44, 15); disc(c, "#1b1b20", 87, 39, 13); words(c, "#f3ead9", [["night shift", 76, 12]], 600); } },
    {
      long: false, cloth: "#f6f3ef", wood: "#6e3320",
      print: (c) => {
        shape(c, "#0b5c43", () => { c.moveTo(34, 28); c.lineTo(42, 74); c.lineTo(76, 50); c.closePath(); c.moveTo(126, 28); c.lineTo(118, 74); c.lineTo(84, 50); c.closePath(); });
        disc(c, "#0b5c43", 80, 84, 47, 45);
        for (const x of [60, 100]) { disc(c, "#fff6dd", x, 80, 19); disc(c, "#14141a", x + 2, 80, 10); disc(c, "#ffffff", x + 6, 76, 3); }
        shape(c, "#ffc83d", () => { c.moveTo(72, 92); c.lineTo(88, 92); c.lineTo(80, 106); c.closePath(); });
        words(c, "#0b5c43", [["OWL CLUB", 158, 24]]);
      },
    },
    { long: false, cloth: "#20202a", wood: "#8a4a28", print: (c) => { words(c, "#f3ead9", [["SLOW", 62, 44], ["SUNDAY", 98, 34], ["SOCIAL", 134, 36]]); box(c, "#ff7262", 20, 146, 120, 5); } },
    {
      long: true, cloth: "#1d5a48", wood: "#b0703c",
      print: (c) => {
        disc(c, "#f3ead9", 74, 62, 32, 22, -0.25);
        disc(c, "#f3ead9", 104, 42, 14);
        disc(c, "#14141a", 108, 40, 2.6);
        shape(c, "#ffc83d", () => { c.moveTo(116, 40); c.lineTo(130, 45); c.lineTo(115, 49); c.closePath(); });
        shape(c, "#bcd8c4", () => { c.moveTo(34, 62); c.quadraticCurveTo(64, 34, 92, 62); c.quadraticCurveTo(64, 82, 34, 62); });
        box(c, "#ffc83d", 66, 82, 3, 16); box(c, "#ffc83d", 80, 82, 3, 16);
        words(c, "#f3ead9", [["PIGEON", 128, 27], ["POST", 156, 27]]);
      },
    },
    {
      long: true, cloth: "#17171b", wood: "#a8683a",
      print: (c) => {
        box(c, "#ffc83d", 78, 14, 4, 18); disc(c, "#ffc83d", 80, 13, 6);
        box(c, "#fff1e6", 36, 30, 88, 68, 18); box(c, "#17171b", 46, 46, 68, 28, 14);
        disc(c, "#1abcfe", 64, 60, 7); disc(c, "#1abcfe", 96, 60, 7); box(c, "#ff7262", 66, 82, 28, 5, 2.5);
        words(c, "#fff1e6", [["UNIT 03", 132, 27]]);
      },
    },
    {
      long: false, cloth: "#faf7f4", wood: "#5e2a1c",
      print: (c) => {
        c.lineWidth = 3; c.strokeStyle = "#0a9c64";
        for (const [x, y] of [[44, 54], [80, 34], [118, 56], [60, 92], [102, 94]]) { c.beginPath(); c.moveTo(80, 152); c.quadraticCurveTo(x, 122, x, y); c.stroke(); }
        flower(c, 80, 34, 23, "#f24e1e", "#ffc83d"); flower(c, 42, 56, 20, "#a259ff", "#ffc83d"); flower(c, 120, 58, 20, "#1abcfe", "#f24e1e");
        flower(c, 58, 94, 18, "#ff7262", "#fff6dd"); flower(c, 104, 96, 18, "#ffc83d", "#f24e1e");
        disc(c, "#0acf83", 66, 128, 11, 5, 0.6); disc(c, "#0acf83", 94, 130, 11, 5, -0.6);
      },
    },
    {
      long: false, cloth: "#8fc9e8", wood: "#6e3320",
      print: (c) => {
        disc(c, "#ffffff", 80, 76, 48); box(c, "#dfe5ee", 26, 64, 12, 26, 5); box(c, "#dfe5ee", 122, 64, 12, 26, 5);
        disc(c, "#17335c", 80, 77, 36, 31); disc(c, "#ffc83d", 69, 77, 4); disc(c, "#ffc83d", 91, 77, 4);
        c.lineWidth = 3.4; c.lineCap = "round"; c.strokeStyle = "#ffc83d"; c.beginPath(); c.arc(80, 82, 9, 0.35, Math.PI - 0.35); c.stroke();
        words(c, "#17335c", [["OUT OF OFFICE", 152, 17]]);
      },
    },
    { long: false, cloth: "#f0b92e", wood: "#8a4a28", print: (c) => { for (let i = 0; i < 4; i++) { c.lineWidth = 8; c.lineCap = "round"; c.strokeStyle = i % 2 ? "#ffffff" : "#1f4bd8"; c.beginPath(); for (let x = 16; x <= 144; x += 4) c.lineTo(x, 40 + i * 24 + Math.sin(x / 11) * 7); c.stroke(); } } },
    {
      long: false, cloth: "#6d7480", wood: "#6e3320",
      print: (c) => {
        disc(c, "#ff7262", 74, 78, 44, 25); shape(c, "#ff7262", () => { c.moveTo(108, 78); c.lineTo(146, 52); c.lineTo(146, 104); c.closePath(); });
        disc(c, "#ffffff", 50, 72, 8); disc(c, "#14141a", 48, 72, 4);
        c.lineWidth = 3; c.strokeStyle = "#ffd3cb"; for (const x of [70, 82, 94]) { c.beginPath(); c.arc(x - 6, 78, 13, -0.9, 0.9); c.stroke(); }
        words(c, "#ffffff", [["GONE FISHING", 136, 17]]);
      },
    },
  ];
  const N = GARMENTS.length;

  /* ---------- page furniture ---------- */
  const el = (tag: string, css: string, parent: HTMLElement = root) => {
    const node = document.createElement(tag);
    node.style.cssText = css;
    parent.appendChild(node);
    return node;
  };
  const stage = el("div", "position:absolute;inset:0;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none");
  const rail = el("div", "position:absolute;left:0;pointer-events:none", stage);
  rail.innerHTML = `<i style="position:absolute;inset:0;border-radius:99px;background:linear-gradient(#8b8f94,#ffffff 26%,#e2e4e6 44%,#6d7176 78%,#a9adb1);box-shadow:0 5px 7px rgba(0,0,0,.18)"></i>${["left", "right"].map((s) => `<i style="position:absolute;${s}:-1%;top:-105%;width:1%;min-width:5px;height:310%;border-radius:3px;background:linear-gradient(90deg,#8d9196,#f4f5f6 45%,#777b80)"></i>`).join("")}`;
  const canvas = el("canvas", "position:absolute;inset:0;width:100%;height:100%;pointer-events:none", stage) as HTMLCanvasElement;
  const brand = el("div", "position:absolute;left:0;right:0;text-align:center;font-weight:800;letter-spacing:-.03em;pointer-events:none", stage);
  const caption = el("div", "position:absolute;left:0;top:0;white-space:nowrap;font-weight:600;pointer-events:none;opacity:0;transition:opacity .13s linear", stage);
  const hits = GARMENTS.map((_, i) => {
    const b = el("button", "position:absolute;left:0;top:0;padding:0;border:0;background:none;pointer-events:none;outline-offset:-2px;border-radius:6px", stage) as HTMLButtonElement;
    b.type = "button";
    b.addEventListener("focus", () => { if (b.matches(":focus-visible")) { touched(); pointer = null; hover(i); } });
    b.addEventListener("click", () => { touched(); if (!panned) show(i); });
    return b;
  });
  const ticker = el("div", "position:absolute;left:0;right:0;bottom:0;overflow:hidden;white-space:nowrap;font-weight:600;color:#fff", stage);
  const tape = el("div", "display:inline-block;will-change:transform", ticker);
  const detail = el("div", "position:absolute;inset:0;visibility:hidden;pointer-events:none", stage);
  detail.setAttribute("role", "group");
  const count = el("div", "position:absolute;left:0;right:0;text-align:center;font-weight:600;font-variant-numeric:tabular-nums", detail);
  const title = el("div", "position:absolute;left:0;right:0;text-align:center;font-weight:800;letter-spacing:-.025em", detail);
  title.setAttribute("aria-live", "polite");
  const control = (label: string, inner: string, css: string, act: () => void) => {
    const b = el("button", `position:absolute;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;${css}`, detail) as HTMLButtonElement;
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.innerHTML = inner;
    b.addEventListener("click", () => { touched(); act(); });
    return b;
  };
  const arrow = (d: string) => `<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block;margin:auto"><path d="${d}"/></svg>`;
  const prev = control("Previous garment", arrow("M20 12H4m7-7-7 7 7 7"), "", () => step(-1));
  const next = control("Next garment", arrow("M4 12h16m-7-7 7 7-7 7"), "", () => step(1));
  for (const b of [prev, next]) {
    b.addEventListener("pointerenter", () => { b.style.background = o.ink; b.style.color = o.background; });
    b.addEventListener("pointerleave", () => { b.style.background = "none"; b.style.color = "inherit"; });
  }
  const close = control("Close", "Close", "font-weight:700;text-align:right;text-decoration:underline;text-underline-offset:4px", () => hide());

  /* ---------- garment meshes: x across, y down from the hook, z toward the viewer ---------- */
  type Vec = [number, number, number];
  // Every vertex holds position (3), normal (3), surface coordinates (2) and part (1).
  const STRIDE = 9;
  const mesh = (out: number[], idx: number[], nu: number, nv: number, part: number, flip: number, at: (s: number, t: number) => Vec) => {
    const base = out.length / STRIDE;
    const e = 0.002;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const s = i / nu;
      const t = j / nv;
      const p = at(s, t);
      const t0 = Math.max(0, t - e);
      const t1 = Math.min(1, t + e);
      const a = at(s - e, t), b = at(s + e, t), c = at(s, t0), d = at(s, t1);
      const du = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const dv = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
      const n = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]];
      const l = (Math.hypot(n[0], n[1], n[2]) || 1) * flip;
      out.push(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, s, t, part);
      if (i < nu && j < nv) { const k = base + j * (nu + 1) + i; idx.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); }
    }
  };
  /** Smooth curve through rows of numbers. */
  const along = (rows: number[][], t: number) => {
    const f = Math.min(rows.length - 1.0001, Math.max(0, t * (rows.length - 1)));
    const i = Math.floor(f);
    const k = f - i;
    const [p0, p1, p2, p3] = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(rows.length - 1, i + 2)]];
    return p1.map((_, q) => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * k + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * k * k + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * k * k * k));
  };
  const TAU = Math.PI * 2;
  const buildGarment = (long: boolean) => {
    const v: number[] = [];
    const idx: number[] = [];
    // hook wire (part 2) and wooden hanger (part 1)
    const wire: number[][] = [[0, 8, 12], [0, 0, 14], [0, -9, 9], [0, -13, 0], [0, -9, -9], [0, 0, -12], [0, 10, -7], [0, 20, 0], [0, 38, 0]];
    mesh(v, idx, 8, 48, 2, 1, (s, t) => { const [x, y, z] = along(wire, t); const a = s * TAU; return [x + Math.cos(a) * 1.9, y + Math.sin(a) * 0.9, z + Math.sin(a) * 1.7]; });
    for (const side of [-1, 1]) mesh(v, idx, 14, 16, 1, side, (s, t) => { const [x, y, h, d] = along([[0, 39, 11, 7], [16, 43, 11, 7], [36, 58, 9, 6], [60, 86, 4, 4]], t); const a = s * TAU; return [side * x, y + Math.sin(a) * h, Math.cos(a) * d]; });
    // body: half width, y, half depth
    const hem = long ? 432 : 415;
    const body = [[44, 64, 12], [66, 74, 15], [90, 92, 19], [100, 125, 25], [101, 180, 31], [101, 250, 36], [102, 330, 41], [103, hem, 45]];
    mesh(v, idx, 72, 56, 0, -1, (s, t) => {
      const [w, y, d] = along(body, t);
      const a = s * TAU;
      const c = Math.cos(a);
      const n = Math.sin(a);
      const neck = Math.max(0, 1 - t * 5) ** 2 * (n > 0 ? 19 * n : 4);
      const wave = 1 + 0.07 * Math.cos(a * 5 + 0.8) * t ** 3;
      return [w * Math.sign(c) * Math.abs(c) ** 0.86, y + neck + 3 * Math.sin(a * 3) * t ** 4, d * wave * n];
    });
    // sleeves: centre x, centre y, half width along the opening, its direction, half depth
    const arm = long
      ? [[79, 148, 60, 1.44, 15], [112, 207, 42, 0.95, 24], [142, 285, 27, 0.35, 24], [150, 360, 20, 0.12, 20], [152, 418, 16, 0.05, 15]]
      : [[79, 148, 60, 1.44, 15], [104, 181, 49, 1.05, 23], [128, 209, 40, 0.75, 27], [147, 234, 35, 0.56, 28]];
    const sleeve = (side: number, s: number, t: number, r = 1): Vec => {
      const [x, y, h, dir, d] = along(arm, t);
      const a = s * TAU;
      return [side * (x + Math.cos(a) * h * r * Math.cos(dir)), y - Math.cos(a) * h * r * Math.sin(dir), Math.sin(a) * d * r];
    };
    for (const side of [-1, 1]) {
      mesh(v, idx, 32, 30, 3, -side, (s, t) => sleeve(side, s, t));
      // a dark lining just inside the cuff (part 4), so the body never shows through the opening
      mesh(v, idx, 32, 2, 4, 1, (s, t) => sleeve(side, s, 0.95, Math.max(0.01, t)));
    }
    return { v: new Float32Array(v), idx: new Uint16Array(idx) };
  };

  /* ---------- WebGL ---------- */
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  const VERT = `#version 300 es
in vec3 p; in vec3 n; in vec2 st; in float part;
uniform vec2 view; uniform vec4 place; // x, y, scale, swing
uniform vec3 turn; // yaw, yaw of the hook, twist left in the hem
uniform float bend;
out vec3 vN; out vec3 vP; out vec2 vS; flat out float vPart; out float vBack;
void main() {
  float drop = clamp(p.y / 415., 0., 1.1);
  float yaw = part > 1.5 && part < 2.5 ? mix(turn.y, turn.x, clamp((p.y - 14.) / 20., 0., 1.)) : turn.x + turn.z * drop * drop;
  float c = cos(yaw), s = sin(yaw);
  vec3 q = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
  vN = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
  float a = place.w + bend * drop * drop;
  q.xy = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
  vP = p; vS = st; vPart = part; vBack = n.z;
  vec2 at = place.xy + q.xy * place.z;
  gl_Position = vec4(at.x / view.x * 2. - 1., 1. - at.y / view.y * 2., -q.z / 400., 1.);
}`;
  const FRAG = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vP; in vec2 vS; flat in float vPart; in float vBack;
uniform vec3 cloth; uniform vec3 wood; uniform float alpha; uniform sampler2D print;
out vec4 color;
void main() {
  vec3 N = normalize(vN);
  float inner = vPart > 3.5 ? .62 : smoothstep(.0, -.22, N.z);
  bool inside = inner > .5;
  if (N.z < 0.) N = -N;
  vec3 base = cloth;
  float gloss = 0.;
  if (vPart > 1.5 && vPart < 2.5) { base = vec3(.42, .44, .46); gloss = .6; }
  else if (vPart > .5 && vPart < 1.5) { base = wood * (.96 + .04 * sin(vP.y * .9 + vP.x * .12)); gloss = .22; }
  else {
    bool body = vPart < .5;
    // soft drapes, stronger toward the hem
    float w = body ? smoothstep(150., 415., vP.y) : smoothstep(.25, 1., vS.y) * .8;
    float k = body ? vP.x * .085 + sin(vP.y * .017) * 1.1 + vP.z * .05 : vS.x * 18.8;
    N.x += (cos(k) * .34 + cos(k * 2.3 + 1.) * .15) * w;
    // pulls running from the shoulders
    float pull = body ? (1. - smoothstep(110., 270., vP.y)) : 0.;
    N.y += sin(abs(vP.x) * .11 + vP.y * .07) * .20 * pull;
    N = normalize(N);
    if (body && vBack > 0. && !inside) {
      vec4 ink = texture(print, vec2((vP.x + 80.) / 160., (vP.y - 112.) / 210.));
      if (abs(vP.x) < 80. && vP.y > 112. && vP.y < 322.) base = mix(base, ink.rgb / max(ink.a, .001), ink.a);
    }
    // stitched hems, cuffs and collar
    float edge = vPart > 3.5 ? 9. : body ? min(abs(vS.y - .972) * 520., abs(vS.y - .035) * 420.) : abs(vS.y - .93) * 260.;
    base *= 1. - .22 * (1. - smoothstep(.6, 2.2, edge));
  }
  vec3 L = normalize(vec3(-.42, -.62, .72));
  float lit = clamp(dot(N, L) * .62 + .46, 0., 1.);
  float fill = clamp(dot(N, normalize(vec3(.8, .1, .5))), 0., 1.) * .16;
  float luma = dot(base, vec3(.3, .59, .11));
  vec3 shade = mix(vec3(.60, .58, .66), vec3(1.0), smoothstep(.12, 1.02, lit + fill));
  vec3 rgb = base * shade + (1. - luma) * .045 * smoothstep(.5, 1., lit);
  rgb += gloss * pow(clamp(dot(reflect(-L, N), vec3(0., 0., 1.)), 0., 1.), 18.);
  rgb *= 1. - .48 * inner;
  color = vec4(clamp(rgb, 0., 1.) * alpha, alpha);
}`;
  const SHADOW_VERT = `#version 300 es
uniform vec2 view; uniform vec4 rect; out vec2 q;
void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; q = c * 1.6; vec2 at = rect.xy + q * rect.zw; gl_Position = vec4(at.x / view.x * 2. - 1., 1. - at.y / view.y * 2., .99, 1.); }`;
  const SHADOW_FRAG = `#version 300 es
precision highp float; in vec2 q; uniform float alpha; out vec4 color;
void main() { vec2 d = smoothstep(vec2(1.5), vec2(.45), abs(q)); color = vec4(0., 0., 0., d.x * d.y * alpha); }`;
  const program = (vs: string, fs: string) => {
    const p = gl!.createProgram()!;
    for (const [type, src] of [[gl!.VERTEX_SHADER, vs], [gl!.FRAGMENT_SHADER, fs]] as const) {
      const s = gl!.createShader(type)!;
      gl!.shaderSource(s, src);
      gl!.compileShader(s);
      gl!.attachShader(p, s);
      gl!.deleteShader(s);
    }
    ["p", "n", "st", "part"].forEach((name, i) => gl!.bindAttribLocation(p, i, name));
    gl!.linkProgram(p);
    const cache: Record<string, WebGLUniformLocation | null> = {};
    return { p, at: (name: string) => (name in cache ? cache[name] : (cache[name] = gl!.getUniformLocation(p, name))) };
  };
  type Gpu = { main: ReturnType<typeof program>; shadow: ReturnType<typeof program>; meshes: { vao: WebGLVertexArrayObject; count: number }[]; prints: WebGLTexture[] };
  const setup = (): Gpu | null => {
    if (!gl) return null;
    const meshes = [false, true].map((long) => {
      const { v, idx } = buildGarment(long);
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      [[3, 0], [3, 12], [2, 24], [1, 32]].forEach(([size, offset], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE * 4, offset); });
      return { vao, count: idx.length };
    });
    gl.bindVertexArray(null);
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    const prints = GARMENTS.map((g) => {
      const c = document.createElement("canvas");
      c.width = 160 * 6;
      c.height = 210 * 6;
      const ctx = c.getContext("2d")!;
      ctx.scale(6, 6);
      g.print(ctx);
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return t;
    });
    return { main: program(VERT, FRAG), shadow: program(SHADOW_VERT, SHADOW_FRAG), meshes, prints };
  };
  let gpu = setup();
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Vec;

  /* ---------- state ---------- */
  const spring = (x: number): Spring => ({ x, v: 0, to: x });
  const items = GARMENTS.map(() => ({ yaw: spring(REST), push: spring(0), tilt: spring(0), twist: spring(0) }));
  let active = -1; // the garment being pointed at
  let front = -1; // the garment the rail is making room for; follows `active` after a beat
  let wait = 0;
  let pointer: { x: number; y: number } | null = null; // mouse position while over the stage
  let open = -1; // shown large
  let fade = 0; // 0 rail visible, 1 rail faded out
  let shown = 0; // opacity of the large garment
  let flight: { i: number; t: number } | null = null; // large garment returning to its place
  const cam = spring(0);
  let W = 0;
  let H = 0;
  let u = 1;
  let oy = 0;
  let tapeX = 0;
  let tapeW = 0;
  let idle = 0;
  let quiet = 0; // seconds until the tour may start again
  let tourAt = 0;
  let last = -1;
  let raf = 0;
  let onScreen = true;
  let panned = false;

  const nameOf = (i: number) => o.names.split("\n").map((s) => s.trim()).filter(Boolean)[i] ?? `Garment ${i + 1}`;
  const touched = () => { quiet = 4; };
  const hover = (i: number) => {
    if (i === active || open >= 0) return;
    if (i >= 0) wait = 0.07;
    active = i;
    idle = 0;
  };
  const label = () => {
    count.textContent = `${open + 1} of ${N}`;
    title.textContent = nameOf(open);
  };
  const show = (i: number) => {
    open = i;
    shown = 0;
    flight = null;
    label();
    detail.style.visibility = "visible";
    detail.style.pointerEvents = "auto";
    for (const b of hits) b.tabIndex = -1;
    if (hits.includes(document.activeElement as HTMLButtonElement)) close.focus({ preventScroll: true });
  };
  const step = (by: number) => {
    open = (open + by + N) % N;
    shown = 0;
    label();
  };
  const hide = () => {
    if (open < 0) return;
    const i = open;
    flight = { i, t: 0 };
    open = -1;
    active = -1;
    cam.to = camFor(i);
    Object.assign(items[i].yaw, { x: REST, v: 0 });
    detail.style.pointerEvents = "none";
    detail.style.visibility = "hidden";
    for (const b of hits) b.tabIndex = 0;
    if (detail.contains(document.activeElement)) hits[i].focus({ preventScroll: true });
  };

  /* ---------- layout ---------- */
  const span = () => Math.max(0, STAGE_W * u - W);
  /** Camera offset that brings garment i into view when the rail is wider than its box. */
  const camFor = (i: number) => Math.max(-span() / 2, Math.min(span() / 2, (FIRST + GAP * i - STAGE_W / 2) * u));
  const px = (x: number) => (x - STAGE_W / 2) * u + W / 2 - cam.x;
  const layout = () => {
    W = root.clientWidth;
    H = root.clientHeight;
    if (!W || !H) return;
    // Wide boxes show the whole rail. Narrow ones keep garments large and pan along it.
    u = Math.max(Math.min(W / STAGE_W, H / STAGE_H), Math.min(W / 760, H / STAGE_H));
    oy = (H - STAGE_H * u) / 2;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    Object.assign(rail.style, { width: `${(RAIL_X[1] - RAIL_X[0]) * u}px`, top: `${oy + (RAIL_Y - 8) * u}px`, height: `${16 * u}px` });
    const text = (s: number, min: number) => `${Math.max(min, s * u)}px`;
    stage.style.background = o.background;
    stage.style.color = o.ink;
    stage.style.fontFamily = FONT;
    brand.textContent = o.brand;
    brand.style.top = `${Math.max(8, 26 * u)}px`;
    brand.style.fontSize = text(44, 17);
    caption.style.fontSize = text(20, 12);
    count.style.cssText += `;top:${oy + 838 * u}px;font-size:${text(20, 12)}`;
    title.style.cssText += `;top:${oy + 838 * u + Math.max(12, 20 * u) * 1.5}px;font-size:${text(46, 18)}`;
    close.style.cssText += `;top:${Math.max(4, 22 * u)}px;right:${Math.max(6, 34 * u)}px;font-size:${text(22, 13)};min-width:44px;min-height:32px;padding:0 6px`;
    const r = Math.max(17, 28 * u);
    for (const [b, x] of [[prev, -1], [next, 1]] as const) b.style.cssText += `;width:${r * 2}px;height:${r * 2}px;border:1.5px solid currentColor;border-radius:50%;top:${oy + 457 * u - r}px;left:${W / 2 + x * Math.min(334 * u, W / 2 - r - 8) - r}px`;
    const barH = Math.max(24, 48 * u);
    ticker.style.cssText += `;background:${o.bar};height:${barH}px;line-height:${barH}px;font-size:${text(20, 12)}`;
    const phrases = o.ticker.split("\n").map((s) => s.trim()).filter(Boolean);
    ticker.style.display = phrases.length ? "" : "none";
    tape.textContent = "";
    const run = phrases.length ? phrases : [""];
    const add = () => run.forEach((s) => { const x = el("span", "padding-right:3.2em", tape); x.textContent = s; });
    add();
    tapeW = tape.offsetWidth;
    for (let w = tapeW; w < W + tapeW && tapeW > 0; w += tapeW) add();
    hits.forEach((b, i) => { b.setAttribute("aria-label", `${nameOf(i)}, view larger`); b.style.width = `${GAP * u}px`; b.style.height = `${450 * u}px`; });
    detail.setAttribute("aria-label", "Garment detail");
    if (open >= 0) label();
    draw();
  };

  /* ---------- motion ---------- */
  const run = (s: Spring, dt: number, speed: number, damping: number) => {
    s.v += ((s.to - s.x) * speed * speed - 2 * damping * speed * s.v) * dt;
    s.x += s.v * dt;
  };
  const PUSH = [0, 111, 66, 34, 16, 8];
  const advance = (dt: number) => {
    const speed = 5.6 / Math.max(0.1, o.turnTime);
    wait = Math.max(0, wait - dt);
    if (wait === 0 || active < 0) front = active;
    items.forEach((it, i) => {
      const away = front < 0 ? 0 : i - front;
      const dist = Math.abs(away);
      let to = (PUSH[dist] ?? 0) * Math.sign(away) * o.push;
      // The end garments stop at the brackets.
      const home = FIRST + GAP * i;
      to = Math.max(RAIL_X[0] + 46 - home, Math.min(RAIL_X[1] - 46 - home, to));
      it.push.to = to;
      it.yaw.to = i === front ? 0 : REST;
      run(it.yaw, dt, speed, 0.92);
      run(it.push, dt, speed * 0.92, 0.9);
      // Swing: hems lean away from the opening and trail behind sideways movement.
      it.tilt.to = (dist === 0 ? 0 : -Math.sign(away) * [0, 0.085, 0.036, 0.014][Math.min(3, dist)] * (dist < 4 ? 1 : 0)) * o.swing + it.push.v * 0.00022 * o.swing;
      run(it.tilt, dt, 8.5, 0.34);
      it.twist.to = -it.yaw.v * 0.085 * o.swing;
      run(it.twist, dt, 22, 0.55);
    });
    run(cam, dt, 9, 1);
    fade += ((open >= 0 ? 1 : 0) - fade) * (1 - Math.exp(-dt * (open >= 0 ? 9 : 24)));
    shown += ((open >= 0 ? 1 : 0) - shown) * (1 - Math.exp(-dt * 14));
    if (flight) {
      flight.t += dt / 0.42;
      if (flight.t >= 1) flight = null;
    }
  };
  const settle = () => {
    front = active;
    items.forEach((it, i) => {
      const home = FIRST + GAP * i;
      const to = active < 0 ? 0 : (PUSH[Math.abs(i - active)] ?? 0) * Math.sign(i - active) * o.push;
      Object.assign(it.push, { x: Math.max(RAIL_X[0] + 46 - home, Math.min(RAIL_X[1] - 46 - home, to)), v: 0 });
      Object.assign(it.yaw, { x: i === active ? 0 : REST, v: 0 });
      Object.assign(it.tilt, { x: 0, v: 0 });
      Object.assign(it.twist, { x: 0, v: 0 });
    });
    cam.x = cam.to;
    fade = shown = open >= 0 ? 1 : 0;
    flight = null;
  };

  /* ---------- drawing ---------- */
  const paint = (i: number, x: number, y: number, scale: number, yaw: number, hook: number, alpha: number, tilt = 0, twist = 0, bend = 0) => {
    if (!gl || !gpu || alpha < 0.004) return;
    const k = canvas.width / W;
    const g = GARMENTS[i];
    // soft shadow on the wall, wider as the garment faces the front
    const face = Math.abs(Math.cos(yaw));
    gl.useProgram(gpu.shadow.p);
    gl.bindVertexArray(null);
    gl.uniform2f(gpu.shadow.at("view"), canvas.width, canvas.height);
    gl.uniform4f(gpu.shadow.at("rect"), (x + (12 + 10 * face) * scale - Math.sin(tilt) * 240 * scale) * k, (y + 262 * scale) * k, (40 + 72 * face) * scale * k, 168 * scale * k);
    gl.uniform1f(gpu.shadow.at("alpha"), (0.07 + 0.1 * face) * alpha);
    gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    const { p, at } = gpu.main;
    gl.useProgram(p);
    gl.uniform2f(at("view"), canvas.width, canvas.height);
    gl.uniform4f(at("place"), x * k, y * k, scale * k, tilt);
    gl.uniform3f(at("turn"), yaw, hook, twist);
    gl.uniform1f(at("bend"), bend);
    gl.uniform3fv(at("cloth"), rgb(g.cloth));
    gl.uniform3fv(at("wood"), rgb(g.wood));
    gl.uniform1f(at("alpha"), alpha);
    gl.bindTexture(gl.TEXTURE_2D, gpu.prints[i]);
    const m = gpu.meshes[g.long ? 1 : 0];
    gl.bindVertexArray(m.vao);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.depthFunc(gl.LEQUAL);
    if (alpha < 0.995) {
      // Lay down depth first so a fading garment never shows its own inside.
      gl.colorMask(false, false, false, false);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      gl.colorMask(true, true, true, true);
    }
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
  };
  const draw = () => {
    if (!W) return;
    const railY = oy + RAIL_Y * u;
    const keep = 1 - 0.95 * fade;
    rail.style.transform = `translateX(${px(RAIL_X[0])}px)`;
    rail.style.opacity = String(keep);
    brand.style.opacity = ticker.style.opacity = String(Math.max(0, 1 - fade));
    if (gl && gpu) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const size = o.size / 100;
      const order = items.map((_, i) => i).sort((a, b) => Number(a === active) - Number(b === active) || a - b);
      for (const i of order) {
        if (flight?.i === i) continue;
        const it = items[i];
        paint(i, px(FIRST + GAP * i + it.push.x), railY, u * size, it.yaw.x, Math.PI, keep, it.tilt.x, it.twist.x, it.tilt.v * -0.012);
      }
      const big = 1.31 * (o.detailSize / 100) * u;
      const bigY = oy + 170 * u;
      if (open >= 0) paint(open, W / 2, bigY + (1 - shown) * 26 * u, big, 0.0, Math.PI / 2, shown);
      if (flight) {
        const t = 1 - Math.pow(2, -9 * flight.t) * (1 - flight.t);
        const mix = (a: number, b: number) => a + (b - a) * t;
        paint(flight.i, mix(W / 2, px(FIRST + GAP * flight.i + items[flight.i].push.x)), mix(bigY, railY), mix(big, u * size), mix(0, REST), mix(Math.PI / 2, Math.PI), 1);
      }
    }
    detail.style.opacity = String(fade);
    if (active >= 0 && open < 0) {
      const w = caption.offsetWidth / 2;
      const x = Math.max(w + 6, Math.min(W - w - 6, px(FIRST + GAP * active)));
      caption.style.transform = `translate(${x - w}px, ${oy + 768 * u}px)`;
    }
    const halfHit = (GAP / 2) * u;
    hits.forEach((b, i) => { b.style.transform = `translate(${px(FIRST + GAP * i + items[i].push.x) - halfHit}px, ${railY}px)`; });
  };
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (last < 0) last = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!onScreen || !W) return;
    quiet = Math.max(0, quiet - dt);
    // Garments move under a resting mouse, so look again every frame.
    if (pointer && open < 0) { quiet = Math.max(quiet, 1); hover(pick(pointer.x, pointer.y)); }
    // When the rail is wider than its box, a mouse near either side glides it along.
    if (pointer && open < 0 && !drag) cam.to = Math.max(-0.5, Math.min(0.5, (pointer.x / W - 0.5) * 1.35)) * span();
    if (still.matches) settle();
    else {
      if (o.tour && quiet === 0 && open < 0) {
        idle += dt;
        if (idle >= (active < 0 ? 0.85 : Math.max(0.5, o.tourPace))) {
          hover(tourAt % (N + 1) === N ? -1 : tourAt % (N + 1));
          tourAt++;
          idle = 0;
          if (active >= 0 && !drag) cam.to = camFor(active);
        }
      }
      for (let n = Math.ceil(dt / 0.006) || 1, k = 0; k < n; k++) advance(dt / n);
      if (tapeW) { tapeX = (tapeX + dt * 34 * Math.max(0.6, u)) % tapeW; tape.style.transform = `translateX(${-tapeX}px)`; }
    }
    const text = active >= 0 ? nameOf(active) : caption.textContent;
    if (caption.textContent !== text) caption.textContent = text;
    caption.style.opacity = active >= 0 && open < 0 ? "1" : "0";
    draw();
  };

  /* ---------- pointer ---------- */
  let drag: { id: number; x: number; cam: number } | null = null;
  const local = (e: PointerEvent | MouseEvent) => {
    // Previews are scaled with CSS, so convert from screen to layout pixels.
    const r = stage.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / Math.max(1, r.width)) * W, y: ((e.clientY - r.top) / Math.max(1, r.height)) * H };
  };
  const pick = (x: number, y: number) => {
    const sy = (y - oy) / u;
    if (sy < RAIL_Y - 20 || sy > 745) return -1;
    if (active >= 0 && Math.abs(x - px(FIRST + GAP * active)) < 96 * u) return active;
    if (x < px(RAIL_X[0]) || x > px(RAIL_X[1])) return -1;
    let best = -1;
    let near = Infinity;
    items.forEach((it, i) => { const d = Math.abs(x - px(FIRST + GAP * i + it.push.x)); if (d < near) { near = d; best = i; } });
    return best;
  };
  const onMove = (e: PointerEvent) => {
    touched();
    const { x, y } = local(e);
    if (drag && e.pointerId === drag.id && span() > 0) {
      if (Math.abs(x - drag.x) > 6) panned = true;
      if (panned) { cam.to = cam.x = Math.max(-span() / 2, Math.min(span() / 2, drag.cam - (x - drag.x))); cam.v = 0; }
    }
    if (open >= 0) return;
    if (e.pointerType === "mouse") pointer = { x, y };
    const i = pick(x, y);
    stage.style.cursor = i >= 0 ? "pointer" : "";
  };
  const onDown = (e: PointerEvent) => {
    touched();
    panned = false;
    const { x } = local(e);
    drag = { id: e.pointerId, x, cam: cam.x };
  };
  const onUp = () => { drag = null; };
  const onLeave = () => { drag = null; pointer = null; if (open < 0) hover(-1); quiet = Math.min(quiet, 1.2); };
  const onClick = (e: MouseEvent) => {
    if (panned || open >= 0 || e.target instanceof HTMLButtonElement) return;
    const { x, y } = local(e);
    const i = pick(x, y);
    if (i >= 0) show(i);
  };
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (e.key === "Escape" && open >= 0) { e.stopPropagation(); hide(); }
    else if (by && open >= 0) step(by);
    else if (by) { pointer = null; const i = Math.max(0, Math.min(N - 1, (active < 0 ? (by > 0 ? -1 : N) : active) + by)); hits[i].focus({ preventScroll: true }); hover(i); cam.to = camFor(i); }
    else return;
    e.preventDefault();
    touched();
  };
  const onLost = (e: Event) => { e.preventDefault(); gpu = null; };
  const onRestored = () => { gpu = setup(); };

  const ro = new ResizeObserver(layout);
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; });
  if (getComputedStyle(root).position === "static") root.style.position = "relative";
  layout();
  cam.x = cam.to = camFor(0);
  ro.observe(root);
  io.observe(root);
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("pointerup", onUp);
  stage.addEventListener("pointercancel", onUp);
  stage.addEventListener("pointerleave", onLeave);
  stage.addEventListener("click", onClick);
  stage.addEventListener("keydown", onKey);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  raf = requestAnimationFrame(frame);

  return {
    update(next: Required<WardrobeRailProps>) {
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

export default function WardrobeRail({
  brand = "Corner Closet",
  names = "Sunrise Longsleeve\nNight Shift Tee\nOwl Club Tee\nSlow Sunday Tee\nPigeon Post Crewneck\nUnit 03 Longsleeve\nWildflower Tee\nOut of Office Tee\nHigh Tide Tee\nGone Fishing Tee",
  ticker = "New pieces go up every Friday morning\nReturns are free for thirty days",
  size = 100,
  detailSize = 100,
  tour = true,
  tourPace = 1.3,
  turnTime = 0.5,
  push = 1,
  swing = 1,
  background = "#e5e5e0",
  ink = "#1c2340",
  bar = "#2b3a67",
}: WardrobeRailProps) {
  const ref = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof mountWardrobeRail> | null>(null);

  useEffect(() => {
    const options = { brand, names, ticker, size, detailSize, tour, tourPace, turnTime, push, swing, background, ink, bar };
    if (engine.current) engine.current.update(options);
    else if (ref.current) engine.current = mountWardrobeRail(ref.current, options);
  }, [brand, names, ticker, size, detailSize, tour, tourPace, turnTime, push, swing, background, ink, bar]);

  useEffect(
    () => () => {
      engine.current?.destroy();
      engine.current = null;
    },
    [],
  );

  return <div ref={ref} role="group" aria-label="Clothes rail" style={{ position: "relative", width: "100%", height: "100%", minHeight: 240, overflow: "hidden" }} />;
}
