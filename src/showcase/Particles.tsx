"use client";
import { useEffect, useRef } from "react";

export type ParticlesProps = {
  count?: number;
  color?: string;
  linkColor?: string;
  background?: string;
  speed?: number;
  size?: number;
  linkDistance?: number;
  showLinks?: boolean;
  mouseRepel?: boolean;
};

export default function Particles({
  count = 90,
  color = "#ffffff",
  linkColor = "#a259ff",
  background = "#06060a",
  speed = 0.6,
  size = 2,
  linkDistance = 110,
  showLinks = true,
  mouseRepel = true,
}: ParticlesProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const mouse = { x: -9999, y: -9999 };
    const pts = Array.from({ length: count }, () => ({
      x: Math.random(), y: Math.random(),
      vx: (Math.random() - 0.5) * speed, vy: (Math.random() - 0.5) * speed,
      r: size * (0.5 + Math.random()),
    }));
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width; h = rect.height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    pts.forEach((p) => { p.x *= w; p.y *= h; });
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    };
    const onLeave = () => { mouse.x = mouse.y = -9999; };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);

    const draw = () => {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, w, h);
      for (const p of pts) {
        if (!reduce) { p.x += p.vx; p.y += p.vy; }
        if (mouseRepel) {
          const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
          if (d < 90 && d > 0) { p.x += (dx / d) * 2.5; p.y += (dy / d) * 2.5; }
        }
        if (p.x < 0) p.x = w; if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;
      }
      if (showLinks) {
        ctx.strokeStyle = linkColor;
        for (let i = 0; i < pts.length; i++)
          for (let j = i + 1; j < pts.length; j++) {
            const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
            if (d < linkDistance) {
              ctx.globalAlpha = 1 - d / linkDistance;
              ctx.lineWidth = 0.6;
              ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke();
            }
          }
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = color;
      for (const p of pts) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [count, color, linkColor, background, speed, size, linkDistance, showLinks, mouseRepel]);

  return <canvas ref={ref} style={{ width: "100%", height: "100%", display: "block" }} />;
}
