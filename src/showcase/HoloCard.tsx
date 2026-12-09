"use client";
import { useRef, useState } from "react";

export type HoloCardProps = {
  title?: string;
  subtitle?: string;
  width?: number;
  height?: number;
  radius?: number;
  intensity?: number;
  base?: string;
  tilt?: number;
};

export default function HoloCard({
  title = "HOLO #001",
  subtitle = "Limited asset",
  width = 280,
  height = 390,
  radius = 18,
  intensity = 70,
  base = "#101018",
  tilt = 16,
}: HoloCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [p, setP] = useState({ x: 0.5, y: 0.5, on: false });
  const hue = p.x * 360;
  return (
    <div style={{ perspective: 1000 }}>
      <div
        ref={ref}
        onPointerMove={(e) => {
          const r = ref.current!.getBoundingClientRect();
          setP({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, on: true });
        }}
        onPointerLeave={() => setP({ x: 0.5, y: 0.5, on: false })}
        style={{
          position: "relative",
          width,
          height,
          borderRadius: radius,
          background: base,
          overflow: "hidden",
          transform: `rotateY(${(p.x - 0.5) * tilt * 2}deg) rotateX(${(0.5 - p.y) * tilt * 2}deg)`,
          transition: p.on ? "transform .1s" : "transform .6s ease",
          boxShadow: `0 0 ${p.on ? 50 : 20}px -10px hsla(${hue},90%,60%,.6)`,
          border: "1px solid rgba(255,255,255,.12)",
        }}
      >
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            opacity: intensity / 100,
            mixBlendMode: "color-dodge",
            background: `repeating-linear-gradient(${110 + p.x * 40}deg, hsl(${hue},100%,60%) 0%, hsl(${hue + 60},100%,60%) 8%, hsl(${hue + 140},100%,60%) 16%, hsl(${hue + 220},100%,60%) 24%, hsl(${hue},100%,60%) 32%)`,
            backgroundSize: "200% 200%",
            backgroundPosition: `${p.x * 100}% ${p.y * 100}%`,
            filter: "saturate(1.4) brightness(.8)",
          }}
        />
        <div
          aria-hidden
          style={{ position: "absolute", inset: 0, background: `radial-gradient(circle at ${p.x * 100}% ${p.y * 100}%, rgba(255,255,255,.35), transparent 45%)`, mixBlendMode: "overlay" }}
        />
        <div style={{ position: "absolute", inset: 14, border: "1px solid rgba(255,255,255,.25)", borderRadius: radius - 6 }} />
        <div style={{ position: "absolute", left: 28, bottom: 28, color: "#fff" }}>
          <div style={{ fontSize: 12, letterSpacing: ".2em", opacity: 0.7 }}>{subtitle.toUpperCase()}</div>
          <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-.02em" }}>{title}</div>
        </div>
      </div>
    </div>
  );
}
