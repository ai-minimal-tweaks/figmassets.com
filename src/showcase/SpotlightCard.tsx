"use client";
import { useRef, useState } from "react";

export type SpotlightCardProps = {
  title?: string;
  body?: string;
  width?: number;
  height?: number;
  background?: string;
  borderColor?: string;
  spotlightColor?: string;
  spotlightSize?: number;
  radius?: number;
};

export default function SpotlightCard({
  title = "Spotlight",
  body = "Move your cursor across the card to light up the surface.",
  width = 340,
  height = 220,
  background = "#0e0e14",
  borderColor = "#26262f",
  spotlightColor = "#a259ff",
  spotlightSize = 260,
  radius = 20,
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0, active: false });
  return (
    <div
      ref={ref}
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        setPos({ x: e.clientX - r.left, y: e.clientY - r.top, active: true });
      }}
      onPointerLeave={() => setPos((p) => ({ ...p, active: false }))}
      style={{
        position: "relative",
        width,
        height,
        borderRadius: radius,
        background,
        border: `1px solid ${borderColor}`,
        overflow: "hidden",
        padding: 28,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
      }}
    >
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          opacity: pos.active ? 1 : 0,
          transition: "opacity .3s",
          background: `radial-gradient(${spotlightSize}px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}33, transparent 70%)`,
        }}
      />
      <h3 style={{ position: "relative", margin: 0, color: "#fff", fontSize: 22, fontWeight: 600 }}>{title}</h3>
      <p style={{ position: "relative", margin: "8px 0 0", color: "#9a9aa6", fontSize: 14, lineHeight: 1.5 }}>{body}</p>
    </div>
  );
}
