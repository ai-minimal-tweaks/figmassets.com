"use client";
import { useEffect, useRef } from "react";

export type GlassCarouselProps = {
  words?: string;
  glyphs?: string;
  captionTop?: string;
  captionLeft?: string;
  captionCenter?: string;
  captionRight?: string;
  cardSize?: number;
  spacing?: number;
  turn?: number;
  autoplay?: boolean;
  direction?: string;
  hold?: number;
  duration?: number;
  aberration?: number;
  blur?: number;
  magnify?: number;
  background?: string;
  ink?: string;
};

/* engine:start */
/** Draws the carousel into a canvas. No dependencies; returns update() and destroy(). */
function mountGlassCarousel(canvas: HTMLCanvasElement, initial: Required<GlassCarouselProps>) {
  type Ctx = CanvasRenderingContext2D;
  type Art = { bg: string; ghost: string; paint: (c: Ctx) => void };
  const CARD_W = 226;
  const CARD_H = 287;
  const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";
  const INK = "#14141a";
  const main = canvas.getContext("2d")!;
  const layer = () => document.createElement("canvas");
  const scene = layer();
  const sceneCtx = scene.getContext("2d")!;
  const lens = layer();
  const lensCtx = lens.getContext("2d")!;
  const tiny = layer();
  const tinyCtx = tiny.getContext("2d")!;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  let o = initial;
  let W = 0;
  let H = 0;
  let u = 1; // canvas pixels per design unit; the design panel is 1836 x 1032
  let textures: HTMLCanvasElement[] = [];
  let pos = 0;
  let move: { from: number; to: number; start: number } | null = null;
  let restSince = -1;
  let glyph = 0;
  let glyphSince = -1;
  let drag: { id: number; x: number; pos: number; moved: boolean } | null = null;
  let dirty = true;
  let onScreen = true;
  let raf = 0;

  /* ---------- artwork, drawn in a 226 x 287 space ---------- */
  const shape = (c: Ctx, fill: string, draw: () => void) => {
    c.fillStyle = fill;
    c.beginPath();
    draw();
    c.fill();
  };
  const disc = (c: Ctx, fill: string, x: number, y: number, rx: number, ry = rx) => shape(c, fill, () => c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2));
  const box = (c: Ctx, fill: string, x: number, y: number, w: number, h: number, r: number) => shape(c, fill, () => c.roundRect(x, y, w, h, r));

  const poster = (bg: string, fg: string, ghost: string, index: number, motif: (c: Ctx) => void): Art => ({
    bg,
    ghost,
    paint: (c) => {
      motif(c);
      const text = o.words.split("\n").map((w) => w.trim()).filter(Boolean);
      const lines = (text.length ? text[index % text.length] : "").split(" ").slice(0, 2);
      c.fillStyle = fg;
      c.textAlign = "left";
      c.textBaseline = "alphabetic";
      lines.forEach((line, i) => {
        let size = 58;
        c.font = `800 ${size}px ${FONT}`;
        size = Math.min(size, (size * 196) / Math.max(1, c.measureText(line).width));
        c.font = `800 ${size}px ${FONT}`;
        c.fillText(line, 14, 266 - (lines.length - 1 - i) * 52);
      });
    },
  });

  const owl = (c: Ctx) => {
    disc(c, "#0b5c43", 113, 300, 104, 128);
    shape(c, "#0b5c43", () => { c.moveTo(42, 96); c.lineTo(58, 178); c.lineTo(108, 128); c.closePath(); c.moveTo(184, 96); c.lineTo(168, 178); c.lineTo(118, 128); c.closePath(); });
    disc(c, "#0b5c43", 113, 180, 74, 66);
    disc(c, "#12805d", 113, 286, 58, 62);
    for (const x of [82, 144]) { disc(c, "#fff6dd", x, 172, 32); disc(c, INK, x + 5, 172, 17); disc(c, "#ffffff", x + 11, 165, 5); }
    shape(c, "#ffc83d", () => { c.moveTo(101, 190); c.lineTo(125, 190); c.lineTo(113, 213); c.closePath(); });
  };
  const robot = (c: Ctx) => {
    box(c, "#8f2410", 34, 224, 158, 90, 26);
    box(c, "#8f2410", 98, 196, 30, 40, 4);
    box(c, "#8f2410", 109, 58, 8, 44, 4);
    disc(c, "#ffc83d", 113, 54, 13);
    box(c, "#fff1e6", 42, 92, 142, 112, 28);
    box(c, INK, 56, 116, 114, 46, 23);
    disc(c, "#1abcfe", 88, 139, 12);
    disc(c, "#1abcfe", 138, 139, 12);
    box(c, "#ff7262", 90, 176, 46, 8, 4);
    disc(c, "#ffc83d", 113, 256, 13);
  };
  const reader = (c: Ctx) => {
    disc(c, "#24243a", 113, 146, 78, 82);
    box(c, "#24243a", 35, 146, 156, 74, 14);
    box(c, "#f2b48c", 96, 200, 34, 46, 8);
    disc(c, "#ff4f3a", 113, 312, 98, 84);
    disc(c, "#f2b48c", 113, 160, 54, 60);
    shape(c, "#24243a", () => { c.moveTo(54, 150); c.quadraticCurveTo(66, 84, 113, 88); c.quadraticCurveTo(162, 84, 172, 150); c.quadraticCurveTo(140, 128, 113, 130); c.quadraticCurveTo(84, 128, 54, 150); });
    c.lineWidth = 6;
    c.strokeStyle = "#ffffff";
    for (const x of [89, 137]) { disc(c, "#ffc83d", x, 164, 20); c.beginPath(); c.arc(x, 164, 20, 0, Math.PI * 2); c.stroke(); }
    box(c, "#a8443a", 101, 198, 24, 7, 3.5);
  };
  const astronaut = (c: Ctx) => {
    disc(c, "#ffffff", 113, 312, 96, 92);
    box(c, "#f24e1e", 80, 252, 66, 22, 6);
    disc(c, "#ffffff", 113, 148, 80);
    box(c, "#d8dbe6", 24, 128, 22, 44, 8);
    box(c, "#d8dbe6", 180, 128, 22, 44, 8);
    disc(c, "#17335c", 113, 150, 60, 52);
    disc(c, "#ffc83d", 96, 152, 6);
    disc(c, "#ffc83d", 130, 152, 6);
    c.lineWidth = 5;
    c.lineCap = "round";
    c.strokeStyle = "#ffc83d";
    c.beginPath();
    c.arc(113, 162, 14, 0.35, Math.PI - 0.35);
    c.stroke();
  };

  const ART: Art[] = [
    poster("#ffc83d", INK, "#ff9ecb", 0, (c) => { disc(c, INK, 176, 58, 30); disc(c, "#ffc83d", 164, 50, 26); }),
    { bg: "#f24e1e", ghost: "#ffd0a8", paint: robot },
    poster("#1abcfe", INK, "#b9c7ff", 1, (c) => { for (let i = 0; i < 4; i++) box(c, INK, 14, 22 + i * 20, 40 + i * 44, 8, 4); }),
    { bg: "#0acf83", ghost: "#e4f79a", paint: owl },
    poster("#ff7262", INK, "#d9c2ff", 2, (c) => { shape(c, INK, () => { c.moveTo(14, 96); c.arc(62, 96, 48, Math.PI, 0); c.closePath(); c.moveTo(116, 96); c.arc(164, 96, 48, Math.PI, 0); c.closePath(); }); }),
    { bg: "#1f4bd8", ghost: "#a9d8ff", paint: astronaut },
    poster("#f3ead9", "#f24e1e", "#c9d0ff", 3, (c) => { box(c, "#f24e1e", 14, 20, 84, 84, 0); disc(c, "#f24e1e", 156, 62, 42); }),
    { bg: "#ff9ecb", ghost: "#fff0a8", paint: reader },
    {
      bg: INK,
      ghost: "#b4b7c2",
      paint: (c) => {
        const set = Array.from(o.glyphs.replace(/\s/g, ""));
        c.fillStyle = "#ffffff";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = `800 168px ${FONT}`;
        if (set.length) c.fillText(set[glyph % set.length], CARD_W / 2, CARD_H / 2 + 6);
      },
    },
  ];
  const N = ART.length;
  const GLYPH_CARD = N - 1;

  const paintTexture = (i: number) => {
    const k = Math.min(3, Math.max(0.5, u * (o.cardSize / 100) * 1.6));
    const t = textures[i] ?? (textures[i] = layer());
    t.width = Math.ceil(CARD_W * k);
    t.height = Math.ceil(CARD_H * k);
    const c = t.getContext("2d")!;
    c.scale(k, k);
    c.fillStyle = ART[i].bg;
    c.fillRect(0, 0, CARD_W, CARD_H);
    ART[i].paint(c);
  };

  /* ---------- where a card sits, by its distance from the centre slot ---------- */
  const lerp = (stops: number[], x: number) => {
    const i = Math.min(stops.length - 2, Math.floor(x));
    return stops[i] + (stops[i + 1] - stops[i]) * Math.min(1, x - i);
  };
  const place = (s: number) => {
    const a = Math.abs(s);
    const reach = lerp([0, 1, 1.97, 2.68, 4.3, 5.4], a) * Math.sign(s) * o.spacing;
    return {
      x: W / 2 + reach * 195.5 * u,
      y: H / 2 + reach * 135 * u,
      angle: (s * o.turn * Math.PI) / 180,
      scale: (1 + (lerp([1, 1, 1.17, 1.72, 2.1, 2.2], a) - 1) * o.magnify) * u * (o.cardSize / 100),
      glass: Math.min(1, Math.max(0, a - 2)),
    };
  };
  const slotOf = (i: number) => {
    const s = (((i - pos) % N) + N) % N;
    return s > N / 2 ? s - N : s;
  };

  /** One pass of the scene. `split` slides glass cards sideways, which separates the colour channels. */
  const drawScene = (split: number) => {
    const c = sceneCtx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = o.background;
    c.fillRect(0, 0, W, H);
    const cards = ART.map((art, i) => ({ art, i, s: slotOf(i) })).sort((a, b) => Math.abs(a.s + 1) - Math.abs(b.s + 1));
    for (const { art, i, s } of cards) {
      const p = place(s);
      const w = CARD_W * p.scale;
      const h = CARD_H * p.scale;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.translate(p.x - Math.sign(s) * split * p.glass * o.aberration * u, p.y);
      c.rotate(p.angle);
      if (p.glass > 0) {
        // The bevel throws a pale second image of the card past its long edges.
        const spill = 30 * u * p.glass;
        c.globalAlpha = 0.5 * p.glass;
        c.fillStyle = art.ghost;
        c.fillRect(-w / 2 - spill, -h / 2 + spill, w + spill * 2, h);
        c.globalAlpha = 1;
      }
      c.drawImage(textures[i], -w / 2, -h / 2, w, h);
    }
  };

  /** Magnifies and blurs a strip of the finished picture, fading toward the inside of the panel. */
  const glassStrip = (x: number, y: number, w: number, h: number, zoom: number, softness: number, fade: [number, number, number, number]) => {
    const step = Math.max(1, softness);
    lens.width = Math.max(1, Math.ceil(w));
    lens.height = Math.max(1, Math.ceil(h));
    tiny.width = Math.max(2, Math.ceil(w / step));
    tiny.height = Math.max(2, Math.ceil(h / step));
    tinyCtx.imageSmoothingQuality = "high";
    const sw = w / zoom;
    const sh = h / zoom;
    tinyCtx.drawImage(scene, x === 0 ? w - sw : x, y === 0 && h < H ? 0 : (H - sh) / 2, sw, sh, 0, 0, tiny.width, tiny.height);
    lensCtx.imageSmoothingQuality = "high";
    // Averaging a few offset copies hides the grid that upscaling leaves behind.
    let n = 0;
    for (const [dx, dy] of [[0, 0], [-1, -0.4], [1, 0.4], [-0.4, 1], [0.4, -1]]) {
      lensCtx.globalAlpha = 1 / ++n;
      lensCtx.drawImage(tiny, (dx * 0.7 - 1) * step, (dy * 0.7 - 1) * step, w + step * 2, h + step * 2);
    }
    lensCtx.globalAlpha = 1;
    lensCtx.globalCompositeOperation = "destination-in";
    const g = lensCtx.createLinearGradient(...fade);
    g.addColorStop(0, "#000");
    g.addColorStop(0.8, "#000");
    g.addColorStop(1, "transparent");
    lensCtx.fillStyle = g;
    lensCtx.fillRect(0, 0, w, h);
    main.drawImage(lens, x, y);
  };

  const caption = (text: string, x: number, y: number, align: CanvasTextAlign) => {
    main.textAlign = align;
    main.fillText(text, x, y);
  };

  const draw = () => {
    main.setTransform(1, 0, 0, 1, 0, 0);
    main.globalCompositeOperation = "source-over";
    if (o.aberration > 0) {
      // Red, green and blue are drawn separately and added back together.
      main.fillStyle = "#000";
      main.fillRect(0, 0, W, H);
      for (const [tint, split] of [["#f00", 1], ["#0f0", 0], ["#00f", -1]] as const) {
        drawScene(split);
        sceneCtx.setTransform(1, 0, 0, 1, 0, 0);
        sceneCtx.globalCompositeOperation = "multiply";
        sceneCtx.fillStyle = tint;
        sceneCtx.fillRect(0, 0, W, H);
        sceneCtx.globalCompositeOperation = "source-over";
        main.globalCompositeOperation = "lighter";
        main.drawImage(scene, 0, 0);
      }
      main.globalCompositeOperation = "source-over";
    } else {
      drawScene(0);
      main.drawImage(scene, 0, 0);
    }
    if (o.blur > 0) {
      sceneCtx.setTransform(1, 0, 0, 1, 0, 0);
      sceneCtx.drawImage(canvas, 0, 0);
      const side = W * 0.165;
      const band = H * 0.06;
      const soft = o.blur * u;
      glassStrip(0, 0, W, band, 1, soft * 0.5, [0, 0, 0, band]);
      glassStrip(0, 0, side, H, 1.25, soft, [0, 0, side, 0]);
      glassStrip(W - side, 0, side, H, 1.25, soft, [side, 0, 0, 0]);
    }
    const size = Math.max(28 * u, 10 * (W / Math.max(1, canvas.clientWidth)));
    main.fillStyle = o.ink;
    main.textBaseline = "middle";
    main.font = `600 ${size}px ${FONT}`;
    caption(o.captionTop, W * 0.5, H * 0.098, "center");
    caption(o.captionRight, W * 0.822, H * 0.098, "right");
    caption(o.captionLeft, W * 0.179, H * 0.915, "left");
    caption(o.captionCenter, W * 0.5, H * 0.915, "center");
  };

  /* ---------- time ---------- */
  // cubic-bezier(.35, 0, .15, 1), solved for x by bisection
  const ease = (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 20; i++) {
      const m = (lo + hi) / 2;
      const at = 3 * (1 - m) ** 2 * m * 0.35 + 3 * (1 - m) * m * m * 0.15 + m ** 3;
      if (at < x) lo = m;
      else hi = m;
    }
    return 3 * (1 - lo) * lo * lo + lo ** 3;
  };
  const goTo = (to: number, now: number) => {
    if (still.matches) pos = to;
    else if (to !== pos) move = { from: pos, to, start: now };
    restSince = now;
    dirty = true;
  };
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (!onScreen || !W) return;
    if (restSince < 0) restSince = glyphSince = now;
    const playing = o.autoplay && !still.matches && !drag;
    const holdMs = o.hold * 1000;
    const moveMs = Math.max(1, o.duration * 1000);
    // After a stall (a background tab, say) carry on from here instead of racing to catch up.
    if (now - restSince > holdMs + moveMs + 1000) restSince = now - holdMs;
    if (playing && !move && now - restSince >= holdMs) {
      move = { from: pos, to: Math.round(pos) + (o.direction === "backward" ? -1 : 1), start: restSince + holdMs };
    }
    if (move) {
      const t = (now - move.start) / moveMs;
      pos = move.from + (move.to - move.from) * ease(t);
      if (t >= 1) {
        restSince = move.start + moveMs;
        pos = move.to;
        move = null;
      }
      dirty = true;
    }
    // The glyph card flips three times per step.
    const flipMs = Math.max(120, (holdMs + moveMs) / 3);
    if (playing && now - glyphSince >= flipMs) {
      const flips = Math.floor((now - glyphSince) / flipMs);
      glyph += flips;
      glyphSince += flips * flipMs;
      paintTexture(GLYPH_CARD);
      dirty = true;
    }
    if (dirty) {
      dirty = false;
      draw();
    }
  };

  /* ---------- input: drag, click a card, arrow keys ---------- */
  const cssUnit = () => (195.5 * u * o.spacing * canvas.clientWidth) / Math.max(1, W);
  const onDown = (e: PointerEvent) => {
    move = null;
    drag = { id: e.pointerId, x: e.clientX, pos, moved: false };
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) drag.moved = true;
    if (!drag.moved) return;
    // Thumbnails are scaled with CSS, so convert screen pixels to layout pixels.
    const zoom = canvas.getBoundingClientRect().width / Math.max(1, canvas.clientWidth);
    pos = drag.pos - dx / Math.max(0.01, zoom) / cssUnit();
    dirty = true;
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    let to = Math.round(pos);
    if (!moved && e.type === "pointerup") {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / Math.max(1, r.width)) * W;
      to += Math.max(-3, Math.min(3, Math.round((x - W / 2) / (195.5 * u * o.spacing))));
    }
    goTo(to, performance.now());
  };
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    goTo(Math.round(move ? move.to : pos) + by, performance.now());
  };

  const layout = () => {
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (!cw || !ch) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.width = scene.width = Math.round(cw * dpr);
    H = canvas.height = scene.height = Math.round(ch * dpr);
    // Fit the wide design, but keep cards a useful size in tall, narrow boxes.
    u = Math.max(Math.min(W / 1836, H / 1032), Math.min(W, H) / 1100);
    ART.forEach((_, i) => paintTexture(i));
    draw();
  };

  const ro = new ResizeObserver(layout);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; });
  io.observe(canvas);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("keydown", onKey);
  layout();
  raf = requestAnimationFrame(frame);

  return {
    update(next: Required<GlassCarouselProps>) {
      o = next;
      layout();
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("keydown", onKey);
      textures = [];
    },
  };
}
/* engine:end */

