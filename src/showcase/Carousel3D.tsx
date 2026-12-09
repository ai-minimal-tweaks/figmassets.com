"use client";
import { useEffect, useState } from "react";

export type Carousel3DProps = {
  items?: number;
  radius?: number;
  cardWidth?: number;
  cardHeight?: number;
  speed?: number;
  tilt?: number;
  autoRotate?: boolean;
  hueStart?: number;
};

export default function Carousel3D({
  items = 8,
  radius = 260,
  cardWidth = 130,
  cardHeight = 180,
  speed = 20,
  tilt = -8,
  autoRotate = true,
  hueStart = 260,
}: Carousel3DProps) {
  const [angle, setAngle] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  useEffect(() => {
    if (!autoRotate || drag !== null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      setAngle((a) => a + ((t - last) / 1000) * (360 / speed));
      last = t;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoRotate, speed, drag]);
  return (
    <div
      style={{ perspective: 1100, width: "100%", height: cardHeight + 120, display: "grid", placeItems: "center", cursor: drag !== null ? "grabbing" : "grab", touchAction: "none" }}
      onPointerDown={(e) => setDrag(e.clientX)}
      onPointerMove={(e) => {
        if (drag === null) return;
        setAngle((a) => a + (e.clientX - drag) * 0.4);
        setDrag(e.clientX);
      }}
      onPointerUp={() => setDrag(null)}
      onPointerLeave={() => setDrag(null)}
    >
      <div style={{ position: "relative", width: cardWidth, height: cardHeight, transformStyle: "preserve-3d", transform: `rotateX(${tilt}deg) rotateY(${angle}deg)` }}>
        {Array.from({ length: items }, (_, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 16,
              transform: `rotateY(${(360 / items) * i}deg) translateZ(${radius}px)`,
              background: `linear-gradient(160deg, hsl(${hueStart + i * 25},90%,65%), hsl(${hueStart + i * 25 + 40},80%,40%))`,
              border: "1px solid rgba(255,255,255,.25)",
              display: "grid",
              placeItems: "center",
              color: "#fff",
              fontWeight: 700,
              fontSize: 28,
              backfaceVisibility: "hidden",
              boxShadow: "0 20px 40px -15px rgba(0,0,0,.6)",
            }}
          >
            {String(i + 1).padStart(2, "0")}
          </div>
        ))}
      </div>
    </div>
  );
}
