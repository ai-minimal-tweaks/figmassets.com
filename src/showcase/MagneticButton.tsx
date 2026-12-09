"use client";
import { useRef, useState } from "react";

type Spacing = { top: number; right: number; bottom: number; left: number };
type Typography = { family: string; size: number; weight: number; tracking: number; lineHeight: number };

export type MagneticButtonProps = {
  label?: string;
  strength?: number;
  radius?: number;
  background?: string;
  color?: string;
  padding?: Spacing;
  typography?: Typography;
  glow?: boolean;
};

export default function MagneticButton({
  label = "Hover me",
  strength = 35,
  radius = 999,
  background = "#ffffff",
  color = "#09090b",
  padding = { top: 16, right: 32, bottom: 16, left: 32 },
  typography = { family: "inherit", size: 16, weight: 600, tracking: 0, lineHeight: 1.2 },
  glow = true,
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [o, setO] = useState({ x: 0, y: 0 });
  return (
    <div
      style={{ padding: 60, display: "inline-block" }}
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        setO({ x: (dx * strength) / 100, y: (dy * strength) / 100 });
      }}
      onPointerLeave={() => setO({ x: 0, y: 0 })}
    >
      <button
        ref={ref}
        style={{
          transform: `translate(${o.x}px, ${o.y}px)`,
          transition: "transform .25s cubic-bezier(.2,.9,.3,1.4)",
          padding: `${padding.top}px ${padding.right}px ${padding.bottom}px ${padding.left}px`,
          borderRadius: radius,
          background,
          color,
          border: 0,
          cursor: "pointer",
          fontFamily: typography.family,
          fontSize: typography.size,
          fontWeight: typography.weight,
          letterSpacing: `${typography.tracking}em`,
          lineHeight: typography.lineHeight,
          boxShadow: glow ? `0 10px 40px -8px ${background}99` : "none",
        }}
      >
        <span style={{ display: "inline-block", transform: `translate(${o.x * 0.3}px, ${o.y * 0.3}px)`, transition: "transform .25s" }}>{label}</span>
      </button>
    </div>
  );
}
