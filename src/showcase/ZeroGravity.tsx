"use client";
import { useEffect, useRef } from "react";

export type ZeroGravityProps = {
  outfit?: string;
  shoes?: string;
  skin?: string;
  hair?: string;
  accent?: string;
  glow?: string;
  background?: string;
  size?: number;
  float?: number;
  follow?: number;
  weightless?: boolean;
  entrance?: boolean;
  room?: boolean;
  posters?: boolean;
  posterWords?: string;
  drift?: number;
};

/* engine:start */
// The figure is sculpted once and shared by every canvas on the page.
let zeroGravitySculpture: Promise<{ look: number; paint: string | number[]; data: Float32Array; index: Uint32Array }[]> | null = null;

/** Draws a floating figure into a canvas. No dependencies; returns update() and destroy(). */
function mountZeroGravity(canvas: HTMLCanvasElement, initial: Required<ZeroGravityProps>) {
  type Vec = [number, number, number];
  type Field = (x: number, y: number, z: number) => number;
  type Ctx = CanvasRenderingContext2D;
  type Part = { field: Field; min: Vec; max: Vec; step: number; look: number; paint: keyof ZeroGravityProps | Vec; bones: number[] };
  type Piece = { look: number; paint: string | number[]; data: Float32Array; index: Uint32Array };
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let o = initial;

  /* ---------- small vector helpers ---------- */
  const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a: Vec): Vec => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
  const ramp = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /** Smooth union: blends two shapes over a distance k. */
  const blend = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

  /* ---------- skeleton, already in the leaping pose ---------- */
  const J: Record<string, Vec> = {
    hips: [0, -0.05, 0], spine: [0, 0.35, 0], chest: [0, 0.8, 0], neck: [0.01, 1.2, -0.01], head: [0.03, 1.36, 0.01],
    clavL: [0.12, 1.05, 0], armL: [0.4, 1.05, 0], elbowL: [0.97, 1.12, 0.16], wristL: [1.4, 1.68, 0.36],
    clavR: [-0.12, 1.05, 0], armR: [-0.4, 1.05, 0], elbowR: [-0.98, 0.9, 0.12], wristR: [-1.3, 1.52, 0.34],
    thighL: [0.21, -0.12, 0.02], kneeL: [1.0, -0.42, 0.6], ankleL: [0.98, -1.12, 0.0],
    thighR: [-0.19, -0.14, 0], kneeR: [-0.4, -1.04, 0.34], ankleR: [0.08, -1.84, -0.1],
  };
  // name, parent, chain, lag, amplitude, reaction to spin, stiffness
  type Bone = { at: Vec; parent: number; chain: number; lag: number; amp: Vec; air: Vec; stiff: number };
  const bone = (at: Vec, parent: number, chain: number, lag: number, amp: Vec, air: Vec, stiff: number): Bone => ({ at, parent, chain, lag, amp, air, stiff });
  const arm = (s: string, t: number, chain: number, first: number) => [
    bone(J["clav" + s], 2, chain, 0, [0.033, 0.015, 0.058 * t], [-0.045, 0, 0.06 * t], 28),
    bone(J["arm" + s], first, chain, 0.25, [0.13, 0.065, 0.16 * t], [-0.24, 0, 0.18 * t], 22),
    bone(J["elbow" + s], first + 1, chain, 0.65, [0.16, 0.08, 0.19 * t], [-0.21, 0, 0.15 * t], 15),
    bone(J["wrist" + s], first + 2, chain, 1.1, [0.22, 0.13, 0.22 * t], [-0.27, 0, 0.18 * t], 10),
  ];
  const leg = (s: string, t: number, chain: number, first: number) => [
    bone(J["thigh" + s], 0, chain, 0, [0.11, 0.05, 0.08 * t], [0.15, 0, 0.045 * t], 20),
    bone(J["knee" + s], first, chain, 0.5, [0.16, 0.05, 0.065 * t], [0.21, 0, 0], 14),
    bone(J["ankle" + s], first + 1, chain, 1, [0.22, 0.065, 0.095 * t], [0.24, 0, 0], 10),
  ];
  const BONES: Bone[] = [
    bone(J.hips, -1, 0, 0, [0.025, 0.033, 0.033], [0.045, 0, 0], 30),
    bone(J.spine, 0, 0, 0.3, [0.04, 0.033, 0.033], [0.06, 0, 0], 26),
    bone(J.chest, 1, 0, 0.6, [0.048, 0.048, 0.033], [0.075, 0, 0], 22),
    bone(J.neck, 2, 1, 0, [0.035, 0.05, 0.02], [-0.04, 0, 0], 20),
    bone(J.head, 3, 1, 0.5, [0.05, 0.09, 0.03], [-0.06, 0, 0], 16),
    ...arm("L", 1, 2, 5), ...arm("R", -1, 3, 9), ...leg("L", 1, 4, 13), ...leg("R", -1, 5, 16),
  ];
  // Six slow waves, one per chain: radians per second and starting phase.
  const CHAINS = [[0.53, 0], [0.33, 5.1], [0.78, 1.3], [0.71, 3.9], [0.63, 0.7], [0.58, 2.4]];
  const AXIS_PHASE = [0, 2.3, 4.1];
  // The stretch of body that each bone carries, for skinning.
  const REACH: [Vec, Vec][] = [
    [[0, -0.2, 0], J.spine], [J.spine, J.chest], [J.chest, [0, 1.12, 0]], [J.neck, J.head], [J.head, [0.05, 1.8, 0.05]],
    [[0.15, 1.02, 0], J.armL], [J.armL, J.elbowL], [J.elbowL, J.wristL], [J.wristL, add(J.wristL, [0.1, 0.3, 0])],
    [[-0.15, 1.02, 0], J.armR], [J.armR, J.elbowR], [J.elbowR, J.wristR], [J.wristR, add(J.wristR, [-0.1, 0.3, 0])],
    [J.thighL, J.kneeL], [J.kneeL, J.ankleL], [J.ankleL, add(J.ankleL, [0.2, -0.2, 0.2])],
    [J.thighR, J.kneeR], [J.kneeR, J.ankleR], [J.ankleR, add(J.ankleR, [0, -0.3, 0.2])],
  ];

  /* ---------- sculpting: shapes as distance fields ---------- */
  const wob = (x: number, y: number, z: number) => Math.sin(x * 1.7 + Math.sin(y * 2.3 + z)) + Math.sin(y * 2.1 + Math.sin(z * 1.9 + x * 1.3)) + Math.sin(z * 2.3 + Math.sin(x * 2.1 + y * 0.7));
  /** Heavy cloth: rounded puffs between soft creases. `wave` runs across the folds. */
  const puff = (wave: number) => Math.sqrt(Math.sin(wave) ** 2 + 0.08) - 0.64;
  const cone = (a: Vec, b: Vec, ra: number, rb: number): Field => {
    const d = sub(b, a);
    const dd = dot(d, d);
    return (x, y, z) => {
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      const t = clamp((px * d[0] + py * d[1] + pz * d[2]) / dd, 0, 1);
      return Math.hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - (ra + (rb - ra) * t);
    };
  };
  const ball = (c: Vec, r: Vec): Field => (x, y, z) => {
    const px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2];
    const k = Math.hypot(px, py, pz);
    return ((k - 1) * k) / (Math.hypot(px / r[0], py / r[1], pz / r[2]) || 1e-6);
  };
  /** A sleeve or trouser leg: radius follows `widths`, with folds that gather toward its ends. */
  const tube = (a: Vec, b: Vec, widths: number[], gather: [number, number], seed: number): Field => {
    const d = sub(b, a);
    const len = Math.hypot(d[0], d[1], d[2]);
    const n = unit(d);
    const side = unit(cross(n, [0.31, 0.2, 0.93]));
    return (x, y, z) => {
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      const s = px * n[0] + py * n[1] + pz * n[2];
      const t = clamp(s / len, 0, 1);
      const qx = px - n[0] * t * len, qy = py - n[1] * t * len, qz = pz - n[2] * t * len;
      const f = t * (widths.length - 1);
      const i = Math.min(widths.length - 2, Math.floor(f));
      const k = f - i;
      const r = widths[i] + (widths[i + 1] - widths[i]) * k * k * (3 - 2 * k);
      const q = Math.hypot(qx, qy, qz);
      if (q - r > 0.16) return q - r - 0.03;
      const round = (qx * side[0] + qy * side[1] + qz * side[2]) / (q + 0.02);
      const drift = wob(x * 2.1 + seed, y * 2.1, z * 2.1);
      const patch = clamp(0.55 + 0.45 * wob(x * 3.1, y * 3.1 + seed * 2, z * 3.1), 0, 1.2);
      const where = gather[0] * (1 - ramp(0, 0.5, t)) + gather[1] * ramp(0.45, 1, t);
      const across = puff(s * 13 + 2.2 * round + 1.5 * drift);
      const slant = puff(s * 8 - 3.4 * round * r * 4 + 1.2 * drift + seed);
      const loose = 0.02 * wob(x * 2.7, y * 2.5 + seed, z * 2.7);
      return q - r - loose - 0.05 * where * patch * across - 0.026 * (1.2 - patch) * slant;
    };
  };
  const box = (c: Vec, ax: [Vec, Vec, Vec], h: Vec, r: number): Field => (x, y, z) => {
    const p: Vec = [x - c[0], y - c[1], z - c[2]];
    const q = [Math.abs(dot(p, ax[0])) - h[0] + r, Math.abs(dot(p, ax[1])) - h[1] + r, Math.abs(dot(p, ax[2])) - h[2] + r];
    return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(q[0], q[1], q[2]), 0) - r;
  };
  const join = (k: number, ...f: Field[]): Field => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = blend(d, f[i](x, y, z), k); return d; };

  const hoodie = (): Field => {
    const arms = [
      tube(J.armL, J.elbowL, [0.25, 0.235, 0.235], [0.6, 1], 1), tube(J.elbowL, J.wristL, [0.235, 0.225, 0.225, 0.215, 0.115], [1, 1.1], 4),
      tube(J.armR, J.elbowR, [0.25, 0.235, 0.235], [0.6, 1], 7), tube(J.elbowR, J.wristR, [0.235, 0.225, 0.225, 0.215, 0.115], [1, 1.1], 11),
    ];
    const hood = [cone([-0.25, 1.24, -0.06], [-0.015, 1.1, 0.24], 0.1, 0.07), cone([0.27, 1.24, -0.06], [0.015, 1.1, 0.24], 0.1, 0.07), cone([-0.23, 1.25, -0.12], [0.25, 1.25, -0.12], 0.14, 0.14), ball([0.01, 1.05, -0.32], [0.29, 0.26, 0.16])];
    return (x, y, z) => {
      // body: wide at the chest, ballooning over a tight waistband
      const h = clamp((y + 0.02) / 1.1, 0, 1);
      const w = 0.4 + 0.055 * Math.sin(Math.min(1, h * 1.7) * Math.PI * 0.62) + 0.02 * h - 0.14 * ramp(0.84, 1.04, h) - 0.12 * (1 - ramp(0.04, 0.17, h));
      const e = Math.hypot(x, z * 1.28) - w;
      const cy = y > 1.08 ? y - 1.08 : y < -0.02 ? -0.02 - y : 0;
      let body = cy > 0 ? Math.hypot(Math.max(e, 0), cy) + Math.min(Math.max(e, -cy), 0) : e * 0.86;
      if (body < 0.2) {
        const patch = clamp(0.5 + 0.45 * wob(x * 2.6 + 9, y * 2.6, z * 2.6), 0, 1.2);
        const drape = puff(y * 11 + 2.4 * x + 1.4 * wob(x * 2 + 3, y * 1.8, z * 2));
        const pull = puff((x * 1.1 - y) * 6.5 + 1.6 * wob(x * 1.7, y * 1.7 + 5, z * 1.7));
        const low = (1 - ramp(0.2, 0.6, h)) * ramp(0.09, 0.17, h);
        body -= low * 0.05 * drape * (0.4 + patch) + ramp(0.35, 0.7, h) * 0.024 * pull * patch + 0.016 * wob(x * 2.6, y * 2.4, z * 2.6);
        // ribbed waistband
        if (h < 0.09) body += 0.004 * Math.sin(Math.atan2(z * 1.28, x) * 70);
      }
      let d = body;
      for (const f of arms) d = blend(d, f(x, y, z), 0.11);
      if (y > 0.75) for (const f of hood) d = blend(d, f(x, y, z), 0.035);
      // front pocket, a slightly raised panel
      const pw = 0.24 - 0.1 * ramp(0.32, 0.52, y);
      if (z > 0 && y > 0.1 && y < 0.6) d = Math.min(d, Math.max(body - 0.018, Math.abs(x) - pw, 0.16 - y, y - 0.5));
      return d;
    };
  };
  const trousers = (): Field => {
    const parts = [
      tube(J.thighL, J.kneeL, [0.25, 0.27, 0.265, 0.25], [0.8, 1], 21), tube(J.kneeL, J.ankleL, [0.25, 0.25, 0.265, 0.25, 0.15], [1, 1.5], 25),
      tube(J.thighR, J.kneeR, [0.25, 0.265, 0.26, 0.245], [0.8, 1], 31), tube(J.kneeR, J.ankleR, [0.245, 0.25, 0.265, 0.25, 0.15], [1, 1.5], 36),
    ];
    const hips = ball([0, 0.02, 0], [0.33, 0.27, 0.27]);
    const pocket = (a: Vec, b: Vec, out: Vec) => { const n = unit(sub(b, a)); const w = unit(sub(out, [n[0] * dot(out, n), n[1] * dot(out, n), n[2] * dot(out, n)])); return box(add(add(a, sub(b, a), 0.62), w, 0.245), [n, cross(n, w), w], [0.15, 0.13, 0.05], 0.025); };
    const pockets = [pocket(J.thighL, J.kneeL, [0.25, 0.75, 0.6]), pocket(J.thighR, J.kneeR, [-1, 0, 0.35])];
    return (x, y, z) => {
      let d = hips(x, y, z);
      for (const f of parts) d = blend(d, f(x, y, z), 0.1);
      for (const f of pockets) d = blend(d, f(x, y, z), 0.02);
      return d;
    };
  };
  const hand = (wrist: Vec, forward: Vec, palm: Vec, thumb: number, curl: number): Field => {
    const f = unit(forward);
    const n = unit(add(palm, f, -dot(palm, f)));
    const s = cross(f, n).map((v) => v * thumb) as Vec;
    const Z = 1.16;
    const at = (a: number, b: number, c = 0): Vec => add(add(add(wrist, f, a * Z), s, b * Z), n, c * Z);
    const parts: Field[] = [cone(at(-0.045, 0), at(0.06, 0), 0.062, 0.07), box(at(0.145, 0.0), [f, s, n], [0.116, 0.112, 0.041], 0.039)];
    const long = [0.133, 0.156, 0.148, 0.116];
    for (let i = 0; i < 4; i++) {
      const lean = -0.3 + i * 0.2;
      const c = curl * (0.6 + 0.25 * i);
      const a = at(0.215 - Math.abs(i - 1.3) * 0.012, 0.074 - i * 0.05);
      const go = unit(add(add(f, s, -lean), n, c * 0.35));
      const b = add(a, go, long[i]);
      const e = add(b, unit(add(add(f, s, -lean * 0.8), n, c)), long[i] * 0.85);
      parts.push(cone(a, b, 0.033, 0.029), cone(b, e, 0.029, 0.023));
    }
    const a = at(0.05, 0.075, 0.012);
    const b = add(a, unit(add(add(f, s, 1.05), n, 0.3)), 0.13);
    parts.push(cone(a, b, 0.043, 0.034), cone(b, add(b, unit(add(f, s, 0.45)), 0.1), 0.034, 0.026));
    return join(0.026, ...parts);
  };
  // The head has its own axes so it can look to one side.
  const HEAD: Vec = [0.05, 1.63, 0.05];
  const face = unit([0.5, -0.06, 0.86]);
  const crown = unit(add([0.06, 1, 0], face, -dot([0.06, 1, 0], face)));
  const ear = cross(crown, face);
  const inHead = (f: Field): Field => (x, y, z) => {
    const p: Vec = [x - HEAD[0], y - HEAD[1], z - HEAD[2]];
    return f(dot(p, ear), dot(p, crown), dot(p, face));
  };
  const skull = (() => {
    const a = ball([0, 0.04, -0.02], [0.222, 0.26, 0.255]);
    const b = ball([0, -0.1, 0.06], [0.158, 0.2, 0.175]);
    const nose = [cone([0, 0.01, 0.222], [0, -0.068, 0.262], 0.02, 0.031), ball([0.026, -0.078, 0.238], [0.022, 0.018, 0.024]), ball([-0.026, -0.078, 0.238], [0.022, 0.018, 0.024])];
    const chin = ball([0, -0.255, 0.15], [0.06, 0.045, 0.05]);
    const brow = ball([0, 0.055, 0.2], [0.13, 0.03, 0.045]);
    return (x: number, y: number, z: number) => { let d = blend(a(x, y, z), b(x, y, z), 0.09); d = blend(d, chin(x, y, z), 0.05); d = blend(d, brow(x, y, z), 0.05); for (const f of nose) d = blend(d, f(x, y, z), 0.028); return d; };
  })();
  const curls = (x: number, y: number, z: number) => {
    const base = ball([0, 0.13, -0.075], [0.325, 0.275, 0.315])(x, y, z);
    if (base > 0.12) return base - 0.05;
    const wx = x + 0.03 * Math.sin(y * 19 + 1), wy = y + 0.03 * Math.sin(z * 17 + 2), wz = z + 0.03 * Math.sin(x * 21);
    const lump = Math.sin(wx * 34) * Math.sin(wy * 34 + 1) * Math.sin(wz * 34 + 2) + 0.5 * Math.sin(wx * 61 + 1) * Math.sin(wy * 58) * Math.sin(wz * 63);
    const open = 0.235 - Math.hypot(x * 0.96, (y + 0.085) * 0.86, z - 0.245); // keeps the face clear
    return Math.max(base - 0.027 * lump, open);
  };
  const foot = (ankle: Vec, forward: Vec, up: Vec) => {
    const f = unit(forward);
    const u = unit(add(up, f, -dot(up, f)));
    const Z = 1.28;
    const s = cross(u, f);
    const at = (a: number, b: number, c = 0): Vec => add(add(add(ankle, f, a * Z), u, b * Z), s, c * Z);
    const local = (g: Field): Field => (x, y, z) => { const p: Vec = [x - ankle[0], y - ankle[1], z - ankle[2]]; return g(dot(p, f) / Z, dot(p, u) / Z, dot(p, s) / Z) * Z; };
    const upper = join(0.07, cone(at(-0.1, -0.13), at(0.14, -0.13), 0.14, 0.14), cone(at(0.1, -0.13), at(0.37, -0.165), 0.14, 0.12), cone(at(-0.03, 0.04), at(-0.02, -0.12), 0.125, 0.14), cone(at(0.06, 0.02), at(0.2, -0.07), 0.062, 0.076));
    const panels: Field = local((x, y, z) => {
      let d = 9;
      for (let i = 0; i < 4; i++) d = Math.min(d, cone([0.075 + i * 0.043, 0.066 - i * 0.03, 0], [0.095 + i * 0.043, 0.03 - i * 0.03, 0.066], 0.0115, 0.0105)(x, y, Math.abs(z)));
      return d;
    });
    const sole = local((x, y, z) => {
      const t = clamp((x + 0.12) / 0.53, 0, 1);
      const mid = -0.235 + 0.035 * t * t;
      const w = 0.102 + 0.022 * Math.sin(t * 5.4 + 0.4);
      const px = x - (-0.12 + 0.53 * t);
      const flat = Math.hypot(px, z) - w;
      const q = [flat + 0.03, Math.abs(y - mid) - 0.058 + 0.03];
      const groove = 0.007 * Math.sin(x * 78) * ramp(0.01, -0.03, y - mid);
      return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(q[0], q[1]), 0) - 0.03 + groove;
    });
    return { upper, panels, sole };
  };
  const footL = foot(J.ankleL, [0.8, -0.5, 0.34], [0.35, 0.8, 0.35]);
  const footR = foot(J.ankleR, [-0.42, -0.86, 0.3], [-0.62, 0.42, 0.55]);
  const around = (c: Vec, r: number): [Vec, Vec] => [[c[0] - r, c[1] - r, c[2] - r], [c[0] + r, c[1] + r, c[2] + r]];
  const part = (field: Field, [min, max]: [Vec, Vec], step: number, look: number, paint: Part["paint"], bones: number[]): Part => ({ field, min, max, step, look, paint, bones });
  // look: 0 cloth, 1 skin, 2 rubber and vinyl, 3 hair, 4 lens, 5 plain
  const HEADBOX = around([0.05, 1.68, 0.03], 0.5);
  const PARTS = (): Part[] => [
    part(hoodie(), [[-1.62, -0.2, -0.55], [1.7, 1.85, 0.65]], 0.0235, 0, "outfit", [0, 1, 2, 5, 6, 7, 9, 10, 11]),
    part(trousers(), [[-0.85, -2.05, -0.5], [1.4, 0.35, 1.05]], 0.0235, 0, "outfit", [0, 13, 14, 16, 17]),
    part((x, y, z) => blend(inHead(skull)(x, y, z), cone([0.04, 1.5, 0.0], [0.0, 1.05, -0.03], 0.112, 0.125)(x, y, z), 0.05), [[-0.3, 0.98, -0.35], [0.42, 1.98, 0.42]], 0.0125, 1, "skin", [3, 4]),
    part(hand(J.wristL, [0.42, 0.88, 0.06], [-0.15, 0.1, 1], -1, 0.45), around(add(J.wristL, [0.09, 0.19, 0.05]), 0.42), 0.0115, 1, "skin", [8]),
    part(hand(J.wristR, [-0.4, 0.9, 0.08], [0.2, 0.1, 1], 1, 0.7), around(add(J.wristR, [-0.09, 0.19, 0.05]), 0.42), 0.0115, 1, "skin", [12]),
    part(inHead(curls), HEADBOX, 0.0135, 3, "hair", [4]),
    part(inHead((x, y, z) => {
      const band = Math.max(Math.hypot(Math.hypot(x, (y - 0.05) * 0.94) - 0.36, z * 0.55 + 0.012) - 0.023, -0.02 - y);
      const ax = Math.abs(x);
      const cup = (c: number, r: number, h: number, k: number) => { const q = [Math.hypot(y + 0.03, (z + 0.02) * 1.08) - r + k, Math.abs(ax - c) - h + k]; return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(q[0], q[1]), 0) - k; };
      return Math.min(band, cup(0.335, 0.112, 0.045, 0.022), cup(0.378, 0.074, 0.014, 0.01));
    }), HEADBOX, 0.0115, 2, "accent", [4]),
    part(inHead((x, y, z) => {
      const ax = Math.abs(x);
      const ring = Math.hypot(Math.hypot(ax - 0.09, y - 0.008) - 0.08, z - 0.274 + ax * ax * 1.4) - 0.0105;
      const bridge = Math.hypot(Math.max(ax - 0.016, 0), y - 0.022, z - 0.277) - 0.0095;
      return Math.min(ring, bridge, cone([0.168, 0.02, 0.232], [0.232, 0.02, -0.02], 0.0095, 0.0095)(ax, y, z));
    }), HEADBOX, 0.0085, 2, [0.09, 0.09, 0.12], [4]),
    part(inHead((x, y, z) => { const ax = Math.abs(x); return Math.max(Math.hypot(ax - 0.09, y - 0.008) - 0.08, Math.abs(z - 0.272 + ax * ax * 1.4) - 0.006); }), HEADBOX, 0.0062, 4, "accent", [4]),
    part(inHead((x, y, z) => { const ax = Math.abs(x); return Math.min(cone([0, -0.157, 0.236], [0.04, -0.15, 0.228], 0.0095, 0.008)(ax, y, z), cone([0.04, -0.15, 0.228], [0.078, -0.132, 0.206], 0.008, 0.004)(ax, y, z), cone([0, -0.172, 0.234], [0.045, -0.162, 0.224], 0.0108, 0.008)(ax, y, z)); }), around([0.17, 1.47, 0.25], 0.13), 0.0055, 1, [0.62, 0.23, 0.2], [4]),
    part(inHead((x, y, z) => { const ax = Math.abs(x); return Math.min(cone([0.045, 0.108, 0.262], [0.092, 0.124, 0.24], 0.011, 0.012)(ax, y, z), cone([0.092, 0.124, 0.24], [0.138, 0.11, 0.205], 0.012, 0.007)(ax, y, z)); }), HEADBOX, 0.0085, 3, "hair", [4]),
    part((x, y, z) => { const ax = Math.abs(x); return Math.min(cone([0.07, 1.08, 0.31], [0.085, 0.94, 0.368], 0.0135, 0.0135)(ax, y, z), cone([0.085, 0.94, 0.368], [0.098, 0.74, 0.385], 0.0135, 0.0135)(ax, y, z), cone([0.098, 0.74, 0.385], [0.099, 0.69, 0.387], 0.019, 0.019)(ax, y, z)); }, [[-0.14, 0.64, 0.25], [0.14, 1.12, 0.45]], 0.0085, 5, [0.97, 0.96, 0.93], [2]),
    ...[[footL, 15, J.ankleL], [footR, 18, J.ankleR]].flatMap((r) => {
      const [f, b, at] = r as [typeof footL, number, Vec];
      const area = around(add(at, b === 15 ? [0.16, -0.22, 0.02] : [-0.06, -0.27, -0.04]), 0.62);
      return [part(f.upper, area, 0.0155, 2, "shoes", [b]), part(f.sole, area, 0.0145, 2, [0.96, 0.94, 0.9], [b]), part(f.panels, area, 0.0115, 5, [0.98, 0.97, 0.94], [b])];
    }),
  ];
  // A rough body for soft contact shading.
  const mass: Field = (() => {
    const l: Field[] = [cone([0, 0, 0], [0, 0.95, 0], 0.27, 0.3), inHead(ball([0, 0.06, -0.03], [0.27, 0.3, 0.29]))];
    for (const [a, b, r] of [["armL", "elbowL", 0.2], ["elbowL", "wristL", 0.17], ["armR", "elbowR", 0.2], ["elbowR", "wristR", 0.17], ["thighL", "kneeL", 0.23], ["kneeL", "ankleL", 0.21], ["thighR", "kneeR", 0.23], ["kneeR", "ankleR", 0.21]] as const) l.push(cone(J[a], J[b], r, r));
    return (x, y, z) => { let d = 9; for (const f of l) d = Math.min(d, f(x, y, z)); return d; };
  })();

  /* ---------- turning a field into a mesh (surface nets), once ---------- */
  const STRIDE = 15; // position 3, normal 3, shade 1, bones 4, weights 4
  let slice = performance.now();
  const turnstile = new MessageChannel();
  /** Hands the page back to the browser once this slice of work has run long enough. */
  const breathe = async () => {
    if (performance.now() - slice < 10) return;
    await new Promise((r) => { turnstile.port1.onmessage = r; turnstile.port2.postMessage(0); });
    slice = performance.now();
  };
  const bake = async (p: Part): Promise<Piece> => {
    const { field, min } = p;
    const h = p.step * (window.matchMedia("(pointer: coarse)").matches ? 1.25 : 1); // lighter on phones
    const n = [0, 1, 2].map((i) => Math.ceil((p.max[i] - min[i]) / h) + 1);
    const [nx, ny, nz] = n;
    const v = new Float32Array(nx * ny * nz).fill(1);
    const B = 6;
    const near = B * h * 0.5 * 1.7321 * 1.35 + 0.03;
    // Only cells close to the surface are worked out; whole empty blocks are skipped.
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) {
      await breathe();
      for (let i = 0; i < nx; i += B) {
      const c = field(min[0] + (i + B / 2) * h, min[1] + (j + B / 2) * h, min[2] + (k + B / 2) * h);
      const skip = Math.abs(c) > near;
      for (let c2 = k; c2 < Math.min(k + B, nz); c2++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) v[a + nx * (b + ny * c2)] = skip ? c : field(min[0] + a * h, min[1] + b * h, min[2] + c2 * h);
      }
    }
    const slot = new Int32Array(nx * ny * nz).fill(-1);
    const out: number[] = [];
    const index: number[] = [];
    const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    let count = 0;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) {
      if (j % 16 === 0) await breathe();
      for (let i = 0; i < nx - 1; i++) {
      const at = i + nx * (j + ny * k);
      let bits = 0;
      for (let c = 0; c < 8; c++) if (v[at + corner[c]] < 0) bits |= 1 << c;
      if (bits === 0 || bits === 255) continue;
      let x = 0, y = 0, z = 0, m = 0;
      for (const [a, b] of edges) {
        if (((bits >> a) & 1) === ((bits >> b) & 1)) continue;
        const va = v[at + corner[a]], vb = v[at + corner[b]];
        const t = va / (va - vb);
        x += (a & 1) + ((b & 1) - (a & 1)) * t;
        y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
        z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
        m++;
      }
      let q: Vec = [min[0] + (i + x / m) * h, min[1] + (j + y / m) * h, min[2] + (k + z / m) * h];
      const e = h * 0.55;
      const g = unit([field(q[0] + e, q[1], q[2]) - field(q[0] - e, q[1], q[2]), field(q[0], q[1] + e, q[2]) - field(q[0], q[1] - e, q[2]), field(q[0], q[1], q[2] + e) - field(q[0], q[1], q[2] - e)]);
      q = add(q, g, clamp(-field(q[0], q[1], q[2]), -h * 0.4, h * 0.4));
      let shade = 1;
      for (const r of [0.07, 0.16, 0.32]) { const s = add(q, g, r); shade -= clamp(r - mass(s[0], s[1], s[2]), 0, r) * (0.09 / r) * 4; }
      // Each point follows the bones nearest to it.
      const pull = p.bones.map((b) => { const [s, t] = REACH[b]; return [b, Math.exp(-15 * cone(s, t, 0, 0)(q[0], q[1], q[2]))]; }).sort((a, b) => b[1] - a[1]).slice(0, 4);
      while (pull.length < 4) pull.push([0, 0]);
      const sum = pull.reduce((s, w) => s + w[1], 0) || 1;
      out.push(q[0], q[1], q[2], g[0], g[1], g[2], clamp(shade, 0.25, 1), pull[0][0], pull[1][0], pull[2][0], pull[3][0], pull[0][1] / sum, pull[1][1] / sum, pull[2][1] / sum, pull[3][1] / sum);
      slot[at] = count++;
      }
    }
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c); };
    const X = 1, Y = nx, Z = nx * ny;
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const at = i + nx * (j + ny * k);
      const s = v[at] < 0;
      if (s !== v[at + X] < 0) quad(slot[at - Y - Z], slot[at - Z], slot[at - Y], slot[at], !s);
      if (s !== v[at + Y] < 0) quad(slot[at - X - Z], slot[at - X], slot[at - Z], slot[at], !s);
      if (s !== v[at + Z] < 0) quad(slot[at - X - Y], slot[at - Y], slot[at - X], slot[at], !s);
    }
    return { look: p.look, paint: p.paint, data: new Float32Array(out), index: new Uint32Array(index) };
  };

  /* ---------- shaders ---------- */
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  const BODY_VERT = `#version 300 es
in vec3 p; in vec3 n; in float shade; in vec4 bone; in vec4 weight;
uniform mat4 bones[19]; uniform mat4 group; uniform mat4 camera; uniform float time; uniform float cloth;
out vec3 vN; out vec3 vW; out vec3 vRest; out vec3 vPosed; out float vShade;
void main() {
  mat4 m = bones[int(bone.x)] * weight.x + bones[int(bone.y)] * weight.y + bones[int(bone.z)] * weight.z + bones[int(bone.w)] * weight.w;
  float away = smoothstep(.1, .5, length(p.xz));
  vec3 q = p + n * cloth * away * (.012 * sin(dot(p, vec3(5., 9., 3.)) - time * 2.1) + .008 * sin(dot(p, vec3(-8., 6., 7.)) - time * 3.1 + 1.3));
  vec4 posed = m * vec4(q, 1.);
  vPosed = posed.xyz; vRest = p; vShade = shade;
  vec4 w = group * posed;
  vW = w.xyz; vN = mat3(group) * mat3(m) * n;
  gl_Position = camera * w;
}`;
  const BODY_FRAG = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vW; in vec3 vRest; in vec3 vPosed; in float vShade;
