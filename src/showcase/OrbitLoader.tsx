"use client";
import { useId } from "react";

export type OrbitLoaderProps = {
  variant?: "orbit" | "pulse" | "bars";
  size?: number;
  dots?: number;
  colorA?: string;
  colorB?: string;
  speed?: number;
};

export default function OrbitLoader({
  variant = "orbit",
  size = 72,
  dots = 8,
  colorA = "#a259ff",
  colorB = "#1abcfe",
  speed = 1.2,
}: OrbitLoaderProps) {
  const id = useId().replace(/:/g, "");
  const items = Array.from({ length: dots }, (_, i) => i);
  return (
    <div role="status" aria-label="Loading" style={{ width: size, height: size, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", gap: size * 0.06 }}>
      <style>{`
        @keyframes ol-spin-${id}{to{transform:rotate(360deg)}}
        @keyframes ol-pulse-${id}{0%,100%{transform:scale(.4);opacity:.3}50%{transform:scale(1);opacity:1}}
        @keyframes ol-bar-${id}{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}
      `}</style>
      {variant === "orbit" && (
        <div style={{ position: "absolute", inset: 0, animation: `ol-spin-${id} ${speed}s linear infinite` }}>
          {items.map((i) => {
            const a = (i / dots) * Math.PI * 2;
            const s = size * 0.14 * (0.4 + (i / dots) * 0.6);
            return (
              <span key={i} style={{ position: "absolute", left: size / 2 + Math.cos(a) * size * 0.38 - s / 2, top: size / 2 + Math.sin(a) * size * 0.38 - s / 2, width: s, height: s, borderRadius: "50%", background: i % 2 ? colorA : colorB, opacity: 0.3 + (i / dots) * 0.7 }} />
            );
          })}
        </div>
      )}
      {variant === "pulse" &&
        items.slice(0, Math.min(dots, 5)).map((i) => (
          <span key={i} style={{ width: size * 0.16, height: size * 0.16, borderRadius: "50%", background: i % 2 ? colorB : colorA, animation: `ol-pulse-${id} ${speed}s ease-in-out ${(i * speed) / 8}s infinite` }} />
        ))}
      {variant === "bars" &&
        items.map((i) => (
          <span key={i} style={{ width: size * 0.07, height: size * 0.7, borderRadius: 4, background: `linear-gradient(${colorA}, ${colorB})`, animation: `ol-bar-${id} ${speed}s ease-in-out ${(i * speed) / dots}s infinite` }} />
        ))}
    </div>
  );
}
