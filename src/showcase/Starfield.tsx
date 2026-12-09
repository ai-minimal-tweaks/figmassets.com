"use client";
import { useEffect, useRef } from "react";

export type StarfieldProps = {
  count?: number;
  speed?: number;
  color?: string;
  background?: string;
  trails?: boolean;
  starSize?: number;
};

export default function Starfield({
  count = 600,
  speed = 4,
  color = "#cfe8ff",
  background = "#020205",
  trails = true,
  starSize = 1.4,
}: StarfieldProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, raf = 0;
    const stars = Array.from({ length: count }, () => ({ x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: Math.random() }));
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const tick = () => {
      ctx.globalAlpha = trails ? 0.25 : 1;
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      for (const s of stars) {
        if (!reduce) s.z -= speed * 0.0015;
        if (s.z <= 0.01) { s.x = (Math.random() - 0.5) * 2; s.y = (Math.random() - 0.5) * 2; s.z = 1; }
        const k = 0.5 / s.z;
        const px = s.x * k * w + w / 2, py = s.y * k * h + h / 2;
        if (px < 0 || px > w || py < 0 || py > h) continue;
        const r = (1 - s.z) * starSize * 2;
        ctx.globalAlpha = 1 - s.z;
        ctx.beginPath(); ctx.arc(px, py, Math.max(0.2, r), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [count, speed, color, background, trails, starSize]);
  return <canvas ref={ref} style={{ width: "100%", height: "100%", display: "block", background }} />;
}