uniform vec3 base; uniform vec3 glow; uniform vec3 eye; uniform int look; uniform float front;
out vec4 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grain(vec3 p) { return sin(p.x + sin(p.y * 1.3 + p.z)) * sin(p.y + sin(p.z * 1.1 + p.x)) * sin(p.z + sin(p.x * 1.2 + p.y)); }
float relief(vec3 p) { return grain(p * 11.) * .6 + grain(p * 23. + 4.) * .3; }
void main() {
  // The entrance: the figure is printed from the top down in small blocks.
  float burn = 0.;
  if (front > -9.) {
    vec2 cell = floor(vPosed.xy / vec2(.05, .024));
    float above = vPosed.y - front - (hash(vec2(cell.x, 3.)) - .5) * .22;
    if (above < 0. || (above < .85 && hash(cell) > smoothstep(-.1, .8, above))) discard;
    burn = 1. - smoothstep(.0, 1.4, above);
  }
  vec3 N = normalize(vN);
  vec3 V = normalize(eye - vW);
  if (look == 0) {
    const float e = .012;
    float r = relief(vRest);
    N = normalize(N - .017 / e * .25 * (vec3(relief(vRest + vec3(e, 0., 0.)), relief(vRest + vec3(0., e, 0.)), relief(vRest + vec3(0., 0., e))) - r));
  }
  vec3 L = normalize(vec3(-.45, .75, .62));
  float key = clamp(dot(N, L) * .5 + .5, 0., 1.);
  key = key * key;
  float up = N.y * .5 + .5;
  float facing = clamp(dot(N, V), 0., 1.);
  float ao = vShade;
  vec3 light = mix(vec3(.24, .24, .31), vec3(.47, .48, .52), up) * ao + vec3(.86, .84, .80) * key * mix(ao, 1., .35);
  vec3 c = base * light;
  vec3 H = normalize(L + V);
  float edge = pow(1. - facing, 3.);
  if (look == 0) c += (base * .5 + .06) * edge * .55 * ao;
  if (look == 1) { c = mix(c, base * vec3(1.1, .72, .6) * light, .22 * (1. - key)); c += .10 * pow(clamp(dot(N, H), 0., 1.), 22.) * ao; }
  if (look == 2) {
    vec3 R = reflect(-V, N);
    float room = smoothstep(.1, .5, R.y) * (1. - smoothstep(.72, .9, R.y)) + .5 * smoothstep(.9, .97, abs(sin(R.x * 3.4)));
    c += (.14 + .5 * edge) * room * ao + .5 * pow(clamp(dot(N, H), 0., 1.), 60.);
  }
  if (look == 3) { c = base * (light * .85 + .25 * pow(clamp(dot(N, H), 0., 1.), 9.)); c += .05 * edge; }
  if (look == 4) {
    vec3 R = reflect(-V, N);
    float window = smoothstep(.02, .06, fract(R.x * 1.6 + R.y * .9)) * (1. - smoothstep(.30, .34, fract(R.x * 1.6 + R.y * .9)));
    c = base * (.16 + .22 * up) + .42 * window * mix(vec3(1.), base, .35) + .35 * edge;
  }
  vec3 hot = mix(glow, vec3(1., .72, 1.), smoothstep(.55, 1., burn));
  c = mix(c, hot, smoothstep(.12, .8, burn));
  color = vec4(pow(clamp(c, 0., 1.), vec3(.94)), 1.);
}`;
  const ROOM_VERT = `#version 300 es
