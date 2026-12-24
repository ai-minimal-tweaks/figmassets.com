/**
 * Hand-written, dependency-free HTML/CSS/JS exporters for code-backed
 * components that need runtime JavaScript. Each returns a body fragment,
 * CSS and JS that are assembled into a self-contained HTML document.
 */
import { SHOWCASE_ENGINES } from "@/showcase/sources.generated";
import { escHtml } from "./util";

/* eslint-disable @typescript-eslint/no-explicit-any */
type V = Record<string, any>;
export type HtmlParts = { body: string; css?: string; js?: string; fill?: boolean };

const j = (v: unknown) => JSON.stringify(v);

export const HTML_TEMPLATES: Record<string, (v: V) => HtmlParts> = {
  BlurText: (v) => {
    const parts: string[] = v.splitBy === "words" ? String(v.text).split(" ") : Array.from(String(v.text));
    const off = v.direction === "top" ? -24 : 24;
    return {
      body: `<p class="blur-text">${parts
        .map((p, i) => `<span style="animation-delay:${(v.delay + i * v.stagger).toFixed(3)}s">${escHtml(p)}${v.splitBy === "words" && i < parts.length - 1 ? "&nbsp;" : ""}</span>`)
        .join("")}</p>`,
      css: `.blur-text{font-size:${v.fontSize}px;font-weight:${v.fontWeight};color:${v.color};line-height:1.1;letter-spacing:-.02em;display:flex;flex-wrap:wrap;justify-content:center;text-align:center;margin:0}
.blur-text span{display:inline-block;white-space:pre;opacity:0;filter:blur(${v.blur}px);transform:translateY(${off}px);animation:blur-in ${v.duration}s cubic-bezier(.22,1,.36,1) forwards}
@keyframes blur-in{to{opacity:1;filter:blur(0);transform:none}}`,
    };
  },
  SplitText: (v) => {
    const from: Record<string, string> = { bottom: "translateY(110%)", top: "translateY(-110%)", scale: "scale(0)", rotate: "rotateX(-90deg) translateY(40%)" };
    const ease = v.ease === "linear" ? "linear" : v.ease === "spring" ? "cubic-bezier(.34,1.56,.64,1)" : "cubic-bezier(.16,1,.3,1)";
    return {
      body: `<h2 class="split-text" aria-label="${escHtml(v.text)}">${Array.from(String(v.text))
        .map((c, i) => `<span class="m" aria-hidden="true"><span style="animation-delay:${(i * v.stagger).toFixed(3)}s">${escHtml(c)}</span></span>`)
        .join("")}</h2>`,
      css: `.split-text{font-size:${v.fontSize}px;font-weight:${v.fontWeight};color:${v.color};letter-spacing:-.03em;margin:0;line-height:1.15;perspective:600px;text-align:center}
.split-text .m{display:inline-block;overflow:hidden;vertical-align:top}
.split-text .m span{display:inline-block;white-space:pre;transform-origin:50% 100%;opacity:0;transform:${from[v.from] ?? from.bottom};animation:split-in ${v.duration}s ${ease} forwards}
@keyframes split-in{to{opacity:1;transform:none}}`,
    };
  },
  Typewriter: (v) => ({
    body: `<p class="tw">${v.prefix ? `<span>${escHtml(v.prefix)} </span>` : ""}<span class="tw-text"></span><span class="tw-cursor">${escHtml(v.cursor)}</span></p>`,
    css: `.tw{font-size:${v.fontSize}px;color:${v.color};font-weight:600;letter-spacing:-.02em;margin:0;text-align:center}
.tw-text,.tw-cursor{color:${v.accent}}.tw-cursor{margin-left:2px;animation:tw-blink 1s steps(1) infinite}
@keyframes tw-blink{0%,49%{opacity:1}50%,100%{opacity:0}}`,
    js: `(() => {
  const phrases = ${j(String(v.phrases).split("\n").map((s: string) => s.trim()).filter(Boolean))};
  const el = document.querySelector('.tw-text');
  const loop = ${j(v.loop)};
  let i = 0, shown = '', deleting = false;
  function tick() {
    const full = phrases[i % phrases.length] || '';
    if (!deleting && shown === full) {
      if (!loop && i % phrases.length === phrases.length - 1) return;
      deleting = true; return setTimeout(tick, ${v.pause});
    }
    if (deleting && shown === '') { deleting = false; i++; }
    shown = deleting ? full.slice(0, shown.length - 1) : full.slice(0, shown.length + 1);
    el.textContent = shown;
    setTimeout(tick, deleting ? ${v.deleteSpeed} : ${v.typeSpeed});
  }
  tick();
})();`,
  }),
  ScrambleText: (v) => ({
    body: `<p class="scramble" aria-label="${escHtml(v.text)}"></p>`,
    css: `.scramble{font-size:${v.fontSize}px;font-weight:600;margin:0;letter-spacing:.04em;text-align:center;${v.monospace ? "font-family:ui-monospace,SFMono-Regular,Menlo,monospace;" : ""}}
.scramble .d{color:${v.color}}.scramble .s{color:${v.scrambleColor}}`,
    js: `(() => {
  const text = ${j(v.text)}, chars = ${j(v.characters)}, loop = ${j(v.loop)}, from = ${j(v.revealFrom)};
  const el = document.querySelector('.scramble');
  const order = [...text].map((_, i) => i);
  if (from === 'end') order.reverse();
  if (from === 'center') { const m = (text.length - 1) / 2; order.sort((a, b) => Math.abs(a - m) - Math.abs(b - m)); }
  function run() {
    let frame = 0, revealed = 0;
    const t = setInterval(() => {
      frame++; if (frame % 2 === 0) revealed++;
      const done = new Set(order.slice(0, revealed));
      el.innerHTML = [...text].map((c, i) => done.has(i) || c === ' ' ? '<span class="d">' + c.replace(/[<&]/g, '') + '</span>' : '<span class="s">' + chars[Math.floor(Math.random() * chars.length)] + '</span>').join('');
      if (revealed >= text.length) { clearInterval(t); if (loop) setTimeout(run, 1800); }
    }, ${v.speed});
  }
  run();
})();`,
  }),
  Particles: (v) => ({
    fill: true,
    body: `<canvas class="particles"></canvas>`,
    css: `.particles{position:fixed;inset:0;width:100%;height:100%;display:block}`,
    js: `(() => {
  const o = ${j({ count: v.count, color: v.color, linkColor: v.linkColor, background: v.background, speed: v.speed, size: v.size, linkDistance: v.linkDistance, showLinks: v.showLinks, mouseRepel: v.mouseRepel })};
  const c = document.querySelector('.particles'), ctx = c.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2), m = { x: -1e4, y: -1e4 };
  let w, h;
  const resize = () => { w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  resize(); addEventListener('resize', resize);
  const pts = Array.from({ length: o.count }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * o.speed, vy: (Math.random() - .5) * o.speed, r: o.size * (.5 + Math.random()) }));
  c.addEventListener('pointermove', e => { m.x = e.clientX; m.y = e.clientY; });
  c.addEventListener('pointerleave', () => { m.x = m.y = -1e4; });
  (function draw() {
    ctx.fillStyle = o.background; ctx.fillRect(0, 0, w, h);
    for (const p of pts) {
      p.x += p.vx; p.y += p.vy;
      if (o.mouseRepel) { const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy); if (d < 90 && d > 0) { p.x += dx / d * 2.5; p.y += dy / d * 2.5; } }
      if (p.x < 0) p.x = w; if (p.x > w) p.x = 0; if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;
    }
    if (o.showLinks) { ctx.strokeStyle = o.linkColor; ctx.lineWidth = .6;
      for (let i = 0; i < pts.length; i++) for (let k = i + 1; k < pts.length; k++) { const d = Math.hypot(pts[i].x - pts[k].x, pts[i].y - pts[k].y); if (d < o.linkDistance) { ctx.globalAlpha = 1 - d / o.linkDistance; ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[k].x, pts[k].y); ctx.stroke(); } }
      ctx.globalAlpha = 1; }
    ctx.fillStyle = o.color; for (const p of pts) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    requestAnimationFrame(draw);
  })();
})();`,
  }),
  Starfield: (v) => ({
    fill: true,
    body: `<canvas class="starfield"></canvas>`,
    css: `.starfield{position:fixed;inset:0;width:100%;height:100%;display:block;background:${v.background}}`,
    js: `(() => {
  const o = ${j({ count: v.count, speed: v.speed, color: v.color, background: v.background, trails: v.trails, starSize: v.starSize })};
  const c = document.querySelector('.starfield'), ctx = c.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2);
  let w, h; const resize = () => { w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  resize(); addEventListener('resize', resize);
  const s = Array.from({ length: o.count }, () => ({ x: (Math.random() - .5) * 2, y: (Math.random() - .5) * 2, z: Math.random() }));
  (function tick() {
    ctx.globalAlpha = o.trails ? .25 : 1; ctx.fillStyle = o.background; ctx.fillRect(0, 0, w, h); ctx.fillStyle = o.color;
    for (const p of s) { p.z -= o.speed * .0015; if (p.z <= .01) { p.x = (Math.random() - .5) * 2; p.y = (Math.random() - .5) * 2; p.z = 1; }
      const k = .5 / p.z, x = p.x * k * w + w / 2, y = p.y * k * h + h / 2; if (x < 0 || x > w || y < 0 || y > h) continue;
      ctx.globalAlpha = 1 - p.z; ctx.beginPath(); ctx.arc(x, y, Math.max(.2, (1 - p.z) * o.starSize * 2), 0, 7); ctx.fill(); }
    requestAnimationFrame(tick);
  })();
})();`,
  }),
  SpotlightCard: (v) => ({
    body: `<div class="spotlight-card"><div class="glow"></div><h3>${escHtml(v.title)}</h3><p>${escHtml(v.body)}</p></div>`,
    css: `.spotlight-card{position:relative;width:${v.width}px;height:${v.height}px;border-radius:${v.radius}px;background:${v.background};border:1px solid ${v.borderColor};overflow:hidden;padding:28px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:flex-end}
.spotlight-card .glow{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .3s;background:radial-gradient(${v.spotlightSize}px circle at var(--x) var(--y),${v.spotlightColor}33,transparent 70%)}
.spotlight-card:hover .glow{opacity:1}
.spotlight-card h3{position:relative;margin:0;color:#fff;font-size:22px;font-weight:600}
.spotlight-card p{position:relative;margin:8px 0 0;color:#9a9aa6;font-size:14px;line-height:1.5}`,
    js: `document.querySelectorAll('.spotlight-card').forEach(el => el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); el.style.setProperty('--x', e.clientX - r.left + 'px'); el.style.setProperty('--y', e.clientY - r.top + 'px'); }));`,
  }),
  TiltedCard: (v) => ({
    body: `<div class="tilt-wrap"><div class="tilt-card"><div class="tilt-content"><div class="t">${escHtml(v.title)}</div><div class="c">${escHtml(v.caption)}</div></div>${v.glare ? '<div class="glare"></div>' : ""}</div></div>`,
    css: `.tilt-wrap{perspective:900px}
.tilt-card{position:relative;width:${v.width}px;height:${v.height}px;border-radius:${v.radius}px;background:linear-gradient(140deg,${v.colorA},${v.colorB});transform-style:preserve-3d;transition:transform .5s cubic-bezier(.2,.8,.2,1);box-shadow:0 30px 60px -20px rgba(0,0,0,.6);overflow:hidden}
.tilt-content{position:absolute;left:24px;right:24px;bottom:24px;transform:translateZ(40px);font-family:inherit}
.tilt-content .t{color:#fff;font-size:24px;font-weight:700}.tilt-content .c{color:rgba(255,255,255,.8);font-size:14px;margin-top:4px}
.glare{position:absolute;inset:0;opacity:0;transition:opacity .3s;mix-blend-mode:overlay;background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),rgba(255,255,255,.45),transparent 55%)}
.tilt-card:hover .glare{opacity:1}`,
    js: `document.querySelectorAll('.tilt-card').forEach(el => {
  el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    el.style.transition = 'transform .08s linear';
    el.style.transform = 'rotateX(' + (.5 - py) * ${v.tilt * 2} + 'deg) rotateY(' + (px - .5) * ${v.tilt * 2} + 'deg) scale(${v.hoverScale})';
    el.style.setProperty('--gx', px * 100 + '%'); el.style.setProperty('--gy', py * 100 + '%'); });
  el.addEventListener('pointerleave', () => { el.style.transition = ''; el.style.transform = ''; });
});`,
  }),
  HoloCard: (v) => ({
    body: `<div class="holo-wrap"><div class="holo"><div class="foil"></div><div class="shine"></div><div class="frame"></div><div class="label"><div class="s">${escHtml(String(v.subtitle).toUpperCase())}</div><div class="t">${escHtml(v.title)}</div></div></div></div>`,
    css: `.holo-wrap{perspective:1000px}
.holo{--x:.5;--y:.5;--h:180;position:relative;width:${v.width}px;height:${v.height}px;border-radius:${v.radius}px;background:${v.base};overflow:hidden;border:1px solid rgba(255,255,255,.12);transition:transform .6s ease;transform:rotateY(calc((var(--x) - .5) * ${v.tilt * 2}deg)) rotateX(calc((.5 - var(--y)) * ${v.tilt * 2}deg));box-shadow:0 0 30px -10px hsla(var(--h),90%,60%,.6)}
.holo .foil{position:absolute;inset:0;opacity:${v.intensity / 100};mix-blend-mode:color-dodge;filter:saturate(1.4) brightness(.8);background-size:200% 200%;background-position:calc(var(--x)*100%) calc(var(--y)*100%);background-image:repeating-linear-gradient(120deg,hsl(var(--h),100%,60%) 0%,hsl(calc(var(--h) + 60),100%,60%) 8%,hsl(calc(var(--h) + 140),100%,60%) 16%,hsl(calc(var(--h) + 220),100%,60%) 24%,hsl(var(--h),100%,60%) 32%)}
.holo .shine{position:absolute;inset:0;mix-blend-mode:overlay;background:radial-gradient(circle at calc(var(--x)*100%) calc(var(--y)*100%),rgba(255,255,255,.35),transparent 45%)}
.holo .frame{position:absolute;inset:14px;border:1px solid rgba(255,255,255,.25);border-radius:${Math.max(0, v.radius - 6)}px}
.holo .label{position:absolute;left:28px;bottom:28px;color:#fff}.holo .s{font-size:12px;letter-spacing:.2em;opacity:.7}.holo .t{font-size:28px;font-weight:800;letter-spacing:-.02em}`,
    js: `document.querySelectorAll('.holo').forEach(el => {
  el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.transition = 'transform .1s'; el.style.setProperty('--x', x); el.style.setProperty('--y', y); el.style.setProperty('--h', x * 360); });
  el.addEventListener('pointerleave', () => { el.style.transition = ''; el.style.setProperty('--x', .5); el.style.setProperty('--y', .5); });
});`,
  }),
  MagneticButton: (v) => {
    const p = v.padding, t = v.typography;
    return {
      body: `<div class="magnet-zone"><button class="magnet"><span>${escHtml(v.label)}</span></button></div>`,
      css: `.magnet-zone{padding:60px;display:inline-block}
.magnet{transition:transform .25s cubic-bezier(.2,.9,.3,1.4);padding:${p.top}px ${p.right}px ${p.bottom}px ${p.left}px;border-radius:${v.radius}px;background:${v.background};color:${v.color};border:0;cursor:pointer;font-family:${t.family};font-size:${t.size}px;font-weight:${t.weight};letter-spacing:${t.tracking}em;line-height:${t.lineHeight};${v.glow ? `box-shadow:0 10px 40px -8px ${v.background}99;` : ""}}
.magnet span{display:inline-block;transition:transform .25s}`,
      js: `document.querySelectorAll('.magnet-zone').forEach(z => { const b = z.querySelector('.magnet'), s = b.querySelector('span');
  z.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) * ${v.strength / 100}, y = (e.clientY - r.top - r.height / 2) * ${v.strength / 100};
    b.style.transform = 'translate(' + x + 'px,' + y + 'px)'; s.style.transform = 'translate(' + x * .3 + 'px,' + y * .3 + 'px)'; });
  z.addEventListener('pointerleave', () => { b.style.transform = s.style.transform = ''; });
});`,
    };
  },
  ToggleSwitch: (v) => {
    const h = v.width * 0.56, k = h - 8;
    return {
      body: `<label class="tgl"><button role="switch" aria-checked="${v.defaultOn}" class="tgl-track"><span class="tgl-knob"></span></button>${escHtml(v.label)}</label>`,
      css: `.tgl{display:inline-flex;align-items:center;gap:14px;color:#ededf0;font-size:15px;cursor:pointer;user-select:none}
.tgl-track{position:relative;width:${v.width}px;height:${h}px;border-radius:${h}px;background:${v.offColor};border:0;cursor:pointer;padding:0;transition:background .3s}
.tgl-track[aria-checked="true"]{background:${v.onColor}}
.tgl-knob{position:absolute;top:4px;left:4px;width:${k}px;height:${k}px;border-radius:50%;background:${v.knobColor};box-shadow:0 2px 8px rgba(0,0,0,.35);transition:left .35s ${v.bounce ? "cubic-bezier(.5,1.8,.4,.8)" : "ease"}}
.tgl-track[aria-checked="true"] .tgl-knob{left:${v.width - k - 4}px}`,
      js: `document.querySelectorAll('.tgl-track').forEach(b => b.addEventListener('click', () => b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true')));`,
    };
  },
  WardrobeRail: (v) => ({
    fill: true,
    body: `<div class="wardrobe-rail" role="group" aria-label="Clothes rail"></div>`,
    css: `.wardrobe-rail{position:relative;width:100%;height:100vh;overflow:hidden}`,
    // "<" is escaped so that text such as "</script>" cannot end the inline script.
    js: `${SHOWCASE_ENGINES.WardrobeRail}
mountWardrobeRail(document.querySelector('.wardrobe-rail'), ${JSON.stringify(v, null, 2).replace(/</g, "\\u003c")});`,
  }),
  ZeroGravity: (v) => ({
    fill: true,
    body: `<canvas class="zero-gravity" tabindex="0" role="img" aria-label="A person floats in mid-air. Drag or use the left and right arrow keys to turn them."></canvas>`,
    css: `.zero-gravity{display:block;width:100%;height:100vh;cursor:grab;touch-action:pan-y}`,
    // "<" is escaped so that text such as "</script>" cannot end the inline script.
    js: `${SHOWCASE_ENGINES.ZeroGravity}
mountZeroGravity(document.querySelector('.zero-gravity'), ${JSON.stringify(v, null, 2).replace(/</g, "\\u003c")});`,
  }),
  KoiPond: (v) => ({
    fill: true,
    body: `<div class="koi-pond"></div>`,
    css: `.koi-pond{position:relative;width:100%;height:100vh;overflow:hidden}`,
    // "<" is escaped so that text such as "</script>" cannot end the inline script.
    js: `${SHOWCASE_ENGINES.KoiPond}
mountKoiPond(document.querySelector('.koi-pond'), ${JSON.stringify(v, null, 2).replace(/</g, "\\u003c")});`,
  }),
  CheeringCrowd: (v) => ({
    fill: true,
    body: `<div class="cheering-crowd"></div>`,
    css: `.cheering-crowd{position:relative;width:100%;height:100vh;overflow:hidden}`,
    // "<" is escaped so that text such as "</script>" cannot end the inline script.
    js: `${SHOWCASE_ENGINES.CheeringCrowd}
mountCheeringCrowd(document.querySelector('.cheering-crowd'), ${JSON.stringify(v, null, 2).replace(/</g, "\\u003c")});`,
  }),
  GlassCarousel: (v) => ({
    fill: true,
    body: `<canvas class="glass-carousel" tabindex="0" role="img" aria-label="Carousel of nine illustrated cards on a diagonal. Use the left and right arrow keys to move."></canvas>`,
    css: `.glass-carousel{display:block;width:100%;height:100vh;cursor:grab;touch-action:pan-y}`,
    // "<" is escaped so that text such as "</script>" cannot end the inline script.
    js: `${SHOWCASE_ENGINES.GlassCarousel}
mountGlassCarousel(document.querySelector('.glass-carousel'), ${JSON.stringify(v, null, 2).replace(/</g, "\\u003c")});`,
  }),
  Carousel3D: (v) => ({
    body: `<div class="c3d"><div class="c3d-ring">${Array.from(
      { length: v.items },
      (_, i) =>
        `<div class="c3d-card" style="transform:rotateY(${(360 / v.items) * i}deg) translateZ(${v.radius}px);background:linear-gradient(160deg,hsl(${v.hueStart + i * 25},90%,65%),hsl(${v.hueStart + i * 25 + 40},80%,40%))">${String(i + 1).padStart(2, "0")}</div>`,
    ).join("")}</div></div>`,
    css: `.c3d{perspective:1100px;width:100%;height:${v.cardHeight + 120}px;display:grid;place-items:center;cursor:grab;touch-action:none}
.c3d-ring{position:relative;width:${v.cardWidth}px;height:${v.cardHeight}px;transform-style:preserve-3d;transform:rotateX(${v.tilt}deg)}
.c3d-card{position:absolute;inset:0;border-radius:16px;border:1px solid rgba(255,255,255,.25);display:grid;place-items:center;color:#fff;font:700 28px system-ui;backface-visibility:hidden;box-shadow:0 20px 40px -15px rgba(0,0,0,.6)}`,
    js: `(() => { const ring = document.querySelector('.c3d-ring'), zone = document.querySelector('.c3d'); let a = 0, drag = null, last = performance.now();
  zone.addEventListener('pointerdown', e => drag = e.clientX); addEventListener('pointerup', () => drag = null);
  zone.addEventListener('pointermove', e => { if (drag === null) return; a += (e.clientX - drag) * .4; drag = e.clientX; });
  (function tick(t) { if (${j(v.autoRotate)} && drag === null) a += ((t - last) / 1000) * ${360 / v.speed}; last = t; ring.style.transform = 'rotateX(${v.tilt}deg) rotateY(' + a + 'deg)'; requestAnimationFrame(tick); })(last);
})();`,
  }),
};

/** CSS-only components whose React render is fully static and self-contained. */
export const STATIC_MARKUP_COMPONENTS = new Set(["GradientText", "Aurora", "Beams", "MeshGradient", "ShimmerButton", "OrbitLoader"]);
export const FILL_STATIC = new Set(["Aurora", "Beams", "MeshGradient"]);
