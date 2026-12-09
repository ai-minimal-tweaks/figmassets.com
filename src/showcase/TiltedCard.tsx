"use client";
import { useRef, useState } from "react";

export type TiltedCardProps = {
  title?: string;
  caption?: string;
  width?: number;
  height?: number;
  tilt?: number;
  hoverScale?: number;
  radius?: number;
  colorA?: string;
  colorB?: string;
  glare?: boolean;
};

export default function TiltedCard({
  title = "Tilted Card",
  caption = "Perspective-driven hover",
  width = 300,
  height = 360,
  tilt = 14,
  hoverScale = 1.05,
  radius = 24,
  colorA = "#ff7262",
  colorB = "#a259ff",
  glare = true,
}: TiltedCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [t, setT] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, on: false });
  return (
    <div style={{ perspective: 900 }}>
      <div
        ref={ref}
        onPointerMove={(e) => {
          const r = ref.current!.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          setT({ rx: (0.5 - py) * tilt * 2, ry: (px - 0.5) * tilt * 2, gx: px * 100, gy: py * 100, on: true });
        }}
        onPointerLeave={() => setT({ rx: 0, ry: 0, gx: 50, gy: 50, on: false })}
        style={{
          position: "relative",
          width,
          height,
          borderRadius: radius,
          background: `linear-gradient(140deg, ${colorA}, ${colorB})`,
          transform: `rotateX(${t.rx}deg) rotateY(${t.ry}deg) scale(${t.on ? hoverScale : 1})`,
          transition: t.on ? "transform .08s linear" : "transform .5s cubic-bezier(.2,.8,.2,1)",
          transformStyle: "preserve-3d",
          boxShadow: "0 30px 60px -20px rgba(0,0,0,.6)",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", left: 24, right: 24, bottom: 24, transform: "translateZ(40px)" }}>
          <div style={{ color: "#fff", fontSize: 24, fontWeight: 700 }}>{title}</div>
          <div style={{ color: "rgba(255,255,255,.8)", fontSize: 14, marginTop: 4 }}>{caption}</div>
        </div>
        {glare && (
          <div
            aria-hidden
            style={{
              position: "absolute",
              inset: 0,
              background: `radial-gradient(circle at ${t.gx}% ${t.gy}%, rgba(255,255,255,.45), transparent 55%)`,
              opacity: t.on ? 1 : 0,
              transition: "opacity .3s",
              mixBlendMode: "overlay",
            }}
          />
        )}
      </div>
    </div>
  );
}