out vec2 q; void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(q, .9999, 1.); }`;
  const ROOM_FRAG = `#version 300 es
precision highp float;
in vec2 q; uniform vec3 eye; uniform mat4 inverse_; uniform vec3 wall; uniform float lines;
out vec4 color;
// A room with rounded corners, seen from inside; its walls carry a thin grid.
float room(vec3 p) { vec3 d = abs(p - vec3(0., 0., 5.)) - vec3(9.4, 3.05, 8.); return 1.3 - length(max(d, 0.)) - min(max(d.x, max(d.y, d.z)), 0.); }
float line(float x) { float w = fwidth(x); return 1. - smoothstep(.0, 1.4, abs(fract(x - .5) - .5) / max(w, 1e-5)); }
void main() {
  vec4 f = inverse_ * vec4(q, 1., 1.);
  vec3 d = normalize(f.xyz / f.w - eye);
  float t = 0.;
  for (int i = 0; i < 48; i++) { float s = room(eye + d * t); if (s < .002) break; t += max(s, .002); }
  vec3 p = eye + d * t;
  float back = smoothstep(4.2, 2., abs(p.y));
  float g = max(line(p.x / 1.95 + .5), line(p.y / 1.7) * step(abs(p.y), 3.8) * back) * lines;
  float dark = dot(wall, vec3(.3, .59, .11)) < .45 ? 1. : 0.;
  vec3 c = wall * (1. - .018 * smoothstep(1.6, 4.4, abs(p.y)) * (1. - dark));
  c = mix(c, mix(wall * .9, wall + .14, dark), g * .85 * smoothstep(4.7, 2.7, abs(p.y)));
  color = vec4(c, 1.);
}`;
  const CARD_VERT = `#version 300 es
