"use client";
import { useRef, useState } from "react";

export type DockProps = {
  items?: string;
  baseSize?: number;
  magnification?: number;
  distance?: number;
  background?: string;
  tileColor?: string;
  radius?: number;
};

export default function Dock({
  items = "🏠 Home\n🎨 Design\n🧩 Components\n⚡ Motion\n📦 Assets\n⚙️ Settings",
  baseSize = 48,
  magnification = 80,
  distance = 140,
  background = "#14141bcc",
  tileColor = "#23232d",
  radius = 18,
}: DockProps) {
  const list = items.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [icon, ...rest] = l.split(" ");
    return { icon, label: rest.join(" ") || icon };
  });
  const [sizes, setSizes] = useState<number[]>([]);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const measure = (mouseX: number | null) =>
    setSizes(
      list.map((_, i) => {
        const el = refs.current[i];
        if (mouseX === null || !el) return baseSize;
        const r = el.getBoundingClientRect();
        const d = Math.abs(mouseX - (r.left + r.width / 2));
        return baseSize + Math.max(0, 1 - d / distance) * (magnification - baseSize);
      }),
    );
  return (
    <nav
      onPointerMove={(e) => measure(e.clientX)}
      onPointerLeave={() => measure(null)}
      style={{
        display: "flex",
        alignItems: "flex-end",
        gap: 10,
        padding: 10,
        height: baseSize + 20,
        borderRadius: radius + 6,
        background,
        border: "1px solid rgba(255,255,255,.08)",
        backdropFilter: "blur(14px)",
      }}
    >
      {list.map((it, i) => {
        const size = sizes[i] ?? baseSize;
        return (
          <button
            key={i}
            ref={(n) => { refs.current[i] = n; }}
            aria-label={it.label}
            title={it.label}
            style={{
              width: size,
              height: size,
              borderRadius: radius,
              background: tileColor,
              border: "1px solid rgba(255,255,255,.08)",
              fontSize: size * 0.48,
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
              transition: "width .12s ease-out, height .12s ease-out",
              flexShrink: 0,
            }}
          >
            {it.icon}
          </button>
        );
      })}
    </nav>
  );
}