export default function GlassCarousel({
  words = "SLOW BLOOM\nLOUD WATER\nHALF MOON\nPAPER SUN",
  glyphs = "&R?g8@Q",
  captionTop = "2027",
  captionLeft = "LISBON",
  captionCenter = "SHAPE STUDIES",
  captionRight = "FIELD NOTES 12",
  cardSize = 100,
  spacing = 1,
  turn = 15,
  autoplay = true,
  direction = "forward",
  hold = 0.3,
  duration = 0.433,
  aberration = 11,
  blur = 34,
  magnify = 1,
  background = "#ebe9ea",
  ink = "#14141a",
}: GlassCarouselProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof mountGlassCarousel> | null>(null);

  useEffect(() => {
    const options = { words, glyphs, captionTop, captionLeft, captionCenter, captionRight, cardSize, spacing, turn, autoplay, direction, hold, duration, aberration, blur, magnify, background, ink };
    if (engine.current) engine.current.update(options);
    else if (ref.current) engine.current = mountGlassCarousel(ref.current, options);
  }, [words, glyphs, captionTop, captionLeft, captionCenter, captionRight, cardSize, spacing, turn, autoplay, direction, hold, duration, aberration, blur, magnify, background, ink]);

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
      aria-label={`Carousel of nine illustrated cards on a diagonal. ${words.split("\n").join(", ")}. Use the left and right arrow keys to move.`}
      style={{ display: "block", width: "100%", height: "100%", cursor: "grab", touchAction: "pan-y" }}
    />
  );
}