uniform mat4 camera; uniform vec4 at; uniform vec2 half_; uniform float lean; out vec2 uv; out vec3 vW; out vec3 vN;
void main() {
  vec2 s = vec2(float(gl_VertexID >> 1) / 14., float(gl_VertexID & 1));
  uv = vec2(s.x, 1. - s.y);
  vec2 f = (s * 2. - 1.) * half_;
  f = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * f;
  vec3 N = vec3(sin(at.x), 0., cos(at.x)), T = vec3(N.z, 0., -N.x);
  float b = f.x / at.w;
  vN = N * cos(b) + T * sin(b);
  vW = vec3(0., at.y + f.y, 0.) + N * (at.z - at.w * (1. - cos(b))) + T * at.w * sin(b);
  gl_Position = camera * vec4(vW, 1.);
}`;
  const CARD_FRAG = `#version 300 es
precision highp float; in vec2 uv; in vec3 vW; in vec3 vN;
uniform sampler2D art; uniform vec2 half_; uniform vec3 wall; uniform vec3 eye; uniform float alpha;
out vec4 color;
void main() {
  vec2 d = abs(uv - .5) * 2. * half_ - half_ + .035;
  float edge = length(max(d, 0.)) - .035;
  float a = alpha * (1. - smoothstep(-fwidth(edge), fwidth(edge), edge));
  if (a < .01) discard;
  bool outside = dot(vN, eye - vW) > 0.;
  vec2 at = outside ? uv : vec2(1. - uv.x, uv.y); // words read the right way round from either side
  vec3 c = texture(art, at).rgb;
  c = mix(c, wall, (outside ? .0 : .2) + .42 * smoothstep(.6, -2.8, vW.z));
  color = vec4(c * a, a);
}`;
  const program = (vs: string, fs: string) => {
    const p = gl!.createProgram()!;
    for (const [type, src] of [[gl!.VERTEX_SHADER, vs], [gl!.FRAGMENT_SHADER, fs]] as const) {
      const s = gl!.createShader(type)!;
      gl!.shaderSource(s, src);
      gl!.compileShader(s);
      gl!.attachShader(p, s);
      gl!.deleteShader(s);
    }
    ["p", "n", "shade", "bone", "weight"].forEach((name, i) => gl!.bindAttribLocation(p, i, name));
    gl!.linkProgram(p);
    const seen: Record<string, WebGLUniformLocation | null> = {};
    return { p, at: (name: string) => (name in seen ? seen[name] : (seen[name] = gl!.getUniformLocation(p, name))) };
  };

  /* ---------- posters ---------- */
  const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";
  const INK = "#14141a";
  const disc = (c: Ctx, fill: string, x: number, y: number, r: number) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  // width, height, paper, ink, picture
  const POSTERS: [number, number, string, string, (c: Ctx, w: number, h: number) => void][] = [
    [300, 380, "#ffc83d", INK, (c) => { disc(c, "#f24e1e", 150, 130, 82); disc(c, "#ffc83d", 178, 112, 70); }],
    [400, 250, "#1f4bd8", "#ffffff", (c, w) => { c.lineWidth = 12; c.strokeStyle = "#1abcfe"; for (let i = 0; i < 4; i++) { c.beginPath(); for (let x = 0; x <= w; x += 6) c.lineTo(x, 34 + i * 30 + Math.sin(x / 26) * 12); c.stroke(); } }],
    [300, 380, "#0acf83", INK, (c) => { for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; disc(c, "#ffffff", 150 + Math.cos(a) * 62, 128 + Math.sin(a) * 62, 36); } disc(c, "#ffc83d", 150, 128, 40); }],
    [400, 250, "#ff7262", INK, (c) => { c.fillStyle = INK; for (const x of [110, 290]) { c.beginPath(); c.arc(x, 122, 72, Math.PI, 0); c.fill(); } }],
    [300, 380, "#14141a", "#ffffff", (c) => { disc(c, "#e9e4da", 150, 128, 84); disc(c, "#c9c2b4", 120, 104, 17); disc(c, "#c9c2b4", 176, 150, 24); disc(c, "#c9c2b4", 172, 92, 10); }],
    [400, 250, "#f3ead9", "#f24e1e", (c) => { c.fillStyle = "#f24e1e"; for (let i = 0; i < 7; i++) c.fillRect(24 + i * 52, 26, 32, 40 + ((i * 37) % 70)); }],
    [300, 380, "#ff9ecb", INK, (c) => { c.fillStyle = "#1f4bd8"; c.beginPath(); c.moveTo(150, 34); c.lineTo(250, 214); c.lineTo(50, 214); c.fill(); disc(c, "#ffc83d", 150, 158, 34); }],
    [400, 250, "#17335c", "#ffc83d", (c) => { for (let i = 0; i < 26; i++) disc(c, "#ffffff", (i * 97) % 400, (i * 53) % 150, 1.5 + (i % 3)); disc(c, "#ffc83d", 318, 70, 34); }],
    [300, 380, "#1abcfe", INK, (c) => { c.lineWidth = 16; c.strokeStyle = "#ffffff"; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(150, 214, 40 + i * 34, Math.PI, 0); c.stroke(); } }],
    [400, 250, "#a259ff", "#ffffff", (c) => { for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "#ffc83d" : "#ffffff"; c.fillRect(24 + i * 72, 28, 56, 98); } }],
  ];
  const paintPoster = (i: number) => {
    const [w, h, paper, ink, picture] = POSTERS[i];
    const c = document.createElement("canvas");
    c.width = w * 2;
    c.height = h * 2;
    const x = c.getContext("2d")!;
    x.scale(2, 2);
    x.fillStyle = paper;
    x.fillRect(0, 0, w, h);
    picture(x, w, h);
    const lines = o.posterWords.split("\n").map((s) => s.trim()).filter(Boolean);
    const text = lines.length ? lines[i % lines.length] : "";
    x.fillStyle = ink;
    x.textBaseline = "alphabetic";
    const rows: string[] = [];
    let size = w > h ? 50 : 54;
    x.font = `800 ${size}px ${FONT}`;
    for (const word of text.split(" ")) { const last = rows[rows.length - 1]; if (last && x.measureText(`${last} ${word}`).width < w - 44) rows[rows.length - 1] = `${last} ${word}`; else rows.push(word); }
    const shown = rows.slice(0, w > h ? 2 : 3);
    size *= Math.min(1, (w - 44) / Math.max(1, ...shown.map((r) => x.measureText(r).width)));
    x.font = `800 ${size}px ${FONT}`;
    shown.forEach((r, k) => x.fillText(r, 22, h - 24 - (shown.length - 1 - k) * size * 0.98));
    return c;
  };

  /* ---------- GPU resources ---------- */
  type Mesh = { vao: WebGLVertexArrayObject; count: number; look: number; paint: string | number[] };
  let body: ReturnType<typeof program> | null = null;
  let roomP: ReturnType<typeof program> | null = null;
  let cardP: ReturnType<typeof program> | null = null;
  let empty: WebGLVertexArrayObject | null = null;
  let meshes: Mesh[] = [];
  let arts: WebGLTexture[] = [];
  let pieces: Piece[] = [];
  let ready = false;
  let gone = false;
  let words = "";
  const upload = (piece: Piece) => {
    const vao = gl!.createVertexArray()!;
    gl!.bindVertexArray(vao);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ARRAY_BUFFER, piece.data, gl!.STATIC_DRAW);
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, piece.index, gl!.STATIC_DRAW);
    [[3, 0], [3, 3], [1, 6], [4, 7], [4, 11]].forEach(([size, off], i) => { gl!.enableVertexAttribArray(i); gl!.vertexAttribPointer(i, size, gl!.FLOAT, false, STRIDE * 4, off * 4); });
    gl!.bindVertexArray(null);
    meshes.push({ vao, count: piece.index.length, look: piece.look, paint: piece.paint });
  };
  const hang = () => {
    words = o.posterWords;
    arts.forEach((t) => gl!.deleteTexture(t));
    const aniso = gl!.getExtension("EXT_texture_filter_anisotropic");
    arts = POSTERS.map((_, i) => {
      const t = gl!.createTexture()!;
      gl!.bindTexture(gl!.TEXTURE_2D, t);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, paintPoster(i));
      gl!.generateMipmap(gl!.TEXTURE_2D);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      if (aniso) gl!.texParameterf(gl!.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return t;
    });
  };
  const setup = () => {
    if (!gl) return;
    body = program(BODY_VERT, BODY_FRAG);
    roomP = program(ROOM_VERT, ROOM_FRAG);
    cardP = program(CARD_VERT, CARD_FRAG);
    empty = gl.createVertexArray();
    meshes = [];
    arts = [];
    hang();
    pieces.forEach(upload);
  };
  const sculpt = async () => {
    zeroGravitySculpture ??= (async () => { const all: Piece[] = []; for (const p of PARTS()) all.push(await bake(p)); turnstile.port1.close(); return all; })();
    const all = await zeroGravitySculpture;
    if (gone) return;
    pieces = all;
    if (gl && !gl.isContextLost()) pieces.forEach(upload);
    ready = true;
  };

  /* ---------- matrices, column-major ---------- */
  type Mat = Float32Array;
  const mul = (a: Mat, b: Mat): Mat => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; return r; };
  /** Rotation about x, then y, then z, scaled, about a pivot, moved by `to`. */
  const turn = (x: number, y: number, z: number, s = 1, pivot: Vec = [0, 0, 0], to: Vec = [0, 0, 0]): Mat => {
    const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
    const m = [c * e, a * f + b * e * d, b * f - a * e * d, -c * f, a * e - b * f * d, b * e + a * f * d, d, -b * c, a * c].map((v) => v * s);
    const t = [0, 1, 2].map((i) => pivot[i] + to[i] - (m[i] * pivot[0] + m[3 + i] * pivot[1] + m[6 + i] * pivot[2]));
    return new Float32Array([m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, t[0], t[1], t[2], 1]);
  };

  /* ---------- state ---------- */
  let W = 0;
  let H = 0;
  let last = -1;
  let t = 0;
  let born = -1; // when the entrance began, on the clock `t`
  let raf = 0;
  let onScreen = true;
  const pointer = { x: 0, y: 0 };
  const smooth = { x: 0, y: 0 };
  let grab: { id: number; x: number; y: number; at: number } | null = null;
  let yaw = 0;
  let pitch = 0;
  let spin = 0;
  let light = 0; // 0 floating, 1 weightless
  const tumble = [0, 0];
  let orbit = 0.4;
  const phase = CHAINS.map((c) => c[1]);
  const react = BONES.map(() => ({ at: [0, 0, 0], speed: [0, 0, 0] }));
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Vec;
  const toward = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));

  const pose = (dt: number): Mat[] => {
    light = toward(light, o.weightless ? 1 : 0, 0.8, dt);
    const pace = 1 - 0.3 * light;
    CHAINS.forEach((c, i) => { phase[i] += c[0] * pace * dt; });
    const drive = clamp(spin * 0.12, -1, 1) * (1 - 0.85 * light);
    const mats: Mat[] = [];
    BONES.forEach((b, i) => {
      const r = react[i];
      const s = phase[b.chain] - b.lag * (1 + light) * CHAINS[b.chain][0] * pace;
      const amp = (b.chain === 1 ? 1 : 1 + 0.6 * light) * (still.matches ? 0 : o.float);
      const a = [0, 1, 2].map((k) => {
        r.speed[k] += (b.stiff * (drive - r.at[k]) - 1.6 * Math.sqrt(b.stiff) * r.speed[k]) * dt;
        r.at[k] += r.speed[k] * dt;
        const w = s + AXIS_PHASE[k];
        return b.amp[k] * amp * (0.75 * Math.sin(w) + 0.25 * Math.sin(1.73 * w + 2.1)) + b.air[k] * r.at[k];
      });
      const m = turn(a[0], a[1], a[2], 1, b.at);
      mats.push(b.parent < 0 ? m : mul(mats[b.parent], m));
    });
    return mats;
  };

  const draw = (dt: number) => {
    if (!gl || !body || !roomP || !cardP || !W) return;
    const wall = rgb(o.background);
    const glow = rgb(o.glow);
    const calm = still.matches;
    if (ready && born < 0) born = t;
    const age = !o.entrance || calm ? 99 : born < 0 ? 0 : t - born;
    // A wash of the glow colour clears to the room.
    const wash = Math.max(0, 1 - age / 0.5) ** 1.4;
    const paper = wall.map((v, i) => v + (glow[i] - v) * wash) as Vec;

    const aspect = canvas.width / canvas.height;
    const tall = 7.02 * Math.max(1, 4.3 / (7.02 * aspect));
    const far = 11.1 * (tall / 7.02);
    const eye: Vec = [smooth.x * 0.35, -smooth.y * 0.2, far];
    const f = 11.1 / 3.51;
    const near = 0.5, end = 60;
    const project = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (end + near) / (near - end), -1, 0, 0, (2 * end * near) / (near - end), 0]);
    // look at the centre
    const back = unit(eye);
    const right = unit(cross([0, 1, 0], back));
    const top = cross(back, right);
    const view = new Float32Array([right[0], top[0], back[0], 0, right[1], top[1], back[1], 0, right[2], top[2], back[2], 0, -dot(right, eye), -dot(top, eye), -dot(back, eye), 1]);
    const camera = mul(project, view);
    // Inverse built from its parts: rays leave the eye through the screen.
    const unproject = new Float32Array([right[0] * aspect / f, right[1] * aspect / f, right[2] * aspect / f, 0, top[0] / f, top[1] / f, top[2] / f, 0, 0, 0, 0, 0, eye[0] - back[0], eye[1] - back[1], eye[2] - back[2], 1]);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clearColor(paper[0], paper[1], paper[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.bindVertexArray(empty);
    gl.depthMask(false);
    gl.useProgram(roomP.p);
    gl.uniform3fv(roomP.at("eye"), eye);
    gl.uniformMatrix4fv(roomP.at("inverse_"), false, unproject);
    gl.uniform3fv(roomP.at("wall"), paper);
    gl.uniform1f(roomP.at("lines"), o.room ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);

    if (ready) {
      const bob = calm ? 0 : Math.sin(t * 0.9) * 0.12 * o.float;
      const sway = calm ? 0 : o.float;
      const roll = Math.sin(t * 0.53) * 0.06 * sway + tumble[0];
      const group = turn(
        Math.sin(t * 0.47) * 0.05 * sway + smooth.y * 0.24 * o.follow + pitch + tumble[1],
        -0.225 + Math.sin(t * 0.31) * 0.22 * sway + smooth.x * 0.528 * o.follow + yaw,
        roll, 1.1 * (o.size / 100), [0, 0, 0], [0, bob + 0.18, 0],
      );
      // The model is centred between its highest hand and lowest foot.
      const centre = turn(0, 0, 0, 1, [0, 0, 0], [-0.03, 0.12, -0.12]);
      const mats = pose(dt);
      const flat = new Float32Array(19 * 16);
      mats.forEach((m, i) => flat.set(m, i * 16));
      const p = Math.min(1, age / 1.8);
      const front = p >= 1 ? -99 : 2.3 - 6.4 * (1 - (1 - p) ** 2);
      gl.useProgram(body.p);
      gl.uniformMatrix4fv(body.at("bones"), false, flat);
      gl.uniformMatrix4fv(body.at("group"), false, mul(group, centre));
      gl.uniformMatrix4fv(body.at("camera"), false, camera);
      gl.uniform3fv(body.at("eye"), eye);
      gl.uniform3fv(body.at("glow"), glow);
      gl.uniform1f(body.at("time"), calm ? 0 : t);
      gl.uniform1f(body.at("front"), front);
      for (const m of meshes) {
        gl.uniform1i(body.at("look"), m.look);
        gl.uniform1f(body.at("cloth"), m.look === 0 && !calm ? o.float : 0);
        gl.uniform3fv(body.at("base"), typeof m.paint === "string" ? rgb(o[m.paint as "outfit"]) : m.paint);
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
      }
    }

    if (o.posters && ready) {
      // The posters whirl in as the figure lands, then settle into a slow drift.
      const since = age - 0.78;
      const rush = since < 0 ? 0 : 3.4 * Math.exp(-since * 1.9);
      if (!calm && since >= 0) orbit += dt * ((0.1 * o.drift) + (age < 90 ? rush : 0) + spin * 0.12);
      if (words !== o.posterWords) hang();
      gl.useProgram(cardP.p);
      gl.bindVertexArray(empty);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(cardP.at("camera"), false, camera);
      gl.uniform3fv(cardP.at("wall"), wall);
      gl.uniform3fv(cardP.at("eye"), eye);
      const show = clamp(since / 0.45, 0, 1);
      const n = POSTERS.length;
      const cards = POSTERS.map((c, i) => {
        // One turn and a half of a rising spiral; cards leave at the top and return below.
        const along = (((i / n + orbit / (Math.PI * 3)) % 1) + 1) % 1;
        const a = -along * Math.PI * 6 * 0.84 + i * 0.35;
        const radius = 2.75 + 0.35 * Math.sin(i * 2.4);
        return { i, a, y: -4.4 + along * 8.8, radius, z: Math.cos(a) * radius, w: c[0], h: c[1], fade: ramp(0, 0.05, along) * ramp(1, 0.95, along) };
      }).sort((p, q) => p.z - q.z);
      for (const c of cards) {
        const k = 0.0019;
        gl.uniform4f(cardP.at("at"), c.a, c.y, c.radius, 3.4);
        gl.uniform2f(cardP.at("half_"), c.w * k, c.h * k);
        gl.uniform1f(cardP.at("lean"), Math.sin(c.i * 1.9) * 0.1);
        gl.uniform1f(cardP.at("alpha"), show * c.fade);
        gl.bindTexture(gl.TEXTURE_2D, arts[c.i]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 30);
      }
      gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (last < 0) last = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!onScreen || !W) return;
    t += dt;
    smooth.x = toward(smooth.x, pointer.x, 3, dt);
    smooth.y = toward(smooth.y, pointer.y, 3, dt);
    if (!grab) {
      yaw += spin * dt;
      spin *= Math.exp(-2.2 * dt);
      pitch = toward(pitch, 0, 2.4, dt);
      // Come back to face the room by the shorter way round.
      const near = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2;
      if (Math.abs(spin) < 0.25) yaw = toward(yaw, near, 0.35, dt);
    }
    if (still.matches) spin = 0;
    // Weightless: the whole body slowly tumbles; otherwise it rights itself.
    for (let i = 0; i < 2; i++) {
      if (o.weightless && !still.matches) tumble[i] += dt * light * [0.21, 0.13][i];
      else tumble[i] = toward(tumble[i], Math.round(tumble[i] / (Math.PI * 2)) * Math.PI * 2, 1.4, dt);
    }
    draw(dt);
  };

  /* ---------- pointer and keys ---------- */
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    if (e.pointerType === "mouse" || grab) {
      pointer.x = clamp(((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -1, 1);
      pointer.y = clamp(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1, -1, 1);
    }
    if (!grab || e.pointerId !== grab.id) return;
    const dx = e.clientX - grab.x;
    const by = dx * 0.011;
    yaw += by;
    pitch = clamp(pitch + (e.clientY - grab.y) * 0.004, -0.5, 0.5);
    const gap = Math.max(0.004, (e.timeStamp - grab.at) / 1000);
    spin += (by / gap - spin) * Math.min(1, gap * 18);
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
  };
  const onDown = (e: PointerEvent) => {
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
    spin = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  };
  const onUp = () => { grab = null; spin = clamp(spin, -14, 14); canvas.style.cursor = "grab"; };
  const onLeave = () => { if (!grab) pointer.x = pointer.y = 0; };
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    if (still.matches) yaw += by * 0.5;
    else spin = clamp(spin + by * 2.4, -14, 14);
  };
  const onLost = (e: Event) => { e.preventDefault(); body = roomP = cardP = null; };

  const layout = () => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    draw(0);
  };
  const ro = new ResizeObserver(layout);
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; });
  setup();
  sculpt();
  ro.observe(canvas);
  io.observe(canvas);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("keydown", onKey);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", setup);
  raf = requestAnimationFrame(frame);

  return {
    update(next: Required<ZeroGravityProps>) {
      if (next.entrance && !o.entrance) born = t; // switched on: play it again
      o = next;
    },
    destroy() {
      gone = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("keydown", onKey);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", setup);
      // Free the graphics memory once the canvas has really left the page.
      setTimeout(() => { if (!canvas.isConnected) gl?.getExtension("WEBGL_lose_context")?.loseContext(); }, 0);
    },
  };
}
/* engine:end */

export default function ZeroGravity({
  outfit = "#2a50e0",
  shoes = "#ffc21f",
  skin = "#b9714a",
  hair = "#1d1513",
  accent = "#ff6a4d",
  glow = "#ff3d8b",
  background = "#ffffff",
  size = 100,
  float = 1,
  follow = 1,
  weightless = false,
  entrance = true,
  room = true,
  posters = true,
  posterWords = "PAPER SUN\nLOUD WATER\nSLOW BLOOM\nHALF MOON CLUB\nNIGHT SWIM\nCITY NOISE\nPINK SUMMIT\nLONG WAY HOME\nRADIO RAIN\nSIDE STREETS",
  drift = 1,
}: ZeroGravityProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof mountZeroGravity> | null>(null);

  useEffect(() => {
    const options = { outfit, shoes, skin, hair, accent, glow, background, size, float, follow, weightless, entrance, room, posters, posterWords, drift };
    if (engine.current) engine.current.update(options);
    else if (ref.current) engine.current = mountZeroGravity(ref.current, options);
  }, [outfit, shoes, skin, hair, accent, glow, background, size, float, follow, weightless, entrance, room, posters, posterWords, drift]);

  useEffect(
    () => () => {
      engine.current?.destroy();
      engine.current = null;
    },
    [],
  );

  return (
    <canvas
      ref={ref}
      tabIndex={0}
      role="img"
      aria-label="A person in baggy clothes, headphones and bright sneakers floats in mid-air. Drag or use the left and right arrow keys to turn them."
      style={{ display: "block", width: "100%", height: "100%", cursor: "grab", touchAction: "pan-y" }}
    />
  );
}
