"use client";
import { useEffect, useRef } from "react";

export type CheeringCrowdProps = {
  heading?: string;
  note?: string;
  textColor?: string;
  background?: string;
  palette?: string;
  cheer?: string;
  energy?: number;
  zoom?: number;
  pushIn?: boolean;
  lookAtPointer?: boolean;
  livelyIdle?: boolean;
  dog?: boolean;
};

/* engine:start */
type CrowdMesh = { data: Float32Array; index: Uint32Array };
// Heads, hair and hats are sculpted once and shared by every crowd on the page.
let crowdSculptures: Promise<Record<string, CrowdMesh>> | null = null;

/** Builds the crowd inside `root`. No dependencies; returns update() and destroy(). */
function mountCheeringCrowd(root: HTMLElement, initial: Required<CheeringCrowdProps>) {
  type Vec = [number, number, number];
  type Mat = Float32Array;
  type Field = (x: number, y: number, z: number) => number;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let o = initial;

  /* ---------- vectors and matrices ---------- */
  const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
  const unit = (a: Vec): Vec => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
  const smooth = (x: number) => { const t = clamp(x, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
  const ramp = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mul = (a: Mat, b: Mat): Mat => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; return r; };
  /** Yaw, then pitch, then roll; scaled; placed at p. */
  const pose = (pitch: number, yaw: number, roll: number, p: Vec, s: Vec = [1, 1, 1]): Mat => {
    const a = Math.cos(pitch), b = Math.sin(pitch), c = Math.cos(yaw), d = Math.sin(yaw), e = Math.cos(roll), f = Math.sin(roll);
    return new Float32Array([(c * e + d * b * f) * s[0], a * f * s[0], (-d * e + c * b * f) * s[0], 0, (-c * f + d * b * e) * s[1], a * e * s[1], (d * f + c * b * e) * s[1], 0, d * a * s[2], -b * s[2], c * a * s[2], 0, p[0], p[1], p[2], 1]);
  };
  const at = (m: Mat, p: Vec): Vec => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const aim = (m: Mat, p: Vec): Vec => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Vec;

  /* ---------- sculpting ---------- */
  const blend = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const ball = (c: Vec, r: Vec): Field => (x, y, z) => {
    const px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2];
    const k = Math.hypot(px, py, pz);
    return ((k - 1) * k) / (Math.hypot(px / r[0], py / r[1], pz / r[2]) || 1e-6);
  };
  const cone = (a: Vec, b: Vec, ra: number, rb: number): Field => {
    const d = sub(b, a);
    const dd = dot(d, d) || 1e-6;
    return (x, y, z) => { const p: Vec = [x - a[0], y - a[1], z - a[2]]; const t = clamp(dot(p, d) / dd, 0, 1); return Math.hypot(p[0] - d[0] * t, p[1] - d[1] * t, p[2] - d[2] * t) - ra - (rb - ra) * t; };
  };
  const lumps = (x: number, y: number, z: number, f: number) => {
    const a = x + 0.05 * Math.sin(y * 13 + 1), b = y + 0.05 * Math.sin(z * 12 + 2), c = z + 0.05 * Math.sin(x * 14);
    return Math.sin(a * f) * Math.sin(b * f + 1) * Math.sin(c * f + 2) + 0.45 * Math.sin(a * f * 1.9 + 1) * Math.sin(b * f * 1.8) * Math.sin(c * f * 2);
  };
  // Head space: the skull is about .8 wide, the face looks along +z, the chin is near y = -.42.
  const headField = (() => {
    const skull = ball([0, 0.05, -0.01], [0.365, 0.38, 0.36]), jaw = ball([0, -0.17, 0.05], [0.285, 0.255, 0.27]), nose = ball([0, -0.045, 0.375], [0.058, 0.05, 0.062]);
    return (x: number, y: number, z: number) => {
      const a = Math.abs(x);
      let d = blend(skull(x, y, z), jaw(x, y, z), 0.14);
      d = blend(d, ball([0.17, -0.12, 0.2], [0.125, 0.105, 0.125])(a, y, z), 0.09);
      d = blend(d, ball([0.14, 0.055, 0.285], [0.098, 0.105, 0.075])(a, y, z), 0.05);
      d = blend(d, ball([0.375, -0.015, -0.03], [0.045, 0.085, 0.06])(a, y, z), 0.03);
      d = blend(d, ball([0, -0.375, 0.14], [0.09, 0.06, 0.08])(x, y, z), 0.08);
      return blend(d, nose(x, y, z), 0.045);
    };
  })();
  /** A head of hair: a shell around the skull with the face left clear. */
  const hair = (c: Vec, r: Vec, open: Vec, openR: Vec, rough: (x: number, y: number, z: number) => number): Field => {
    const shell = ball(c, r), face = ball(open, openR);
    return (x, y, z) => { const s = shell(x, y, z); return s > 0.16 ? s - 0.06 : Math.max(s - rough(x, y, z), -face(x, y, z)); };
  };
  const strands = (n: number, k: number) => (x: number, y: number, z: number) => k * Math.sin(Math.atan2(x, z + 0.4) * n + 2.4 * Math.sin(y * 5 + x * 3)) + k * 0.5 * Math.sin(x * 31 + y * 9);
  const both = (k: number, ...f: Field[]): Field => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = k ? blend(d, f[i](x, y, z), k) : Math.min(d, f[i](x, y, z)); return d; };
  const FACE: [Vec, Vec] = [[0, -0.13, 0.36], [0.325, 0.37, 0.42]];
  type Sculpt = { f: Field; min: Vec; max: Vec; step: number };
  const cube = (f: Field, r: number, y: number, step: number, d = r): Sculpt => ({ f, min: [-r, y - r, -d], max: [r, y + r, d], step });
  const SCULPTS = (): Record<string, Sculpt> => ({
    head: { f: headField, min: [-0.46, -0.48, -0.42], max: [0.46, 0.48, 0.48], step: 0.0175 },
    quiff: cube(both(0.08, hair([0, 0.1, -0.04], [0.4, 0.4, 0.39], ...FACE, strands(17, 0.008)), (x, y, z) => { const w = x + 0.08 * Math.sin(y * 5); const d = ball([0.05, 0.42, 0.14], [0.33, 0.135, 0.26])(w, y - x * 0.16, z); return d - 0.016 * Math.sin(x * 26 + z * 12); }), 0.66, 0.14, 0.023),
    afro: cube(hair([0, 0.17, -0.07], [0.56, 0.53, 0.51], [0, -0.16, 0.42], [0.34, 0.41, 0.5], (x, y, z) => 0.036 * lumps(x, y, z, 25)), 0.68, 0.14, 0.0225),
    short: cube(hair([0, 0.06, -0.05], [0.395, 0.39, 0.385], [0, -0.1, 0.36], [0.335, 0.35, 0.43], strands(24, 0.003)), 0.5, 0.05, 0.021),
    bucket: cube((x, y, z) => { const r = Math.hypot(x, z + 0.02), top = 0.54, side = 0.365 + (top - y) * 0.13; const crown = Math.max(r - side, y - top, 0.28 - y) * 0.95; const brim = Math.max(Math.abs(y - 0.29 + (r - 0.4) * 0.5) - 0.026, r - 0.62, 0.34 - r); return blend(crown, brim, 0.05) - 0.012; }, 0.72, 0.32, 0.0205),
    beanie: cube((x, y, z) => { const dome = Math.max(ball([0, 0.16, -0.03], [0.415, 0.4, 0.405])(x, y, z), 0.16 - y + z * 0.12); const a = Math.atan2(x, z + 0.03); const r = Math.hypot(x, z + 0.03); const roll = Math.hypot(Math.max(0, Math.abs(y - 0.19 - z * 0.12) - 0.045), r - 0.405) - 0.035; return Math.min(dome - 0.007 * Math.sin(a * 34), roll - 0.007 * Math.sin(a * 40)); }, 0.6, 0.3, 0.02),
    beard: cube((x, y, z) => { const d = ball([0, -0.2, 0.07], [0.315, 0.32, 0.305])(x, y, z) - 0.013 * lumps(x, y, z, 30); const mouth = ball([0, -0.22, 0.4], [0.16, 0.125, 0.17])(x, y, z); const up = y + 0.115 - 0.75 * Math.max(0, Math.abs(x) - 0.16) + (z < 0.05 ? (0.05 - z) * 0.4 : 0); const lip = ball([0, -0.105, 0.345], [0.13, 0.036, 0.075])(x, y, z); return blend(Math.max(d, -mouth, up), lip, 0.03); }, 0.5, -0.2, 0.0195),
    flat: cube(hair([0, 0.115, -0.05], [0.4, 0.4, 0.39], [0, -0.155, 0.34], [0.36, 0.4, 0.42], (x, y, z) => strands(20, 0.009)(x, y, z) + 0.06 * ramp(0.26, 0.44, y) * (1 + 0.45 * Math.sin(x * 27 + z * 6)) * (0.6 + z)), 0.58, 0.12, 0.022),
    curls: cube(hair([0, 0.14, -0.08], [0.5, 0.47, 0.46], [0, -0.14, 0.4], [0.33, 0.39, 0.47], (x, y, z) => 0.042 * lumps(x, y, z, 21)), 0.62, 0.12, 0.0215),
    bob: cube(both(0.05, hair([0, 0.03, -0.06], [0.45, 0.46, 0.43], [0, -0.17, 0.42], [0.31, 0.4, 0.47], strands(26, 0.006)), (x, y, z) => Math.max(ball([0.35, -0.22, 0.02], [0.13, 0.27, 0.2])(Math.abs(x), y, z), -0.44 - y)), 0.62, 0, 0.022),
    band: cube((x, y, z) => { const t = y * 0.86 - z * 0.5 - 0.27; return Math.max(ball([0, 0.03, -0.06], [0.47, 0.48, 0.45])(x, y, z), Math.abs(t) - 0.042, -y); }, 0.6, 0.12, 0.02),
    kid: cube(hair([0, 0.15, -0.06], [0.47, 0.42, 0.44], [0, -0.13, 0.39], [0.33, 0.38, 0.45], (x, y, z) => 0.044 * lumps(x, y, z, 19)), 0.58, 0.12, 0.021),
    cap: cube((x, y, z) => { const dome = Math.max(ball([0, 0.17, -0.03], [0.41, 0.37, 0.405])(x, y, z), 0.18 - y); const peak = Math.max(ball([0, 0.235, 0.35], [0.31, 0.05, 0.33])(x, y + (z - 0.35) * 0.18 + x * x * 0.5, z), 0.22 - z); return Math.min(blend(dome, peak, 0.03), ball([0, 0.54, -0.03], [0.035, 0.02, 0.035])(x, y, z)); }, 0.74, 0.2, 0.023),
    long: cube(both(0.07, hair([0, 0.08, -0.05], [0.42, 0.42, 0.41], [0.03, -0.17, 0.39], [0.3, 0.42, 0.44], strands(22, 0.007)), (x, y, z) => { const s = strands(22, 0.008)(x, y, z); return cone([0.33, 0, -0.06], [0.37, -0.58, 0.05], 0.12, 0.075)(Math.abs(x), y, z) - s; }, (x, y, z) => cone([0, 0, -0.26], [0, -0.55, -0.24], 0.27, 0.2)(x, y, z) - strands(22, 0.008)(x, y, z)), 0.74, -0.12, 0.025),
    buns: cube(both(0.03, hair([0, 0.08, -0.05], [0.4, 0.395, 0.39], [0, -0.13, 0.37], [0.33, 0.37, 0.43], strands(28, 0.005)), (x, y, z) => ball([0.27, 0.44, -0.06], [0.165, 0.155, 0.16])(Math.abs(x), y, z) - 0.008 * Math.sin(y * 48 + Math.abs(x) * 30)), 0.66, 0.16, 0.022),
    glasses: { f: (x, y, z) => { const a = Math.abs(x); const bow = 0.425 - a * a * 1.15; const ring = Math.hypot(Math.hypot(a - 0.148, y - 0.05) - 0.122, z - bow) - 0.0135; const bridge = Math.hypot(Math.max(a - 0.03, 0), y - 0.065, z - 0.425) - 0.012; return Math.min(ring, bridge, cone([0.262, 0.065, 0.335], [0.385, 0.05, -0.02], 0.012, 0.012)(a, y, z)); }, min: [-0.44, -0.12, -0.08], max: [0.44, 0.22, 0.48], step: 0.0115 },
    heart: cube((x, y, z) => {
      const k = 0.82, a = Math.abs(x) / k, b = y / k + 0.52;
      const flat = b + a > 1 ? Math.hypot(a - 0.25, b - 0.75) - Math.SQRT2 / 4 : Math.sqrt(Math.min(a * a + (b - 1) ** 2, (a - 0.5 * Math.max(a + b, 0)) ** 2 + (b - 0.5 * Math.max(a + b, 0)) ** 2)) * Math.sign(a - b);
      return Math.hypot(Math.max(flat * k + 0.1, 0), z) - 0.115;
    }, 0.6, 0, 0.026, 0.2),
    pupHead: cube((x, y, z) => { const a = Math.abs(x); let d = ball([0, 0.02, 0], [0.3, 0.28, 0.28])(x, y, z); d = blend(d, ball([0, -0.075, 0.26], [0.15, 0.115, 0.17])(x, y, z), 0.09); d = blend(d, ball([0.075, -0.09, 0.335], [0.075, 0.065, 0.07])(a, y, z), 0.03); const tuft = ball([0, 0.27, 0.03], [0.17, 0.12, 0.16])(x, y, z); d = blend(d, tuft, 0.06); return d - 0.02 * lumps(x, y, z, 24) * ramp(0.34, 0.12, z); }, 0.5, 0.02, 0.0215),
    pupBody: cube((x, y, z) => blend(ball([0, 0.12, 0.0], [0.28, 0.36, 0.25])(x, y, z), ball([0, -0.2, -0.02], [0.3, 0.27, 0.28])(x, y, z), 0.12) - 0.026 * lumps(x, y, z, 19), 0.56, 0, 0.025),
  });
  let slice = performance.now();
  const turnstile = new MessageChannel();
  /** Hands the page back to the browser once this slice of work has run long enough. */
  const breathe = async () => {
    if (performance.now() - slice < 10) return;
    await new Promise((r) => { turnstile.port1.onmessage = r; turnstile.port2.postMessage(0); });
    slice = performance.now();
  };
  const bake = async (p: Sculpt): Promise<CrowdMesh> => {
    const { f, min } = p;
    const h = p.step * (window.matchMedia("(pointer: coarse)").matches ? 1.25 : 1); // lighter on phones
    const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((p.max[i] - min[i]) / h) + 2);
    const v = new Float32Array(nx * ny * nz).fill(1);
    const B = 5;
    const near = B * h * 0.5 * 1.7321 * 1.4 + 0.07;
    for (let k = 0; k < nz; k += B) {
      await breathe();
      for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
        const c = f(min[0] + (i + B / 2) * h, min[1] + (j + B / 2) * h, min[2] + (k + B / 2) * h);
        const skip = Math.abs(c) > near;
        for (let c2 = k; c2 < Math.min(k + B, nz); c2++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) v[a + nx * (b + ny * c2)] = skip ? c : f(min[0] + a * h, min[1] + b * h, min[2] + c2 * h);
      }
    }
    const slot = new Int32Array(nx * ny * nz).fill(-1);
    const out: number[] = [];
    const index: number[] = [];
    const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    let count = 0;
    for (let k = 0; k < nz - 1; k++) {
      await breathe();
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const c0 = i + nx * (j + ny * k);
        let bits = 0;
        for (let c = 0; c < 8; c++) if (v[c0 + corner[c]] < 0) bits |= 1 << c;
        if (bits === 0 || bits === 255) continue;
        let x = 0, y = 0, z = 0, m = 0;
        for (const [a, b] of edges) {
          if (((bits >> a) & 1) === ((bits >> b) & 1)) continue;
          const va = v[c0 + corner[a]], t = va / (va - v[c0 + corner[b]]);
          x += (a & 1) + ((b & 1) - (a & 1)) * t;
          y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
          m++;
        }
        let q: Vec = [min[0] + (i + x / m) * h, min[1] + (j + y / m) * h, min[2] + (k + z / m) * h];
        const e = h * 0.6;
        const g = unit([f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e)]);
        q = add(q, g, clamp(-f(q[0], q[1], q[2]), -h * 0.4, h * 0.4));
        out.push(...q, ...g);
        slot[c0] = count++;
      }
    }
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c); };
    const Y = nx, Z = nx * ny;
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const c = i + nx * (j + ny * k), s = v[c] < 0;
      if (s !== v[c + 1] < 0) quad(slot[c - Y - Z], slot[c - Z], slot[c - Y], slot[c], !s);
      if (s !== v[c + Y] < 0) quad(slot[c - 1 - Z], slot[c - 1], slot[c - Z], slot[c], !s);
      if (s !== v[c + Z] < 0) quad(slot[c - 1 - Y], slot[c - Y], slot[c - 1], slot[c], !s);
    }
    return { data: new Float32Array(out), index: new Uint32Array(index) };
  };

  /* ---------- the cast ---------- */
  // Hands are given in chest space: x outward from the middle, y up from the shoulders, z forward.
  type Hand = { p: Vec; f: Vec; n: Vec; c: number[]; s: number; e: Vec };
  type Look = { smile: number; open: number; round: number; blink: number; wink: number; brow: number; blush: number; happy: number; gx: number; gy: number };
  type Pose = { hands: [Hand, Hand]; x: number; y: number; duck: number; lean: number; bow: number; turn: number; hip: number; yaw: number; nod: number; tilt: number; look: Look; feet: number };
  // Finger curls: thumb, index, middle, ring, little.
  const OPEN = [0.05, 0.06, 0.03, 0.06, 0.1], FIST = [0.95, 1.25, 1.28, 1.28, 1.25], POINT = [0.8, 0.0, 1.25, 1.28, 1.25], PEACE = [1, 0.02, 0.02, 1.28, 1.25], SOFT = [0.25, 0.3, 0.36, 0.42, 0.48];
  const hand = (p: Vec, f: Vec, n: Vec, c = SOFT, s = 0.12, e: Vec = [0.7, -0.6, -0.4]): Hand => ({ p, f, n, c, s, e });
  const HANG = hand([0.17, -1.08, 0.08], [0.05, -1, 0.12], [-1, 0, 0.1], SOFT, 0.06, [0.6, 0, -0.8]);
  const HIP = hand([0.02, -0.68, 0.17], [-0.75, -0.55, 0.35], [-0.3, 0.3, -0.9], SOFT, 0.1, [1, -0.1, -0.35]);
  const UP = hand([0.16, 1.2, 0.1], [0.04, 1, 0.02], [0, 0, 1], OPEN, 0.22, [1, 0.1, -0.25]);
  const POINTING = hand([0.24, 1.02, 0.14], [-0.05, 1, 0.1], [-0.4, 0, 1], POINT, 0.06, [1, -0.1, -0.2]);
  const WAVE = hand([0.42, 0.72, 0.2], [0.12, 1, 0.05], [0, 0, 1], OPEN, 0.26, [0.9, -0.6, -0.2]);
  const PUMP = hand([0.2, 0.5, 0.24], [0, 1, 0.1], [-0.5, 0, 1], FIST, 0.02, [1, -0.6, 0]);
  const CROSS = hand([-0.36, -0.42, 0.42], [-0.9, 0.25, 0.1], [0, 0, -1], SOFT, 0.05, [0.8, -0.7, 0.35]);
  const face = (l: Partial<Look> = {}): Look => ({ smile: 0.8, open: 0.25, round: 0, blink: 0, wink: 0, brow: 0.1, blush: 0.25, happy: 0.1, gx: 0, gy: 0, ...l });
  const stand = (p: Partial<Pose> & { hands: [Hand, Hand] }): Pose => ({ x: 0, y: 0, duck: 0, lean: 0, bow: 0, turn: 0, hip: 0, yaw: 0, nod: 0, tilt: 0, feet: 0, look: face(), ...p });

  type Person = {
    name: string; does: string; x: number; z: number; size: number; wide: number; belly: number; skin: string; hair: string; eyes: string; mop: string[]; hat?: [string, string]; beard?: string; glasses?: string;
    dress: number; style: number; top: string; under: string; trim: string; legs: string; bare: boolean; sleeve: number; cuff: string; fx: number; fy: number; lash: number; rest: Pose; act: (t: number) => Pose;
  };
  const sin = Math.sin, PI = Math.PI;
  const CAST: Person[] = [
    {
      name: "Theo", does: "waves hello", x: -3.84, z: -0.5, size: 1.08, wide: 1.02, belly: 0, skin: "#e9ad86", hair: "#6b3a22", eyes: "#4c7a4a", mop: ["quiff"], glasses: "#2a2430", dress: 0, style: 1, top: "#b5543f", under: "#2f9e78", trim: "#f0dcc0", legs: "#2f5f8f", bare: false, sleeve: 0.98, cuff: "#b5543f", fx: 0.95, fy: 1.06, lash: 0,
      rest: stand({ hands: [POINTING, HANG], tilt: 0.06, look: face({ open: 0.5 }) }),
      act: (t) => { const w = sin(t * 11); return stand({ hands: [hand([0.44 + 0.14 * w, 0.92, 0.26], [0.42 * w + 0.05, 1, 0.06], [0, 0, 1], OPEN, 0.3, [1, -0.5, -0.1]), HIP], lean: -0.09, hip: 0.05, tilt: 0.12 + 0.03 * w, yaw: 0.05, y: 0.02 * Math.abs(w), look: face({ smile: 1, open: 0.85, brow: 0.75, happy: 0.3 }) }); },
    },
    {
      name: "Nia", does: "twirls", x: -2.78, z: -0.2, size: 1.0, wide: 0.86, belly: 0, skin: "#f0b48f", hair: "#d9731f", eyes: "#5b8f56", mop: ["afro"], glasses: "#c98a2b", dress: 1, style: 2, top: "#ee4f7b", under: "#fff3ea", trim: "#c93560", legs: "#f0b48f", bare: true, sleeve: 0.2, cuff: "#fff3ea", fx: 0.94, fy: 1, lash: 1,
      rest: stand({ hands: [CROSS, { ...CROSS, p: [-0.34, -0.36, 0.36], f: [-0.9, 0.1, 0.15] }], tilt: -0.1, hip: 0.05, look: face({ open: 0.4 }) }),
      act: (t) => { const s = sin(t * 5.2); return stand({ hands: [hand([0.62, -0.1 + 0.08 * s, 0.05], [0.85, 0.35, 0], [0, -0.6, 1], OPEN, 0.18, [0.4, -0.9, -0.2]), hand([-0.1, 1.18, 0.08], [-0.5, 0.85, 0], [0, 0.2, 1], SOFT, 0.14, [1, 0.1, 0])], y: 0.07 + 0.03 * s, tilt: 0.1, look: face({ smile: 1, open: 0.6, happy: 0.9, blink: 1, blush: 0.55, brow: 0.4 }) }); },
    },
    {
      name: "Marco", does: "tips his hat", x: -1.74, z: -0.55, size: 1.08, wide: 1.0, belly: 0.12, skin: "#d99a6c", hair: "#3a2418", eyes: "#5a3a22", mop: ["short"], hat: ["bucket", "#f7ead2"], dress: 0, style: 3, top: "#4c75a3", under: "#f5d37b", trim: "#e8b23c", legs: "#4c75a3", bare: false, sleeve: 0.4, cuff: "#f5d37b", fx: 1, fy: 1.02, lash: 0,
      rest: stand({ hands: [{ ...HANG }, WAVE], tilt: 0.04, look: face({ open: 0.55 }) }),
      act: (t) => { const k = smooth(t / 0.55), b = sin(Math.max(0, t - 0.55) * 2.4); return stand({ hands: [hand([0.12, 0.3 + 0.5 * k, 0.42 - 0.06 * k], [-0.6, 0.55, 0.1], [-0.5, -0.5, -0.6], [0.5, 0.45, 0.5, 0.55, 0.6], 0.08, [1, -0.2, 0.1]), hand([-0.2, -0.45, 0.4], [-0.9, 0.2, 0], [0, 0, -1], SOFT, 0.05, [0.8, -0.8, 0.2])], bow: 0.16 + 0.12 * b, nod: 0.1 + 0.06 * b, tilt: 0.1, look: face({ smile: 1, open: 0.15, happy: 0.45, brow: 0.6 }) }); },
    },
    {
      name: "Omar", does: "laughs out loud", x: -0.7, z: -0.3, size: 1.12, wide: 1.08, belly: 0.1, skin: "#8d5a3b", hair: "#22160f", eyes: "#3a2416", mop: [], hat: ["beanie", "#d9654a"], beard: "#22160f", dress: 0, style: 7, top: "#e8edf2", under: "#b9c6d2", trim: "#ffffff", legs: "#3f7d8c", bare: false, sleeve: 0.98, cuff: "#e8edf2", fx: 0.98, fy: 1.04, lash: 0,
      rest: stand({ hands: [hand([-0.02, -0.4, 0.44], [-0.4, 0.9, 0.1], [-0.6, 0, 0.6], [0.0, 1.25, 1.28, 1.28, 1.25], 0.04, [0.8, -0.8, -0.2]), HANG], look: face({ open: 0.45 }) }),
      act: (t) => { const h = Math.abs(sin(t * 9.5)), s = sin(t * 2.1); return stand({ hands: [hand([-0.16, -0.6, 0.45], [-0.95, 0.1, 0], [0, 0.1, -1], SOFT, 0.1, [0.9, -0.6, -0.1]), hand([-0.24, -0.46 + 0.03 * h, 0.43], [-0.95, 0.15, 0], [0, 0.1, -1], SOFT, 0.1, [0.9, -0.7, -0.1])], bow: -0.17 + 0.06 * s + 0.03 * h, y: 0.035 * h, nod: -0.26 + 0.07 * h, tilt: 0.1 * s, look: face({ smile: 1, open: 1, happy: 1, blink: 1, brow: 0.7, blush: 0.4 }) }); },
    },
    {
      name: "Bruno", does: "flexes", x: 0.52, z: -0.2, size: 1.17, wide: 1.26, belly: 0.16, skin: "#f0b894", hair: "#1d1a22", eyes: "#3f6a8f", mop: ["flat"], glasses: "#2b2b33", dress: 0, style: 4, top: "#7aa63c", under: "#7aa63c", trim: "#5b8429", legs: "#5a4a86", bare: false, sleeve: 0.42, cuff: "#7aa63c", fx: 1.06, fy: 1.05, lash: 0,
      rest: stand({ hands: [{ ...POINTING, p: [0.02, 1.08, 0.12] }, HIP], look: face({ smile: 0.6, open: 0.05, brow: 0.3 }) }),
      act: (t) => { const p = 0.5 + 0.5 * sin(t * 4.6); return stand({ hands: [hand([0.36 - 0.07 * p, 0.46 + 0.05 * p, 0.2], [-0.5, 0.8, 0.05], [-0.8, -0.5, 0.1], FIST, 0.02, [1, 0.12, -0.1]), hand([0.36 - 0.07 * p, 0.46 + 0.05 * p, 0.2], [-0.5, 0.8, 0.05], [-0.8, -0.5, 0.1], FIST, 0.02, [1, 0.12, -0.1])], y: 0.03 * p, turn: 0.22 * sin(t * 1.5), yaw: 0.35 * sin(t * 1.5 + 0.3), nod: -0.08, look: face({ smile: 0.75, open: 0, wink: 0, brow: -0.25 + 0.9 * p, happy: 0.35 }) }); },
    },
    {
      name: "Rosa", does: "dances", x: 1.7, z: -0.5, size: 1.05, wide: 0.92, belly: 0.03, skin: "#c98256", hair: "#4a2415", eyes: "#4a2f1c", mop: ["curls"], dress: 0, style: 0, top: "#f2672e", under: "#ffd98a", trim: "#fff1dc", legs: "#8a3f6b", bare: false, sleeve: 0.4, cuff: "#f2672e", fx: 0.94, fy: 1, lash: 1,
      rest: stand({ hands: [HIP, PUMP], hip: -0.05, tilt: -0.1, look: face({ open: 0.7 }) }),
      act: (t) => { const b = t * 7.4, s = sin(b), c = sin(b * 0.5); const roll = (k: number) => hand([0.05 + 0.1 * k, -0.1 + 0.34 * k * Math.sign(1), 0.42], [-0.3, 0.8, 0.35], [-0.8, 0, 0.3], FIST, 0.02, [1, -0.7, -0.1]); return stand({ hands: [roll(s), roll(-s)], hip: 0.13 * c, lean: -0.1 * c, y: 0.045 * Math.abs(s), duck: 0.05 * Math.abs(c), turn: 0.2 * c, tilt: 0.14 * c, yaw: -0.12 * c, look: face({ smile: 1, open: 0.55, happy: 0.45, brow: 0.5 + 0.3 * s }) }); },
    },
    {
      name: "Mei", does: "makes a heart", x: 2.72, z: -0.25, size: 1.02, wide: 0.84, belly: 0, skin: "#f3c5a2", hair: "#1c1720", eyes: "#4a3424", mop: ["bob"], hat: ["band", "#ef5b4c"], dress: 1, style: 6, top: "#7cc4c0", under: "#ffd45c", trim: "#5fa9a5", legs: "#f3c5a2", bare: true, sleeve: 0.72, cuff: "#7cc4c0", fx: 0.95, fy: 0.99, lash: 1,
      rest: stand({ hands: [HANG, HIP], hip: 0.05, tilt: 0.09, look: face({ open: 0.5 }) }),
      act: (t) => { const s = sin(t * 3.2); const arc = hand([-0.13, -0.13 + 0.02 * s, 0.56], [-0.3, 0.95, 0.05], [-1, 0, 0.12], [0.0, 0.72, 0.76, 0.8, 0.84], 0.03, [1, -0.55, 0]); return stand({ hands: [arc, arc], lean: 0.1 * s, hip: -0.05 * s, tilt: 0.13 * s, y: 0.02 + 0.02 * s, look: face({ smile: 1, open: 0.2, happy: 0.95, blink: 1, blush: 0.9, brow: 0.5 }) }); },
    },
    {
      name: "Sam", does: "leaps up", x: 3.8, z: -0.5, size: 1.08, wide: 0.98, belly: 0, skin: "#a86b45", hair: "#1f1511", eyes: "#3b2618", mop: ["short"], hat: ["cap", "#f7b52c"], glasses: "#5b2f1f", dress: 0, style: 8, top: "#2f6e5a", under: "#f3efe6", trim: "#f0b53a", legs: "#33405e", bare: false, sleeve: 0.98, cuff: "#2f6e5a", fx: 0.96, fy: 1.03, lash: 0,
      rest: stand({ hands: [WAVE, HANG], tilt: -0.05, look: face({ open: 0.6 }) }),
      act: (t) => { const u = (t * 1.35) % 1; const air = Math.max(0, 4 * (u - 0.22) * (1 - u)) * 1.64; const dip = u < 0.22 ? sin((u / 0.22) * PI) : 0; return stand({ hands: [hand([0.12, 0.3 + 0.88 * clamp(air * 1.6 + 0.2 - dip, 0, 1), 0.16], [0.1, 1, 0.05], [0, 0, 1], OPEN, 0.28, [1, -0.1, -0.2]), hand([0.12, 0.3 + 0.88 * clamp(air * 1.6 + 0.2 - dip, 0, 1), 0.16], [0.1, 1, 0.05], [0, 0, 1], OPEN, 0.28, [1, -0.1, -0.2])], y: 0.62 * air, feet: 0.62 * air, duck: 0.2 * dip, nod: -0.12 * air, look: face({ smile: 1, open: 0.5 + 0.5 * air, brow: 0.3 + 0.7 * air, happy: 0.4 }) }); },
    },
    {
      name: "Pip", does: "goes shy", x: -3.28, z: 0.95, size: 0.62, wide: 0.92, belly: 0.06, skin: "#c07b52", hair: "#7a2f18", eyes: "#4a2c1a", mop: ["kid"], glasses: "#b8472f", dress: 0, style: 0, top: "#ff86b0", under: "#ffffff", trim: "#ffd1e0", legs: "#d95f8c", bare: false, sleeve: 0.4, cuff: "#ff86b0", fx: 1.07, fy: 1, lash: 0,
      rest: stand({ hands: [HANG, WAVE], look: face({ open: 0.75 }) }),
      act: (t) => { const s = sin(t * 2.2), peek = ramp(0.5, 0.9, sin(t * 1.9 - 0.6)); const cover = (k: number) => hand([-0.17, 0.5 - 0.2 * peek * k, 0.5], [-0.02, 1, -0.12], [-0.05, 0, -1], [0.3, 0.04, 0.03, 0.05, 0.08], 0.1 + 0.22 * peek, [0.8, -0.9, 0]); return stand({ hands: [cover(1), cover(0.35)], turn: 0.14 * s, lean: 0.07 * s, hip: 0.05 * s, nod: 0.16, tilt: 0.12 * s, duck: 0.05, look: face({ smile: 0.7, open: 0, blush: 1, brow: 0.55, happy: 0.35, blink: 0.75 - 0.75 * peek }) }); },
    },
    {
      name: "Leo", does: "peekaboos", x: -1.22, z: 1.0, size: 0.62, wide: 0.95, belly: 0.05, skin: "#f1bb93", hair: "#4d2c18", eyes: "#4f7f95", mop: ["short"], hat: ["cap", "#3b4a63"], dress: 0, style: 9, top: "#ffc53a", under: "#e0452f", trim: "#2f66c9", legs: "#a5302b", bare: false, sleeve: 0.4, cuff: "#ffc53a", fx: 1.08, fy: 0.99, lash: 0,
      rest: stand({ hands: [PUMP, PUMP], look: face({ open: 0.6 }) }),
      act: (t) => { const u = (t * 0.62) % 1; const low = ramp(0.02, 0.16, u) * (1 - ramp(0.42, 0.52, u)); const pop = ramp(0.42, 0.52, u) * (1 - ramp(0.86, 1, u)); return stand({ hands: [hand([0.18, 0.05 + 0.5 * pop, 0.3], [0.15, 1, 0], [0, 0, 1], OPEN, 0.3, [1, -0.7, 0]), hand([0.18, 0.05 + 0.5 * pop, 0.3], [0.15, 1, 0], [0, 0, 1], OPEN, 0.3, [1, -0.7, 0])], y: -1.75 * low + 0.12 * pop, tilt: 0.16 * pop * sin(t * 9), look: face({ smile: 1, open: 0.2 + 0.8 * pop, brow: 0.2 + 0.8 * pop, happy: 0.3 }) }); },
    },
    {
      name: "June", does: "winks", x: 1.12, z: 0.95, size: 0.74, wide: 0.86, belly: 0, skin: "#f4c3a0", hair: "#9a4a22", eyes: "#3f8f77", mop: ["long"], dress: 0, style: 5, top: "#fff6ea", under: "#fff6ea", trim: "#e0574a", legs: "#6fa3d8", bare: false, sleeve: 0.42, cuff: "#fff6ea", fx: 0.94, fy: 1, lash: 1,
      rest: stand({ hands: [HIP, HANG], hip: 0.06, tilt: 0.1, look: face({ open: 0.3 }) }),
      act: (t) => { const w = ramp(0.1, 0.3, (t * 0.75) % 1) * (1 - ramp(0.7, 0.85, (t * 0.75) % 1)); return stand({ hands: [hand([0.25, 0.14, 0.42], [-0.1, 1, 0.05], [0.1, 0, 1], PEACE, 0.42, [0.9, -0.9, 0]), HIP], hip: 0.09, lean: -0.08, tilt: 0.17 + 0.03 * sin(t * 4), look: face({ smile: 1, open: 0.12, wink: w, brow: 0.35, happy: 0.25, blush: 0.5 }) }); },
    },
    {
      name: "Walt", does: "gasps", x: 2.22, z: 1.0, size: 0.7, wide: 1.06, belly: 0.2, skin: "#efb08a", hair: "#f1eee8", eyes: "#4a7196", mop: ["short"], beard: "#f1eee8", glasses: "#8c6a3f", dress: 0, style: 10, top: "#c8452f", under: "#f6efe2", trim: "#f6c04a", legs: "#a78358", bare: false, sleeve: 0.98, cuff: "#c8452f", fx: 1.06, fy: 0.98, lash: 0,
      rest: stand({ hands: [CROSS, { ...CROSS, p: [-0.34, -0.36, 0.36], f: [-0.9, 0.1, 0.15] }], look: face({ open: 0.2 }) }),
      act: (t) => { const j = Math.exp(-t * 5) * sin(t * 30), s = sin(t * 2.6); const cheek = hand([-0.04, 0.27, 0.26], [-0.12, 1, -0.1], [-1, 0, -0.35], [0.2, 0.06, 0.05, 0.08, 0.12], 0.14, [1, -0.8, 0.1]); return stand({ hands: [cheek, cheek], bow: -0.12 + 0.03 * s, y: 0.06 * Math.abs(j), nod: -0.06, tilt: 0.09 * s, look: face({ smile: 0, open: 0.75, round: 1, brow: 1.15, blush: 0.4, happy: 0 }) }); },
    },
    {
      name: "Zoe", does: "claps along", x: 3.26, z: 1.0, size: 0.58, wide: 0.88, belly: 0.04, skin: "#8f5836", hair: "#1c1210", eyes: "#3a2114", mop: ["buns"], dress: 1, style: 5, top: "#f7f3ff", under: "#f7f3ff", trim: "#4b55c4", legs: "#8f5836", bare: true, sleeve: 0.34, cuff: "#4b55c4", fx: 1.06, fy: 1, lash: 1,
      rest: stand({ hands: [UP, HANG], tilt: 0.07, look: face({ open: 0.6 }) }),
      act: (t) => { const c = Math.abs(sin(t * 8)); const palm = hand([-0.36 + 0.26 * c, 0.02, 0.52], [-0.1, 0.9, 0.4], [-1, 0, 0], OPEN, 0.1, [1, -0.6, 0]); return stand({ hands: [palm, palm], y: 0.07 * c, tilt: 0.14 * sin(t * 4), hip: 0.05 * sin(t * 4), look: face({ smile: 1, open: 0.8, happy: 0.45, blush: 0.6, brow: 0.6 }) }); },
    },
  ];
  const DOG = CAST.length;
  const DOG_X = -0.08, DOG_Z = 1.1;

  /* ---------- body shapes ---------- */
  // Torso space: 0 at the hips, 1 at the shoulders' height above them (scaled by TORSO).
  const TORSO = 0.92;
  const torsoMesh = (p: Person): CrowdMesh => {
    const w = p.wide, b = p.belly;
    const rows: number[][] = p.dress
      ? [[-0.92, 0.66 * w + 0.06, 0.58], [-0.6, 0.56 * w + 0.05, 0.49], [-0.25, 0.44 * w + 0.03, 0.37], [0.1, 0.325 * w, 0.255], [0.3, 0.29 * w, 0.225], [0.55, 0.345 * w, 0.26], [0.75, 0.385 * w, 0.25], [0.88, 0.39 * w, 0.205], [0.955, 0.28 * w, 0.16], [1.0, 0.15, 0.13]]
      : [[-0.2, 0.355 * w + b * 0.4, 0.27 + b * 0.5], [0.02, 0.365 * w + b * 0.55, 0.285 + b * 0.8], [0.28, 0.365 * w + b * 0.5, 0.285 + b * 0.8], [0.52, 0.39 * w + b * 0.2, 0.285 + b * 0.35], [0.75, 0.43 * w, 0.27], [0.88, 0.43 * w, 0.22], [0.955, 0.31 * w, 0.17], [1.0, 0.155, 0.135]];
    const curve = (t: number) => {
      const f = clamp(t, 0, 0.9999) * (rows.length - 1), i = Math.floor(f), k = f - i;
      const [a, c, d, e] = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(rows.length - 1, i + 2)]];
      return c.map((_, q) => 0.5 * (2 * c[q] + (d[q] - a[q]) * k + (2 * a[q] - 5 * c[q] + 4 * d[q] - e[q]) * k * k + (3 * c[q] - a[q] - 3 * d[q] + e[q]) * k * k * k));
    };
    const point = (s: number, t: number): Vec => {
      const [y, hw, hd] = curve(t);
      const a = s * PI * 2, c = Math.cos(a), n = sin(a);
      const pleat = p.dress ? 1 + 0.055 * sin(a * 13) * ramp(0.05, -0.7, y) : 1 + 0.014 * sin(a * 3 + y * 16) * ramp(0.35, 0.05, y);
      const bust = p.lash && y > 0.45 && y < 0.85 && n > 0 ? 0.045 * n * sin(((y - 0.45) / 0.4) * PI) : 0;
      return [hw * pleat * Math.sign(c) * Math.abs(c) ** 0.88, y * TORSO, (hd * n + bust) * pleat];
    };
    const nu = 72, nv = 44, data: number[] = [], index: number[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const s = i / nu, t = j / nv, e = 0.004;
      const q = point(s, t), du = sub(point(s + e, t), point(s - e, t)), dv = sub(point(s, Math.min(1, t + e)), point(s, Math.max(0, t - e)));
      const n = unit(cross(dv, du));
      data.push(...q, ...n);
      if (i < nu && j < nv) { const k = j * (nu + 1) + i; index.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); }
    }
    return { data: new Float32Array(data), index: new Uint32Array(index) };
  };

  /* ---------- shaders ---------- */
  const HEAD = "#version 300 es\nprecision highp float;\nprecision highp sampler2DShadow;\n";
  const LIT = `
uniform vec3 eye; uniform mat4 sun; uniform sampler2DShadow shade; uniform vec3 room;
const vec3 KEY = vec3(-.42, .62, .66);
float seen(vec3 w, vec3 n) {
  vec4 q = sun * vec4(w + n * .035, 1.); vec3 p = q.xyz * .5 + .5;
  if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) return 1.;
  float s = 0., e = 1.7 / float(textureSize(shade, 0).x);
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += texture(shade, vec3(p.xy + vec2(i, j) * e, p.z - .0016));
  return s / 9.;
}
// look: 0 cloth, 1 skin, 2 hair, 3 glossy, 4 knit
vec3 finish(vec3 base, vec3 n, vec3 w, float look, float ao) {
  vec3 v = normalize(eye - w), l = normalize(KEY), h = normalize(l + v);
  float s = seen(w, n), d = dot(n, l), up = n.y * .5 + .5, rim = pow(1. - clamp(dot(n, v), 0., 1.), 3.);
  float key = smoothstep(-.25, 1., d) * mix(.42, 1., s);
  vec3 sky = mix(room * .55 + .16, vec3(.60, .60, .64), up);
  vec3 c = base * (sky * .72 * ao + vec3(1.06, 1.0, .92) * .82 * key);
  if (look > .5 && look < 1.5) {
    c = base * (sky * .62 * ao + vec3(1.02, .95, .86) * .74 * key);
    c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.22);
    c += base * vec3(.42, .10, .05) * (1. - key) * .32 * ao;
    c += .11 * pow(clamp(dot(n, h), 0., 1.), 16.) * s + base * vec3(1., .7, .55) * rim * .34;
  } else if (look > 1.5 && look < 2.5) c += (base * .8 + .05) * pow(clamp(dot(n, h), 0., 1.), 12.) * .5 * s + base * rim * .7;
  else if (look > 2.5 && look < 3.5) c += .5 * pow(clamp(dot(n, h), 0., 1.), 50.) * s + .16 * rim;
  else c += (base * .55 + .05) * rim * .55;
  c = c / (1. + max(vec3(0.), c - .82) * .55);
  return pow(clamp(c, 0., 1.), vec3(.95));
}
`;
  // Arms, legs and fingers: a tube along a bent line, many at a time.
  const TUBE_VERT = HEAD + `
layout(location=0) in vec2 at;
layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec4 c; layout(location=4) in vec4 n; layout(location=5) in vec4 col; layout(location=6) in vec4 span;
uniform mat4 camera; out vec3 vN; out vec3 vW; out vec3 vC; flat out float vL; out float vT;
vec3 line(float t) { return t < .5 ? mix(a.xyz, b.xyz, t * 2.) : mix(b.xyz, c.xyz, t * 2. - 1.); }
void main() {
  float u = at.x, end = 0.;
  if (u < .1) { end = u / .1 - 1.; u = 0.; } else if (u > .9) { end = (u - .9) / .1; u = 1.; } else u = (u - .1) / .8;
  float t = mix(span.x, span.y, u), k = span.z;
  vec3 p, d;
  if (abs(t - .5) < k) { float s = (t - .5 + k) / (2. * k); vec3 A = line(.5 - k), C = line(.5 + k); p = mix(mix(A, b.xyz, s), mix(b.xyz, C, s), s); d = mix(b.xyz - A, C - b.xyz, s); }
  else { p = line(t); d = t < .5 ? b.xyz - a.xyz : c.xyz - b.xyz; }
  d = normalize(d + vec3(1e-5));
  float r = t < .5 ? mix(a.w, b.w, smoothstep(0., 1., t * 2.)) : mix(b.w, c.w, smoothstep(0., 1., t * 2. - 1.));
  r *= 1. + span.w * (.5 + .5 * sin(t * 62.)) * .06;
  vec3 x = normalize(n.xyz - d * dot(n.xyz, d)), y = cross(d, x);
  vec3 o = x * cos(at.y) + y * sin(at.y);
  float q = sqrt(max(0., 1. - end * end));
  vN = normalize(o * q + d * end); vC = col.rgb; vL = col.a; vT = t;
  vW = p + o * r * q + d * r * end * n.w;
  gl_Position = camera * vec4(vW, 1.);
}`;
  const PLAIN_FRAG = HEAD + LIT + `
in vec3 vN; in vec3 vW; in vec3 vC; flat in float vL; in float vT; out vec4 color;
void main() { color = vec4(finish(vC, normalize(vN), vW, vL, 1.), 1.); }`;
  // Palms, eyes of the dog, noses, shoes: stretched balls, many at a time.
  const BLOB_VERT = HEAD + `
layout(location=0) in vec3 at;
layout(location=1) in vec4 m0; layout(location=2) in vec4 m1; layout(location=3) in vec4 m2; layout(location=4) in vec4 col;
uniform mat4 camera; out vec3 vN; out vec3 vW; out vec3 vC; flat out float vL; out float vT;
void main() {
  mat3 m = mat3(m0.xyz, m1.xyz, m2.xyz); vec3 k = vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
  vW = m * at + vec3(m0.w, m1.w, m2.w); vN = normalize(m * (at / k)); vC = col.rgb; vL = col.a; vT = 0.;
  gl_Position = camera * vec4(vW, 1.);
}`;
  // Hair, hats, glasses, the dog: one sculpted mesh with one colour.
  const SOLID_VERT = HEAD + `
layout(location=0) in vec3 at; layout(location=1) in vec3 no; uniform mat4 camera; uniform mat4 m; out vec3 vN; out vec3 vW; out vec3 vP;
void main() { vP = at; vW = (m * vec4(at, 1.)).xyz; mat3 r = mat3(m); vec3 k = vec3(dot(r[0], r[0]), dot(r[1], r[1]), dot(r[2], r[2])); vN = normalize(r * (no / k)); gl_Position = camera * vec4(vW, 1.); }`;
  const SOLID_FRAG = HEAD + LIT + `
in vec3 vN; in vec3 vW; in vec3 vP; uniform vec3 tint; uniform float look; uniform vec3 trim; uniform float band; out vec4 color;
void main() {
  vec3 c = tint;
  if (band > .5 && band < 1.5) c = mix(c, trim, smoothstep(.006, .0, abs(vP.y - .33) - .024) * step(length(vP.xz), .5)); // ribbon of a hat
  if (band > 1.5) c = mix(c, trim, smoothstep(.012, .0, abs(vP.y - .33 - vP.z * .1) - .02) + smoothstep(.012, .0, abs(vP.y - .42 - vP.z * .1) - .012)); // beanie stripes
  color = vec4(finish(c, normalize(vN), vW, look, smoothstep(-.75, .25, vP.y) * .3 + .7), 1.);
}`;
  // Heads share one mesh; the face is drawn on it, so it stays crisp and can change freely.
  const FACE_FRAG = HEAD + LIT + `
in vec3 vN; in vec3 vW; in vec3 vP; out vec4 color;
uniform vec3 skin; uniform vec3 iris; uniform vec3 browC; uniform vec4 mood; uniform vec4 lids; uniform vec4 gaze; uniform vec2 fine; // mood: smile, open, round, brow; lids: left, right, happy, blush; gaze: x, y, lash, beard
float aa(float d) { float w = fwidth(d); return 1. - smoothstep(-w * .6, w * .6, d); }
void main() {
  vec3 n = normalize(vN), c = skin; vec2 p = vP.xy; float front = smoothstep(.02, .12, vP.z);
  c = mix(c, c * vec3(1.05, .72, .66), .28 * smoothstep(.10, .0, length((p - vec2(0., -.045)) * vec2(1., 1.1)) - .02) * front);
  vec2 k = vec2(abs(p.x), p.y);
  c = mix(c, mix(c, vec3(.98, .30, .30), .62), lids.w * .55 * smoothstep(.115, .0, length((k - vec2(.225, -.095)) * vec2(.85, 1.15))) * front);
  c = mix(c, c * vec3(.92, .72, .68), smoothstep(.36, .39, abs(vP.x)) * smoothstep(.055, .0, length(vec2(vP.y + .015, vP.z + .03)) - .02) * .6);
  float gloss = 0.;
  if (vP.z > 0.) {
    // eyes
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? -1. : 1.;
      vec2 e = p - vec2(s * .142, .052); float shut = i == 0 ? lids.x : lids.y;
      vec2 r = vec2(.083, .098); float up = 1. - shut, low = 1. - lids.z * .55 - shut * .25;
      float arch = sqrt(max(0., 1. - e.x * e.x / (r.x * r.x)));
      float smileLid = mix(-.16, .30, smoothstep(.5, .8, lids.z));
      float top = r.y * arch * mix(smileLid, 1., up), bottom = -r.y * arch * mix(.24, 1., low * up);
      float d = max(max(e.y - top, bottom - e.y), abs(e.x) - r.x);
      float in_ = aa(d) * smoothstep(.02, .10, up);
      vec2 g = e - vec2(gaze.x * .034, gaze.y * .032 - .002);
      float R = length(g);
      vec3 ball = mix(vec3(.80, .82, .86), vec3(1.), smoothstep(.10, .0, length(e - vec2(0., -.02)))) ;
      ball *= 1. - .30 * smoothstep(.045, .0, top - e.y);
      vec3 ring = mix(iris * .55, iris * 1.35, smoothstep(.030, -.040, g.y)) * (.86 + .14 * sin(atan(g.y, g.x) * 22.));
      ball = mix(ball, iris * .28, aa(R - .062)); ball = mix(ball, ring, aa(R - .056)); ball = mix(ball, vec3(.03, .02, .03), aa(R - .031 - .004 * mood.z));
      ball = mix(ball, vec3(1.), aa(length(g - vec2(-.019, .021)) - .0125)); ball = mix(ball, vec3(1.), .65 * aa(length(g - vec2(.017, -.019)) - .0065));
      c = mix(c, ball, in_); gloss = max(gloss, in_);
      // lid line, thicker with lashes, and a happy arc when shut
      float w = .0085 + .006 * gaze.z, over = abs(e.x) - r.x * 1.03;
      float lid = max(abs(e.y - top - w * .3) - w * (.55 + .45 * arch), over);
      if (gaze.z > .5) { vec2 f = vec2(e.x * s, e.y - top * .2); lid = min(lid, max(abs(f.y - .028 - (f.x - .078) * .9) - .0075 * (1. - smoothstep(.075, .115, f.x)), max(.070 - f.x, f.x - .112))); }
      c = mix(c, vec3(.13, .07, .06), aa(lid) * .92);
      c = mix(c, c * .80, aa(max(abs(e.y - r.y * arch * 1.22 - .006) - .0035, abs(e.x) - .066)) * .55 * up);
      // brow
      vec2 b = p - vec2(s * .148, .196 + mood.w * .050); float u = b.x * s / .092;
      float bend = .024 - .030 * u * u - .010 * u + (gaze.z > .5 ? .004 : 0.);
      float thick = (gaze.z > .5 ? .011 : .0185) * sqrt(max(0., 1. - u * u)) * (1.1 - .25 * u);
      c = mix(c, browC, aa(max(abs(b.y - bend) - thick, abs(b.x) - .095)) * front);
    }
    // mouth
    vec2 m = p - vec2(0., -.193 - .018 * mood.y); float o = mood.y, wide = mix(.128 + .022 * mood.x, .058, mood.z), x = m.x / wide;
    float curve = mood.x * .052 * (x * x - .35) * (1. - mood.z);
    float arc = sqrt(max(0., 1. - x * x));
    float hi = curve + mix(.010 * o, .062, mood.z) * arc, lo = curve - mix(.012 + .112 * o, .072, mood.z) * pow(arc, mix(.9, 1., mood.z)) * smoothstep(.0, .12, o);
    float d = max(max(m.y - hi, lo - m.y), abs(m.x) - wide);
    float in_ = aa(d) * smoothstep(.04, .12, o);
    vec3 hole = mix(vec3(.42, .06, .08), vec3(.24, .02, .05), smoothstep(.0, -.09, m.y - hi));
    float tongue = aa(length((m - vec2(0., lo - .012)) * vec2(.72, 1.)) - .058 * smoothstep(.2, .8, o));
    hole = mix(hole, vec3(.93, .40, .42), tongue);
    float teeth = aa(max(hi - .037 * sqrt(arc) - m.y, abs(m.x) - wide * .93)) * (1. - mood.z) * smoothstep(.12, .3, o);
    hole = mix(hole, vec3(.99, .98, .95) * (1. - .10 * smoothstep(.6, 1., abs(x))), teeth);
    c = mix(c, hole, in_); gloss = max(gloss, in_ * .35);
    float lip = max(abs(m.y - curve) - .0068, abs(m.x) - wide);
    c = mix(c, skin * vec3(.42, .20, .20), aa(lip) * (1. - smoothstep(.04, .14, o)) * front);
    if (gaze.z > .5) c = mix(c, vec3(.86, .28, .30), aa(max(d - .013, -d)) * .75 * smoothstep(.08, .2, o));
    // creases at the corners of a smile
    vec2 q = vec2(abs(m.x) - wide - .012, m.y - curve - .008); c = mix(c, c * vec3(.84, .68, .64), smoothstep(.016, .0, abs(length(q + vec2(.012, 0.)) - .016)) * step(0., q.x + .006) * mood.x * .6 * (1. - mood.z));
    c = mix(c, c * .86, aa(length(vec2((k.x - .028) * 1., p.y + .082)) - .010) * step(.30, vP.z) * .8);
  }
  vec3 col = finish(c, n, vW, 1., .82 + .18 * smoothstep(-.42, .0, vP.y));
  vec3 v = normalize(eye - vW), h = normalize(normalize(KEY) + v);
  col += gloss * .35 * pow(clamp(dot(n, h), 0., 1.), 60.);
  color = vec4(col, 1.);
}`;
  // Tops and dresses: patterns are drawn from the garment's own coordinates.
  const TOP_VERT = HEAD + `
layout(location=0) in vec3 at; layout(location=1) in vec3 no; uniform mat4 camera; uniform mat4 hip; uniform mat4 chest; uniform vec2 sway; out vec3 vN; out vec3 vW; out vec3 vP;
void main() {
  float k = smoothstep(.02, .74, at.y); vec3 p = at; float low = smoothstep(.1, -.85, at.y); p.xz += sway * low * low;
  vP = at; vec3 a = (hip * vec4(p, 1.)).xyz, b = (chest * vec4(at - vec3(0., ${TORSO.toFixed(2)}, 0.), 1.)).xyz;
  vW = mix(a, b, k); vN = normalize(mix(mat3(hip) * no, mat3(chest) * no, k)); gl_Position = camera * vec4(vW, 1.);
}`;
  const TOP_FRAG = HEAD + LIT + `
in vec3 vN; in vec3 vW; in vec3 vP; uniform vec3 A; uniform vec3 B; uniform vec3 C; uniform vec3 skin; uniform int style; uniform float wide; out vec4 color;
float aa(float d) { float w = fwidth(d); return 1. - smoothstep(-w * .6, w * .6, d); }
float weave(float x, float f, float t) { return aa(abs(fract(x * f) - .5) / f - t / f); }
void main() {
  vec3 n = normalize(vN), c = A; float y = vP.y, x = vP.x, ax = abs(x), f = step(0., vP.z), look = 0.; float ang = atan(x, vP.z);
  float neck = length(vec2(x, (y - ${(TORSO * 1.0).toFixed(2)}) * 1.15)) - .17; // front neckline
  if (style == 0) { // tee with a printed badge
    c = mix(c, C, aa(abs(neck) - .012) * f);
    float d = length(vec2(x, y - .5)); c = mix(c, C, aa(d - .125) * f); c = mix(c, B, aa(d - .098) * f);
    float a = atan(y - .5, x); c = mix(c, A, aa(d - .052 - .022 * cos(a * 5.)) * f);
    c = mix(c, c * .86, aa(abs(y + .165) - .004));
  } else if (style == 1) { // open checked shirt
    float g = ang * .42; vec3 s = mix(c, C, weave(g, 9., .10) * .62); s = mix(s, C, weave(y, 7.5, .10) * .62); s = mix(s, B * .55, weave(g + .055, 9., .035) * .8); s = mix(s, B * .55, weave(y + .066, 7.5, .035) * .8);
    float open = ax - .105 - .05 * smoothstep(.9, .0, y); vec3 tee = mix(B, vec3(1.), aa(max(abs(length(vec2(x, y - .44)) - .07) - .012, -9.)) * .85);
    c = mix(s, tee, aa(open) * f); c = mix(c, s * 1.12, aa(abs(open - .016) - .016) * f);
  } else if (style == 2) { // bodice and skirt
    c = mix(A, A * .84, aa(abs(y - .27) - .022)); c = mix(c, B, aa(.80 - y) * step(.79, y)); c = mix(c, B, aa(max(.775 - y - .012 * sin(ang * 26.), 0.) - .0) * step(.70, y));
    c = mix(c, C, weave(ang, 6.2, .035) * step(y, .24) * .28); c = mix(c, C, aa(abs(y + .80) - .012));
  } else if (style == 3) { // dungarees
    float bib = max(ax - .205, y - .60) ; vec3 tee = B; float strap = max(abs(ax - .185) - .036, .56 - y);
    vec3 d = A * (.94 + .06 * sin((x + y) * 210.)); c = mix(tee, d, max(aa(y - .16), max(aa(bib) * f, aa(strap))));
    c = mix(c, C, aa(length(vec2(ax - .185, y - .555)) - .024) * f); float pk = max(ax - .105, abs(y - .40) - .075); c = mix(c, C * .95, aa(abs(pk) - .0045) * f); c = mix(c, C * .95, aa(abs(bib + .014) - .0035) * f * step(.18, y)); c = mix(c, A * .8, aa(abs(y - .14) - .012));
  } else if (style == 4) { // checked polo
    float g = ang * .5; c = mix(c, C, weave(g, 6.5, .22) * .75); c = mix(c, C, weave(y, 5.2, .18) * .75); c = mix(c, vec3(.93, .96, .78), weave(g + .06, 6.5, .025) * .6 + weave(y + .07, 5.2, .025) * .6);
    c = mix(c, A * 1.12, aa(max(ax - .038, .52 - y)) * f); for (int i = 0; i < 3; i++) c = mix(c, vec3(.96), aa(length(vec2(x, y - .60 - float(i) * .085)) - .012) * f);
    c = mix(c, C * .9, aa(abs(neck) - .022) * f); c = mix(c, C * .85, aa(abs(y + .16) - .02));
  } else if (style == 5) { // stripes
    c = mix(A, C, weave(y, 8.2, .24)); c = mix(c, C, aa(abs(neck) - .013) * f);
  } else if (style == 6) { // two-tone dress
    c = mix(A, B, aa(-(x - .06 - .10 * smoothstep(.2, -.8, y)))); c = mix(c, C, aa(abs(y - .27) - .016)); c = mix(c, vec3(1.), aa(abs(neck) - .02) * f); for (int i = 0; i < 4; i++) c = mix(c, vec3(1.), aa(length(vec2(x - .06, y - .40 - float(i) * .10)) - .014) * f);
  } else if (style == 7) { // hoodie
    look = 4.; float pk = max(ax - .19 + .12 * smoothstep(.12, .34, y), max(.03 - y, y - .32)); c = mix(c, B, aa(abs(pk) - .006) * f); c = mix(c, c * .95, aa(pk) * f);
    c = mix(c, B * 1.06, aa(max(abs(ax - .055 - (.86 - y) * .06) - .0075, max(.52 - y, y - .84))) * f); c = mix(c, B, aa(abs(neck) - .03) * f); c = mix(c, mix(B, A, .5), step(y, -.10) * (.75 + .25 * sin(ang * 90.)));
  } else if (style == 8) { // open checked jacket
    float g = ang * .42; vec3 s = mix(c, C, weave(g, 7., .055) * .85); s = mix(s, C, weave(y, 6., .055) * .85); s = mix(s, A * .55, weave(g + .07, 7., .16) * .6); s = mix(s, A * .55, weave(y + .08, 6., .16) * .6);
    float open = ax - .13 - .03 * sin(y * 3.); c = mix(s, B, aa(open) * f); c = mix(c, A * .7, aa(abs(open - .012) - .012) * f); c = mix(c, B * .84, aa(abs(neck + .0) - .012) * aa(open) * f);
  } else if (style == 9) { // tee with three balloons
    c = mix(c, B, aa(abs(neck) - .014) * f); vec2 q = vec2(x, y - .46); c = mix(c, vec3(.25), aa(max(abs(q.x + q.y * .1) - .004, abs(q.y + .10) - .08)) * f);
    c = mix(c, B, aa(length((q - vec2(-.06, .02)) * vec2(1.1, 1.)) - .062) * f); c = mix(c, C, aa(length((q - vec2(.065, .03)) * vec2(1.1, 1.)) - .058) * f); c = mix(c, vec3(.16, .62, .42), aa(length((q - vec2(.005, .095)) * vec2(1.1, 1.)) - .062) * f);
  } else { // cardigan over a shirt with a bow tie
    look = 4.; float open = ax - .04 - .17 * smoothstep(.30, .95, y); vec3 k = A * (.93 + .07 * sin(ang * 60.) * sin(y * 150.)); c = mix(k, B, aa(open) * f); c = mix(c, A * .72, aa(abs(open - .015) - .015) * f);
    for (int i = 0; i < 3; i++) c = mix(c, C, aa(length(vec2(x - .058, y - .0 - float(i) * .11)) - .017) * f); vec2 t = vec2(ax, y - .80); c = mix(c, C, aa(max(t.x - .085, abs(t.y) - .012 - t.x * .42)) * f); c = mix(c, C * .75, aa(max(t.x - .017, abs(t.y) - .02)) * f);
  }
  c = mix(c, skin, aa(neck + .012) * f * (style == 2 ? 0. : 1.)); if (style == 2) { float low = length(vec2(x * .82, y - ${TORSO.toFixed(2)} * 1.03)) - .20; c = mix(c, skin, aa(low) * f); look = 0.; }
  if (neck < -.012 && f > .5) look = 1.;
  // soft creases at the waist
  n = normalize(n + vec3(0., .10 * cos(y * 34. + x * 9.) * smoothstep(.36, .12, abs(y - .12)), 0.) * (style == 2 || style == 6 ? .3 : 1.));
  color = vec4(finish(c, n, vW, look, .80 + .20 * smoothstep(-.6, .5, y)), 1.);
}`;
  const VOID_FRAG = HEAD + "void main() {}";
  const WALL_VERT = HEAD + `out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(uv * 2. - 1., .9999, 1.); }`;
  const WALL_FRAG = HEAD + `in vec2 uv; uniform vec3 room; uniform float aspect; out vec4 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
void main() { vec2 p = (uv - vec2(.5, .16)) * vec2(aspect * .62, 1.); float g = smoothstep(1.05, .0, length(p)); vec3 c = room * mix(.74, 1.16, g) + .025 * g; color = vec4(c + (hash(gl_FragCoord.xy) - .5) / 200., 1.); }`;

  /* ---------- GPU ---------- */
  const el = (tag: string, css: string, parent: HTMLElement) => { const n = document.createElement(tag); n.style.cssText = css; parent.appendChild(n); return n; };
  const stage = el("div", "position:absolute;inset:0;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none", root);
  const canvas = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block", stage) as HTMLCanvasElement;
  const copy = el("div", "position:absolute;left:0;right:0;top:0;text-align:center;pointer-events:none;padding:5% 6% 0;font-family:ui-sans-serif,system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif", stage);
  const heading = el("h2", "margin:0 auto;font-weight:800;letter-spacing:-.04em;line-height:1.02;text-wrap:balance;max-width:16em", copy);
  const note = el("p", "margin:.7em auto 0;font-weight:500;line-height:1.4;max-width:32em;text-wrap:balance", copy);
  const said = el("div", "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap", stage);
  said.setAttribute("aria-live", "polite");
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  type Program = { p: WebGLProgram; at: (n: string) => WebGLUniformLocation | null };
  type Shape = { vao: WebGLVertexArrayObject; count: number };
  type Crew = { vao: WebGLVertexArrayObject; count: number; buf: WebGLBuffer };
  const program = (vs: string, fs: string): Program => {
    const p = gl!.createProgram()!;
    for (const [type, src] of [[gl!.VERTEX_SHADER, vs], [gl!.FRAGMENT_SHADER, fs]] as const) { const s = gl!.createShader(type)!; gl!.shaderSource(s, src); gl!.compileShader(s); gl!.attachShader(p, s); gl!.deleteShader(s); }
    gl!.linkProgram(p);
    const seen: Record<string, WebGLUniformLocation | null> = {};
    return { p, at: (n) => (n in seen ? seen[n] : (seen[n] = gl!.getUniformLocation(p, n))) };
  };
  const mesh = (m: CrowdMesh): Shape => {
    const vao = gl!.createVertexArray()!;
    gl!.bindVertexArray(vao);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ARRAY_BUFFER, m.data, gl!.STATIC_DRAW);
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, m.index, gl!.STATIC_DRAW);
    for (const i of [0, 1]) { gl!.enableVertexAttribArray(i); gl!.vertexAttribPointer(i, 3, gl!.FLOAT, false, 24, i * 12); }
    gl!.bindVertexArray(null);
    return { vao, count: m.index.length };
  };
  /** Shared geometry drawn once per instance; `slots` four-number attributes each. */
  const crew = (verts: number[], size: number, index: number[], slots: number): Crew => {
    const vao = gl!.createVertexArray()!;
    gl!.bindVertexArray(vao);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array(verts), gl!.STATIC_DRAW);
    gl!.enableVertexAttribArray(0);
    gl!.vertexAttribPointer(0, size, gl!.FLOAT, false, 0, 0);
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl!.STATIC_DRAW);
    const buf = gl!.createBuffer()!;
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buf);
    for (let i = 0; i < slots; i++) { gl!.enableVertexAttribArray(i + 1); gl!.vertexAttribPointer(i + 1, 4, gl!.FLOAT, false, slots * 16, i * 16); gl!.vertexAttribDivisor(i + 1, 1); }
    gl!.bindVertexArray(null);
    return { vao, count: index.length, buf };
  };
  const sheet = (nu: number, nv: number, f: (u: number, v: number) => number[]) => {
    const v: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(...f(i / nu, j / nv));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const k = i * (nv + 1) + j; idx.push(k, k + 1, k + nv + 1, k + 1, k + nv + 2, k + nv + 1); }
    return [v, idx] as const;
  };
  const SHADOW = 2048;
  const setup = () => {
    if (!gl) return null;
    const [tv, ti] = sheet(40, 18, (u, v) => [u, v * PI * 2]);
    const [bv, bi] = sheet(28, 18, (u, v) => [Math.cos(u * PI * 2) * sin(v * PI), Math.cos(v * PI), sin(u * PI * 2) * sin(v * PI)]);
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const pair = (v: string, f: string) => [program(v, f), program(v, VOID_FRAG)] as const;
    return { tubes: crew(tv, 2, ti, 6), blobs: crew(bv, 3, bi, 4), tube: pair(TUBE_VERT, PLAIN_FRAG), blob: pair(BLOB_VERT, PLAIN_FRAG), solid: pair(SOLID_VERT, SOLID_FRAG), face: pair(SOLID_VERT, FACE_FRAG), top: pair(TOP_VERT, TOP_FRAG), wall: program(WALL_VERT, WALL_FRAG), tops: CAST.map((p) => mesh(torsoMesh(p))), parts: {} as Record<string, Shape>, tex, fbo, empty: gl.createVertexArray()! };
  };
  let gpu = setup();
  let pieces: Record<string, CrowdMesh> | null = null;
  let ready = false;
  let gone = false;
  const sculpt = async () => {
    crowdSculptures ??= (async () => { const all: Record<string, CrowdMesh> = {}; for (const [k, s] of Object.entries(SCULPTS())) all[k] = await bake(s); turnstile.port1.close(); return all; })();
    pieces = await crowdSculptures;
    if (gone || !gl || !gpu) return;
    for (const [k, m] of Object.entries(pieces)) gpu.parts[k] = mesh(m);
    ready = true;
  };

  /* ---------- colours ---------- */
  const paint = (hex: string): Vec => {
    const c = rgb(hex);
    if (o.palette === "soft") return c.map((v) => v * 0.66 + 0.31) as Vec;
    if (o.palette === "warm") return [Math.min(1, c[0] * 0.75 + 0.27), c[1] * 0.72 + 0.12, c[2] * 0.5 + 0.12];
    return c;
  };

  /* ---------- state ---------- */
  type Actor = { w: number; on: boolean; since: number; hold: number; cheer: number; spin: number; blinkAt: number; blink: number; gx: number; gy: number; pos: [Vec, Vec]; vel: [Vec, Vec]; swayX: number; swayV: number; last: Vec; head: Vec; seen: boolean; rise: number };
  const actors: Actor[] = [...CAST, null].map((_, i) => ({ w: 0, on: false, since: 9, hold: 0, cheer: 0, spin: 0, blinkAt: 1 + ((i * 1.7) % 3.5), blink: 0, gx: 0, gy: 0, pos: [[0, 0, 0], [0, 0, 0]], vel: [[0, 0, 0], [0, 0, 0]], swayX: 0, swayV: 0, last: [0, 0, 0], head: [0, 0, 0], seen: false, rise: 0 }));
  let W = 0, H = 0, time = 0, last = -1, raf = 0, onScreen = true, born = -1, active = -1, idle = 0, pick = 0, push = 0, camX = 0, camTo = 0;
  const pointer = { x: 0, y: 0, on: false };
  let mouse: number[] | null = null; // where a mouse rests on the stage, if there is one
  const near = { x: 0, y: 0 }; // smoothed pointer, for gentle parallax
  const ease = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const mixV = (a: Vec, b: Vec, k: number): Vec => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const mixHand = (a: Hand, b: Hand, k: number): Hand => ({ p: mixV(a.p, b.p, k), f: unit(mixV(a.f, b.f, k)), n: unit(mixV(a.n, b.n, k)), c: a.c.map((v, i) => v + (b.c[i] - v) * k), s: a.s + (b.s - a.s) * k, e: mixV(a.e, b.e, k) });
  const mixPose = (a: Pose, b: Pose, k: number): Pose => {
    if (k <= 0) return a;
    const m = (x: number, y: number) => x + (y - x) * k;
    const look = {} as Look;
    for (const q of Object.keys(a.look) as (keyof Look)[]) look[q] = m(a.look[q], b.look[q]);
    return { hands: [mixHand(a.hands[0], b.hands[0], k), mixHand(a.hands[1], b.hands[1], k)], x: m(a.x, b.x), y: m(a.y, b.y), duck: m(a.duck, b.duck), lean: m(a.lean, b.lean), bow: m(a.bow, b.bow), turn: m(a.turn, b.turn), hip: m(a.hip, b.hip), yaw: m(a.yaw, b.yaw), nod: m(a.nod, b.nod), tilt: m(a.tilt, b.tilt), feet: m(a.feet, b.feet), look };
  };
  const react = (i: number) => {
    if (i === active) return;
    active = i;
    if (i < 0) return;
    const a = actors[i];
    if (a.w < 0.35) a.since = 0;
    a.hold = 1.1;
    said.textContent = i === DOG ? "Biscuit the dog spins and barks" : `${CAST[i].name} ${CAST[i].does}`;
  };

  /* ---------- building each frame ---------- */
  const tubes: number[] = [];
  const blobs: number[] = [];
  type Draw = { kind: "solid" | "face" | "top"; shape: Shape; m: Mat; set: (p: Program) => void };
  let draws: Draw[] = [];
  const tube = (a: Vec, b: Vec, c: Vec, ra: number, rb: number, rc: number, n: Vec, col: Vec, look: number, from = 0, to = 1, soft = 0.16, cap = 1, ribs = 0) => { tubes.push(...a, ra, ...b, rb, ...c, rc, ...n, cap, ...col, look, from, to, soft, ribs); };
  const blob = (x: Vec, y: Vec, z: Vec, p: Vec, col: Vec, look: number) => { blobs.push(...x, p[0], ...y, p[1], ...z, p[2], ...col, look); };
  const solid = (name: string, m: Mat, tint: Vec, look: number, band = 0, trim: Vec = tint) => {
    const shape = gpu!.parts[name];
    if (shape) draws.push({ kind: "solid", shape, m, set: (p) => { gl!.uniform3fv(p.at("tint"), tint); gl!.uniform1f(p.at("look"), look); gl!.uniform1f(p.at("band"), band); gl!.uniform3fv(p.at("trim"), trim); } });
  };
  /** Where the joint goes when a limb of two bones reaches from s to t. */
  const bend = (s: Vec, t: Vec, l1: number, l2: number, pole: Vec): [Vec, Vec] => {
    const d0 = sub(t, s);
    const d = clamp(len(d0), Math.abs(l1 - l2) + 0.05, l1 + l2 - 0.004);
    const dir = unit(d0);
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const off = unit(add(pole, dir, -dot(pole, dir)));
    return [add(add(s, dir, along), off, Math.sqrt(Math.max(0, l1 * l1 - along * along))), add(s, dir, d)];
  };
  const drawHand = (w: Vec, f0: Vec, n0: Vec, side: number, h: Hand, k: number, skin: Vec) => {
    const f = unit(f0), n = unit(add(n0, f, -dot(n0, f))), th = cross(f, n).map((v) => -v * side) as Vec;
    const p = (a: number, b: number, c = 0): Vec => add(add(add(w, f, a * k), th, b * k), n, c * k);
    blob(th.map((v) => v * 0.098 * k) as Vec, f.map((v) => v * 0.125 * k) as Vec, n.map((v) => v * 0.05 * k) as Vec, p(0.105, 0), skin, 1);
    for (let i = 0; i < 5; i++) {
      const c = h.c[i];
      let a: Vec, u: Vec, l: number, r: number;
      if (i === 0) { a = p(0.055, 0.07, 0.012); u = unit(add(add(f, th, 1.15 - c * 0.5), n, 0.15 + c * 0.9)); l = 0.085; r = 0.031; }
      else { const q = i - 1; a = p(0.185 - Math.abs(q - 1.2) * 0.012, 0.068 - q * 0.045); u = unit(add(f, th, h.s * (1.05 - q * 0.72))); l = [0.088, 0.098, 0.092, 0.074][q]; r = 0.0275 - (q === 3 ? 0.003 : 0); }
      const turn = (g: number): Vec => i === 0 ? unit(add(u, add([0, 0, 0], th, -1), g * 0.55)) : unit(add(u.map((v) => v * Math.cos(g)) as Vec, n, sin(g)));
      const b = add(a, turn(c * 0.95), l * k), e = add(b, turn(c * 2.15), l * 0.92 * k);
      tube(a, b, e, r * k, r * 0.95 * k, r * 0.8 * k, th, skin, 1, 0, 1, 0.2);
    }
  };

  const drawPerson = (i: number, dt: number) => {
    const c = CAST[i], a = actors[i], s = c.size;
    const energy = still.matches ? 0 : o.energy;
    const t = time * (0.85 + 0.15 * energy) + i * 2.17;
    // Three layers, each blended over the last: resting, cheering, reacting.
    const rest = c.rest;
    const hold = (h: Hand, k: number): Hand => ({ ...h, p: [h.p[0] + 0.018 * energy * sin(t * 1.5 + k), h.p[1] + 0.022 * energy * sin(t * 1.9 + k * 2), h.p[2]], f: [h.f[0] + 0.07 * energy * sin(t * 2.3 + k), h.f[1], h.f[2]] });
    const sway = sin(t * 1.35), hop = Math.abs(sin(t * 2.9));
    const lively: Pose = { ...rest, hands: [hold(rest.hands[0], 0), hold(rest.hands[1], 2)], hip: rest.hip + 0.018 * sway * energy, lean: rest.lean - 0.016 * sway * energy, tilt: rest.tilt + 0.035 * sin(t * 0.9 + 1) * energy, y: 0.006 * sin(t * 2.1) * energy };
    const up = (k: number, side: number): Hand => { const w = sin(t * 5.2 + k * 1.7); return { ...UP, p: [0.08 + 0.09 * ((i * 0.37 + k * 0.5) % 1) + 0.05 * w * energy + 0.06, 1.2, 0.08 + 0.06 * k], f: [0.05 + 0.2 * w * energy, 1, 0.04], s: 0.2 + 0.05 * side * w }; };
    const party = stand({ hands: [up(0, 1), up(1, -1)], y: 0.045 * hop * energy, hip: 0.03 * sin(t * 2.9) * energy, lean: -0.03 * sin(t * 2.9) * energy, tilt: 0.07 * sin(t * 2.9 + 0.4) * energy, nod: -0.05, look: face({ smile: 1, open: 0.78 + 0.18 * hop, brow: 0.6, happy: 0.42, blush: 0.35 }) });
    let p = mixPose(lively, party, smooth(a.cheer));
    p = mixPose(p, c.act(a.since * (0.7 + 0.3 * Math.max(0.4, energy))), smooth(a.w));

    // Eyes: blink now and then, follow the pointer.
    a.blinkAt -= dt;
    if (a.blinkAt < 0) { a.blinkAt = 1.8 + ((i * 1.37 + time) % 3.4); a.blink = 1; }
    a.blink = Math.max(0, a.blink - dt * 6.5);
    const lid = a.blink > 0 ? sin(a.blink * PI) : 0;

    // The twirl keeps turning until it faces the front again.
    if (c.name === "Nia") {
      if (a.on) a.spin += dt * 6.4 * smooth(a.w);
      else { const goal = Math.ceil((a.spin - 0.02) / (PI * 2)) * PI * 2; a.spin = a.spin > goal - 0.004 ? goal : a.spin + Math.max(0.25, Math.min(6.4, (goal - a.spin) * 4.2)) * dt; if (a.spin >= goal) a.spin = 0; }
    }
    const legs = 1.36 * s, shin = 0.68 * s;
    const rise = (1 - a.rise) * -3.1;
    const hipAt: Vec = [c.x + (p.x + p.hip) * s, legs + (p.y - p.duck) * s + rise, c.z];
    const facing = p.turn + a.spin;
    const hip = pose(0, facing * 0.8, -p.hip * 0.7, hipAt, [s, s, s]);
    const spine = aim(pose(p.bow, facing, p.lean, [0, 0, 0]), [0, TORSO * s, 0]);
    const chestAt = add(hipAt, spine);
    const breath = 1 + 0.008 * sin(t * 1.9);
    const chest = pose(p.bow, facing, p.lean, chestAt, [s * breath, s, s * breath]);
    // Skirts and hems trail behind the hips.
    const vx = (hipAt[0] - a.last[0]) / Math.max(dt, 0.004) + (c.name === "Nia" && a.spin ? 2.4 * sin(a.spin) : 0);
    a.last = hipAt;
    a.swayV += ((-vx * 0.09 - a.swayX) * 90 - a.swayV * 9) * dt;
    a.swayX = clamp(a.swayX + a.swayV * dt, -0.22, 0.22);
    const swing: Vec = [a.swayX, 0, 0];
    draws.push({ kind: "top", shape: gpu!.tops[i], m: hip, set: (q) => { gl!.uniformMatrix4fv(q.at("hip"), false, hip); gl!.uniformMatrix4fv(q.at("chest"), false, chest); gl!.uniform2f(q.at("sway"), swing[0], 0); gl!.uniform3fv(q.at("A"), paint(c.top)); gl!.uniform3fv(q.at("B"), paint(c.under)); gl!.uniform3fv(q.at("C"), paint(c.trim)); gl!.uniform3fv(q.at("skin"), rgb(c.skin)); gl!.uniform1i(q.at("style"), c.style); gl!.uniform1f(q.at("wide"), c.wide); } });

    // Legs reach for the floor, or tuck in the air.
    const skin = rgb(c.skin), cloth = paint(c.legs), side3 = aim(hip, [1, 0, 0]);
    for (const q of [-1, 1]) {
      const top = at(hip, [q * 0.17 * c.wide, -0.06, 0]);
      const foot: Vec = [c.x + q * 0.2 * s * c.wide, 0.12 * s + p.feet * s * 0.86 + (rise < 0 ? rise : 0) + Math.min(0, p.y) * s, c.z + 0.02];
      const [knee, ankle] = bend(top, foot, shin, shin, [q * 0.12, 0, 1]);
      const thick = (c.bare ? 0.082 : 0.128) * s;
      tube(top, knee, ankle, (c.bare ? 0.1 : 0.145) * s * (0.8 + 0.2 * c.wide), thick, thick * (c.bare ? 0.8 : 0.92), side3, c.bare ? skin : cloth, c.bare ? 1 : 0, 0, 1, 0.14, 0.2);
      blob([0.11 * s, 0, 0], [0, 0.085 * s, 0], [0, 0, 0.2 * s], add(ankle, [0, -0.05 * s, 0.08 * s]), paint(c.trim), 3);
    }
    if (!c.dress) { const m = hip; blob(aim(m, [0.335 * c.wide + c.belly * 0.3, 0, 0]), aim(m, [0, 0.2, 0]), aim(m, [0, 0, 0.24 + c.belly * 0.4]), at(m, [0, -0.17, 0]), cloth, 0); }

    // Head.
    const neck = at(chest, [0, 0.0, 0.0]);
    const wantX = o.lookAtPointer && pointer.on ? clamp((pointer.x - a.head[0]) * 0.55, -1, 1) : 0.35 * sin(t * 0.37);
    const wantY = o.lookAtPointer && pointer.on ? clamp((pointer.y - a.head[1]) * 0.6, -1, 1) : 0.12 * sin(t * 0.53);
    a.gx = ease(a.gx, wantX, 7, dt);
    a.gy = ease(a.gy, wantY, 7, dt);
    const calm = 1 - 0.6 * smooth(a.w);
    const headTurn = facing + p.yaw + a.gx * 0.3 * calm, headNod = p.bow * 0.35 + p.nod - a.gy * 0.16 * calm, headRoll = p.lean * 0.5 + p.tilt;
    const base = pose(headNod, headTurn, headRoll, [0, 0, 0]);
    const headAt = add(neck, aim(base, [0, 0.49 * s, 0.045 * s]));
    a.head = headAt;
    const big = 1.13 * s;
    const head = pose(headNod, headTurn, headRoll, headAt, [big * c.fx, big * c.fy, big]);
    tube(add(neck, [0, -0.1 * s, -0.01 * s]), mixV(neck, headAt, 0.4), add(headAt, aim(base, [0, -0.2 * s, -0.04 * s])), 0.125 * s, 0.108 * s, 0.115 * s, aim(chest, [1, 0, 0]), skin, 1);
    const L = p.look;
    const rested = 0.2 * (1 - L.round); // lids rest a little over the eye
    const shut = (k: number) => clamp(rested + (1 - rested) * Math.max(L.blink, lid, k), 0, 1);
    draws.push({
      kind: "face", shape: gpu!.parts.head, m: head,
      set: (q) => { gl!.uniform3fv(q.at("skin"), skin); gl!.uniform3fv(q.at("iris"), rgb(c.eyes)); gl!.uniform3fv(q.at("browC"), c.name === "Walt" ? [0.86, 0.84, 0.8] : (rgb(c.hair).map((v) => v * 0.75) as Vec)); gl!.uniform4f(q.at("mood"), L.smile, L.open, L.round, L.brow); gl!.uniform4f(q.at("lids"), shut(0), shut(L.wink), L.happy, L.blush); gl!.uniform4f(q.at("gaze"), a.gx, a.gy, c.lash, c.beard ? 1 : 0); },
    });
    for (const m of c.mop) solid(m, head, rgb(c.hair), 2);
    if (c.beard) solid("beard", head, rgb(c.beard), 2);
    if (c.glasses) solid("glasses", head, rgb(c.glasses), 3);

    // Arms: targets are set in the chest's space, then followed with a little spring so nothing snaps.
    const wrists: Vec[] = [];
    for (const k of [0, 1]) {
      const q = k ? 1 : -1, h = p.hands[k], lift = ramp(-0.2, 0.9, h.p[1]);
      const m = (v: Vec): Vec => [v[0] * q, v[1], v[2]];
      const shoulder = at(chest, [q * (0.375 * c.wide - 0.03 * lift), -0.12 + 0.075 * lift, 0]);
      const goal = at(chest, [q * (0.36 * c.wide + h.p[0]), h.p[1] - 0.1, h.p[2]]);
      if (!a.seen) a.pos[k] = goal;
      const n = Math.max(1, Math.ceil(dt / 0.008)), d = dt / n;
      for (let z = 0; z < n; z++) for (const x of [0, 1, 2]) { a.vel[k][x] += ((goal[x] - a.pos[k][x]) * 620 - a.vel[k][x] * 40) * d; a.pos[k][x] += a.vel[k][x] * d; }
      if (dt === 0) a.pos[k] = goal;
      const [elbow, wrist] = bend(shoulder, a.pos[k], 0.64 * s, 0.61 * s, aim(chest, m(h.e)));
      wrists.push(wrist);
      const plane = unit(add(cross(sub(elbow, shoulder), sub(wrist, elbow)), aim(chest, [0, 0, 1]), 0.02));
      const girth = 0.86 + 0.14 * c.wide, r = 0.088 * s * girth;
      const flex = c.name === "Bruno" ? smooth(a.w) * (0.055 + 0.03 * sin(a.since * 4.6)) * s : 0;
      if (c.sleeve < 0.9) tube(shoulder, elbow, wrist, r * 1.08, r + flex, r * 0.68, plane, skin, 1, 0, 1, 0.15);
      const joint = r * 1.62;
      blob(aim(chest, [joint / s, 0, 0]), aim(chest, [0, joint / s, 0]), aim(chest, [0, 0, joint / s]), add(mixV(shoulder, elbow, 0.04), aim(chest, [-q * 0.035, -0.02, 0])), paint(c.cuff), 0);
      const loose = c.sleeve > 0.9 ? 1.2 : 1.5;
      tube(shoulder, elbow, wrist, r * 1.42, r * loose * (c.sleeve > 0.9 ? 1.02 : 0.98) + flex, r * 1.08, plane, paint(c.cuff), 0, 0, c.sleeve, 0.15, 0.35, c.style === 2 ? 0 : 0.6);
      drawHand(wrist, aim(chest, m(h.f)), aim(chest, m(h.n)), q, h, 1.22 * s * (0.93 + 0.07 * c.wide), skin);
    }
    a.seen = true;

    // Hats; Marco's leaves his head when he tips it.
    if (c.hat) {
      const [shape, tint] = c.hat;
      let m = head;
      if (c.name === "Marco") {
        const k = smooth((a.w - 0.45) / 0.55) * smooth((a.since - 0.2) / 0.5);
        if (k > 0) { const grip = add(wrists[0], [0.16 * s, 0.02 * s, 0.02 * s]); const p2 = mixV(headAt, add(grip, [0.02, -0.22 * s, 0]), k); m = pose(headNod - 0.25 * k, headTurn * (1 - k), headRoll + 0.42 * k, p2, [big * c.fx, big * c.fy, big]); }
      }
      solid(shape, m, paint(tint), shape === "beanie" ? 4 : 0, shape === "bucket" ? 1 : shape === "beanie" ? 2 : 0, paint(shape === "bucket" ? "#c9803a" : "#f6d9a8"));
    }
    // Mei's hearts float up and fade by shrinking.
    if (c.name === "Mei" && a.w > 0.02) for (let k = 0; k < 4; k++) {
      const u = (a.since * 0.55 + k / 4) % 1;
      if (a.since * 0.55 + k / 4 < 0.3 + k * 0.25) continue;
      const grow = sin(u * PI) ** 0.6 * 0.24 * s * smooth(a.w);
      solid("heart", pose(0, 0.5 * sin(time * 3 + k), 0.25 * sin(time * 2 + k * 2), [headAt[0] + 0.34 * sin(k * 2.4 + u * 3) * s, headAt[1] + (0.75 + u * 1.25) * s, headAt[2] + 0.25], [grow, grow, grow]), [0.98, 0.25, 0.38], 3);
    }
  };

  const drawDog = (dt: number) => {
    const a = actors[DOG], t = time + 4;
    const energy = still.matches ? 0 : o.energy;
    const w = smooth(a.w), party = smooth(a.cheer);
    const fur: Vec = [0.96, 0.87, 0.74], ear: Vec = [0.72, 0.47, 0.3], dark: Vec = [0.12, 0.08, 0.08];
    // He chases his tail, then sits up and barks.
    const u = (a.since * 0.42) % 1, whirl = u < 0.5 ? smooth(u / 0.5) * PI * 4 : 0;
    if (a.on || a.w > 0.6) a.spin = whirl; else a.spin = ease(a.spin % (PI * 2), a.spin % (PI * 2) > PI ? PI * 2 : 0, 6, dt);
    const bark = u >= 0.5 ? Math.max(0, sin((u - 0.5) * PI * 2 * 3)) : 0;
    const hop = Math.abs(sin(t * 4.4)) * energy;
    const y = 0.66 + 0.05 * hop * party + w * (0.1 * bark + (u < 0.5 ? 0.1 * Math.abs(sin(a.since * 13)) : 0)) + (1 - a.rise) * -2.4;
    const yaw = a.spin * w + 0.08 * sin(t * 0.8);
    const s = 0.86;
    const bodyM = pose(-0.06 - 0.1 * w * bark, yaw, 0.03 * sin(t * 1.3), [DOG_X, y, DOG_Z], [s, s, s]);
    solid("pupBody", bodyM, fur, 2);
    a.gx = ease(a.gx, o.lookAtPointer && pointer.on ? clamp((pointer.x - DOG_X) * 0.5, -1, 1) : 0.4 * sin(t * 0.6), 6, dt);
    a.gy = ease(a.gy, o.lookAtPointer && pointer.on ? clamp((pointer.y - y - 0.5) * 0.5, -1, 1) : 0, 6, dt);
    const headAt = at(bodyM, [0, 0.6, 0.12]);
    a.head = headAt;
    const nod = -a.gy * 0.2 - 0.34 * w * bark - 0.08 * party, roll = 0.16 * sin(t * 0.9) * (1 - w);
    const hm = pose(nod, yaw + a.gx * 0.45, roll, headAt, [s * 1.12, s * 1.12, s * 1.12]);
    solid("pupHead", hm, fur, 2);
    const e = (x: Vec) => aim(hm, x), at2 = (x: Vec) => at(hm, x);
    for (const q of [-1, 1]) {
      blob(e([0.036, 0, 0]), e([0, 0.043 * (1 - 0.8 * a.blink * w), 0]), e([0, 0, 0.022]), at2([q * 0.105, 0.075, 0.262]), dark, 3);
      blob(e([0.011, 0, 0]), e([0, 0.011, 0]), e([0, 0, 0.008]), at2([q * 0.105 - 0.013, 0.092, 0.283]), [1, 1, 1], 3);
      const flap = 0.1 * sin(t * 4 + q) * energy + 0.35 * w * Math.abs(sin(a.since * 9));
      tube(at2([q * 0.22, 0.2, -0.02]), at2([q * (0.36 + flap * 0.5), 0.12 + flap * 0.4, 0.0]), at2([q * (0.35 + flap * 0.7), -0.15 + flap, 0.05]), 0.075, 0.105, 0.085, e([0, 0, 1]), ear, 2, 0, 1, 0.3);
      const paw = party * 0.42 + w * (0.25 + 0.12 * sin(a.since * 12 + q)), sh = at(bodyM, [q * 0.21, 0.24, 0.14]);
      tube(sh, at(bodyM, [q * (0.31 + 0.08 * paw), 0.02 + paw * 0.5, 0.3]), at(bodyM, [q * (0.24 + 0.16 * paw), -0.16 + paw * 1.35 + 0.05 * party * sin(t * 6 + q), 0.36]), 0.095, 0.085, 0.092, e([1, 0, 0]), fur, 2, 0, 1, 0.3);
      blob([0.12, 0, 0], [0, 0.09, 0], [0, 0, 0.17], at(bodyM, [q * 0.2, -0.45, 0.2]), fur, 2);
    }
    blob(e([0.052, 0, 0]), e([0, 0.038, 0]), e([0, 0, 0.034]), at2([0, -0.018, 0.425]), dark, 3);
    const jaw = 0.35 + 0.35 * party + 0.6 * w * bark;
    blob(e([0.066, 0, 0]), e([0, 0.02 + 0.045 * jaw, 0]), e([0, 0, 0.05]), at2([0, -0.17 - 0.03 * jaw, 0.29]), [0.32, 0.06, 0.08], 0);
    blob(e([0.042, 0, 0]), e([0, 0.018, 0.006]), e([0, -0.03, 0.055]), at2([0, -0.182 - 0.05 * jaw, 0.325]), [0.96, 0.45, 0.48], 3);
    const wag = sin(t * (9 + 6 * w)) * (0.18 + 0.2 * Math.max(party, w));
    tube(at(bodyM, [0, -0.3, -0.22]), at(bodyM, [wag * 0.7, -0.12, -0.46]), at(bodyM, [wag * 1.8, 0.16, -0.44]), 0.075, 0.075, 0.095, aim(bodyM, [1, 0, 0]), fur, 2, 0, 1, 0.4);
    const collar = at(bodyM, [0, 0.38, 0.04]);
    tube(add(collar, aim(bodyM, [-0.17, 0, 0.03])), add(collar, aim(bodyM, [0, -0.05, 0.33])), add(collar, aim(bodyM, [0.17, 0, 0.03])), 0.032, 0.032, 0.032, [0, 1, 0], paint("#e8452f"), 3, 0, 1, 0.45);
    blob([0.045, 0, 0], [0, 0.045, 0], [0, 0, 0.02], add(collar, aim(bodyM, [0, -0.09, 0.27])), [0.98, 0.78, 0.24], 3);
  };

  /* ---------- camera ---------- */
  const view = () => {
    const aspect = W / H;
    // Frame the crowd in the lower part of the box. Narrow boxes keep people large and pan along the row.
    const across = 7 + 3.15 * ramp(1.15, 1.5, aspect);
    const span = Math.max(5.75, across / Math.max(aspect, 0.3)) / ((o.zoom / 100) * (1 + 0.12 * push));
    const f = 1 / Math.tan(0.245);
    const far = (span / 2) * f;
    const mid = 0.6 + span * 0.5;
    const eye: Vec = [camX + near.x * 0.35, mid + 0.25 + near.y * 0.12, far];
    const target: Vec = [camX + near.x * 0.08, mid, 0];
    const back = unit(sub(eye, target)), right = unit(cross([0, 1, 0], back)), top = cross(back, right);
    const v = new Float32Array([right[0], top[0], back[0], 0, right[1], top[1], back[1], 0, right[2], top[2], back[2], 0, -dot(right, eye), -dot(top, eye), -dot(back, eye), 1]);
    const n = 1, e = 60;
    const pr = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (e + n) / (n - e), -1, 0, 0, (2 * e * n) / (n - e), 0]);
    return { eye, m: mul(pr, v), right, top, back, half: [aspect / f, 1 / f], room: Math.max(0, 4.4 - (span * aspect) / 2) };
  };
  let cam: ReturnType<typeof view> | null = null;
  /** The point under the pointer, on an upright plane at depth z. */
  const under = (nx: number, ny: number, z: number): Vec => {
    const c = cam!;
    const d = unit(add(add(c.back.map((v) => -v) as Vec, c.right, nx * c.half[0]), c.top, ny * c.half[1]));
    return add(c.eye, d, (z - c.eye[2]) / d[2]);
  };

  /* ---------- drawing ---------- */
  const render = () => {
    if (!gl || !gpu || !cam) return;
    const g = gpu;
    const l = unit([-0.42, 0.62, 0.66]), lx = unit(cross([0, 1, 0], l)), ly = cross(l, lx), c: Vec = [camX, 1.9, 0], w = 5.6, h = 3.9;
    const sun = new Float32Array([lx[0] / w, ly[0] / h, -l[0] / 9, 0, lx[1] / w, ly[1] / h, -l[1] / 9, 0, lx[2] / w, ly[2] / h, -l[2] / 9, 0, -dot(lx, c) / w, -dot(ly, c) / h, dot(l, c) / 9, 1]);
    const room = rgb(o.background);
    for (const [k, crew_, list, n] of [["tube", g.tubes, tubes, 24], ["blob", g.blobs, blobs, 16]] as const) { void k; void n; gl.bindBuffer(gl.ARRAY_BUFFER, crew_.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW); }
    for (const pass of [1, 0]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, pass ? g.fbo : null);
      gl.viewport(0, 0, pass ? SHADOW : canvas.width, pass ? SHADOW : canvas.height);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clearColor(room[0], room[1], room[2], 1);
      gl.clear(pass ? gl.DEPTH_BUFFER_BIT : gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      if (!pass) {
        gl.depthMask(false);
        gl.useProgram(g.wall.p);
        gl.uniform3fv(g.wall.at("room"), room);
        gl.uniform1f(g.wall.at("aspect"), W / H);
        gl.bindVertexArray(g.empty);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.depthMask(true);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, g.tex);
      } else gl.bindTexture(gl.TEXTURE_2D, null);
      const begin = (p: Program) => {
        gl.useProgram(p.p);
        gl.uniformMatrix4fv(p.at("camera"), false, pass ? sun : cam!.m);
        if (!pass) { gl.uniform3fv(p.at("eye"), cam!.eye); gl.uniformMatrix4fv(p.at("sun"), false, sun); gl.uniform1i(p.at("shade"), 0); gl.uniform3fv(p.at("room"), room); }
      };
      for (const kind of ["face", "solid", "top"] as const) {
        const p = g[kind][pass];
        begin(p);
        for (const d of draws) if (d.kind === kind) { gl.uniformMatrix4fv(p.at("m"), false, d.m); if (!pass || kind === "top") d.set(p); gl.bindVertexArray(d.shape.vao); gl.drawElements(gl.TRIANGLES, d.shape.count, gl.UNSIGNED_INT, 0); }
      }
      begin(g.tube[pass]);
      gl.bindVertexArray(g.tubes.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, g.tubes.count, gl.UNSIGNED_SHORT, 0, tubes.length / 24);
      begin(g.blob[pass]);
      gl.bindVertexArray(g.blobs.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, g.blobs.count, gl.UNSIGNED_SHORT, 0, blobs.length / 16);
    }
    gl.bindVertexArray(null);
  };

  const step = (dt: number) => {
    const calm = still.matches;
    if (ready && born < 0) born = time;
    const age = born < 0 ? 0 : time - born;
    // The cheer: up together, one after another, then back to chatting.
    const cycle = 11.5, at0 = 1.6, u = age < at0 ? -1 : (age - at0) % cycle;
    const cheering = o.cheer === "always" ? age > at0 : o.cheer === "now and then" ? u >= 0 && u < 5.4 : false;
    push = calm || !o.pushIn ? 0 : ease(push, cheering ? 1 : 0, cheering ? 0.62 : 0.8, dt);
    near.x = ease(near.x, pointer.on && cam ? clamp((pointer.x - camX) / 4, -1, 1) : 0, 2.5, dt);
    near.y = ease(near.y, pointer.on ? clamp((pointer.y - 2) / 3, -1, 1) : 0, 2.5, dt);
    camX = ease(camX, camTo, 5, dt);
    cam = view();
    camTo = clamp(camTo, -cam.room, cam.room);
    actors.forEach((a, i) => {
      a.rise = calm ? 1 : ready ? Math.min(1, smooth((age - (((i * 5) % 14) * 0.045)) / 0.75)) : 0;
      const lag = ((i * 7) % 14) / 14; // everyone starts at a slightly different moment
      const want = cheering && (o.cheer === "always" ? age - at0 : u) > lag * 0.75 ? 1 : 0;
      a.cheer = calm ? (o.cheer === "always" ? 1 : 0) : clamp(a.cheer + (want ? dt / 0.72 : -dt / 0.9), 0, 1);
      a.on = i === active;
      a.hold = a.on ? Math.max(a.hold, 0.35) : a.hold - dt;
      const go = a.on || a.hold > 0;
      a.since += dt;
      if (calm) { a.w = go ? 1 : 0; a.since = 0.9; } else a.w = clamp(a.w + (go ? dt / 0.42 : -dt / 0.5), 0, 1);
    });
  };
  const build = (dt: number) => {
    tubes.length = blobs.length = 0;
    draws = [];
    CAST.forEach((_, i) => drawPerson(i, dt));
    if (o.dog) drawDog(dt);
  };
  let dirty = true;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (last < 0) last = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!onScreen || !W || !gpu) return;
    if (still.matches) {
      // Reduced motion: people change pose at once, without movement.
      if (dirty && ready) { dirty = false; step(0.01); build(0); render(); }
      return;
    }
    time += dt;
    if (ready && o.livelyIdle && !pointer.on && active < 0) {
      // With nobody pointing, someone acts up every few seconds.
      idle += dt;
      if (idle > 3.1) { idle = 0; pick = (pick + 5) % (CAST.length + (o.dog ? 1 : 0)); const a = actors[pick]; if (Math.abs((pick === DOG ? DOG_X : CAST[pick].x) - camX) < 4.4) { a.since = 0; a.hold = 2.2; } }
    }
    step(dt);
    // The view can glide under a resting mouse, so look again every frame.
    if (mouse && cam) { follow(mouse[0], mouse[1]); react(find(mouse[0], mouse[1])); }
    if (ready) build(dt);
    render();
  };

  /* ---------- pointer and keys ---------- */
  const find = (nx: number, ny: number) => {
    let best = -1, depth = -9, close = 0.34, nearest = -1;
    const test = (i: number, x: number, z: number, wide: number, top: number) => { const q = under(nx, ny, z); const grown = i === active ? 0.08 : 0; if (z > depth && Math.abs(q[0] - x) < wide + grown && q[1] < top + grown) { best = i; depth = z; } const gap = Math.max(Math.abs(q[0] - x) - wide, q[1] - top, 0); if (gap < close) { close = gap; nearest = i; } };
    CAST.forEach((c, i) => test(i, c.x, c.z, 0.44 * c.size * (0.6 + 0.4 * c.wide) + 0.03, (c.name === "Nia" ? 3.42 : 3.26) * c.size));
    if (o.dog) test(DOG, DOG_X, DOG_Z, 0.36, 1.66);
    return best < 0 ? nearest : best; // in a gap, the nearest person answers
  };
  let drag: { id: number; x: number; cam: number; moved: boolean } | null = null;
  const spot = (e: PointerEvent | MouseEvent) => { const r = stage.getBoundingClientRect(); return [((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, 1 - ((e.clientY - r.top) / Math.max(1, r.height)) * 2]; };
  const follow = (nx: number, ny: number) => { if (!cam) return; const q = under(nx, ny, 1.4); Object.assign(pointer, { x: q[0], y: q[1], on: true }); };
  const onMove = (e: PointerEvent) => {
    if (!cam) return;
    const [nx, ny] = spot(e);
    if (drag && drag.id === e.pointerId && cam.room > 0) {
      const dx = nx - drag.x;
      if (Math.abs(dx) > 0.04) drag.moved = true;
      if (drag.moved) camTo = clamp(drag.cam - dx * cam.half[0] * cam.eye[2], -cam.room, cam.room);
    }
    if (e.pointerType !== "mouse" && !drag) return;
    follow(nx, ny);
    if (e.pointerType === "mouse") {
      mouse = [nx, ny];
      if (cam.room > 0 && !drag) camTo = clamp(nx * 1.25, -1, 1) * cam.room; // near a side, the view glides along the row
      react(find(nx, ny));
      stage.style.cursor = active >= 0 ? "pointer" : "";
    }
    idle = 0;
    dirty = true;
  };
  const onDown = (e: PointerEvent) => { const [nx] = spot(e); drag = { id: e.pointerId, x: nx, cam: camTo, moved: false }; };
  const onUp = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && drag && !drag.moved && e.type === "pointerup" && cam) {
      const [nx, ny] = spot(e);
      follow(nx, ny);
      const i = find(nx, ny);
      active = -1;
      if (i >= 0) { react(i); actors[i].since = 0; actors[i].hold = 2.6; active = -1; }
      setTimeout(() => { pointer.on = false; }, 2200);
      dirty = true;
    }
    drag = null;
  };
  const onLeave = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; drag = null; mouse = null; pointer.on = false; active = -1; idle = 0; dirty = true; };
  // Left to right, as people see the row.
  const row = () => [...CAST.map((c, i) => [c.x, i]), ...(o.dog ? [[DOG_X, DOG]] : [])].sort((a, b) => a[0] - b[0]).map((v) => v[1]);
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const r = row(), n = r.indexOf(active);
    mouse = null;
    pointer.on = false;
    react(r[n < 0 ? (by > 0 ? 0 : r.length - 1) : (n + by + r.length) % r.length]);
    camTo = active === DOG ? DOG_X : CAST[active].x;
    dirty = true;
  };
  const onBlur = () => { active = -1; dirty = true; };
  const onLost = (e: Event) => { e.preventDefault(); gpu = null; ready = false; };
  const onRestored = () => { gpu = setup(); if (gpu && pieces) { for (const [k, m] of Object.entries(pieces)) gpu.parts[k] = mesh(m); ready = true; } };

  const layout = () => {
    W = root.clientWidth;
    H = root.clientHeight;
    copy.style.color = o.textColor;
    heading.textContent = o.heading;
    note.textContent = o.note;
    heading.style.display = o.heading ? "" : "none";
    note.style.display = o.note ? "" : "none";
    heading.style.fontSize = `${clamp(Math.min(W * 0.062, H * 0.105), 24, 84)}px`;
    note.style.fontSize = `${clamp(W * 0.0155, 14, 21)}px`;
    if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    dirty = true;
    cam = view();
    if (!still.matches) render();
  };

  if (getComputedStyle(root).position === "static") root.style.position = "relative";
  stage.tabIndex = 0;
  stage.setAttribute("role", "group");
  stage.setAttribute("aria-label", "A crowd of cheering people. Use the left and right arrow keys to greet each one.");
  const ro = new ResizeObserver(layout);
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; });
  layout();
  sculpt();
  ro.observe(root);
  io.observe(root);
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("pointerup", onUp);
  stage.addEventListener("pointercancel", onUp);
  stage.addEventListener("pointerleave", onLeave);
  stage.addEventListener("keydown", onKey);
  stage.addEventListener("blur", onBlur);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  raf = requestAnimationFrame(frame);

  return {
    update(next: Required<CheeringCrowdProps>) { o = next; layout(); },
    destroy() {
      gone = true;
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

export default function CheeringCrowd({
  heading = "The whole gang is here",
  note = "Say hello to each of them.",
  textColor = "#ffffff",
  background = "#2c8a5f",
  palette = "bright",
  cheer = "now and then",
  energy = 1,
  zoom = 100,
  pushIn = true,
  lookAtPointer = true,
  livelyIdle = true,
  dog = true,
}: CheeringCrowdProps) {
  const ref = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof mountCheeringCrowd> | null>(null);

  useEffect(() => {
    const options = { heading, note, textColor, background, palette, cheer, energy, zoom, pushIn, lookAtPointer, livelyIdle, dog };
    if (engine.current) engine.current.update(options);
    else if (ref.current) engine.current = mountCheeringCrowd(ref.current, options);
  }, [heading, note, textColor, background, palette, cheer, energy, zoom, pushIn, lookAtPointer, livelyIdle, dog]);

  useEffect(
    () => () => {
      engine.current?.destroy();
      engine.current = null;
    },
    [],
  );

  return <div ref={ref} style={{ position: "relative", width: "100%", height: "100%", minHeight: 260, overflow: "hidden" }} />;
}
