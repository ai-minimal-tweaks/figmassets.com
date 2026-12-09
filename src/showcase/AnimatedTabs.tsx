"use client";
import { motion } from "motion/react";
import { useId, useState } from "react";

export type AnimatedTabsProps = {
  tabs?: string;
  variant?: "pill" | "underline";
  accent?: string;
  textColor?: string;
  background?: string;
  radius?: number;
  stiffness?: number;
};

export default function AnimatedTabs({
  tabs = "Overview\nComponents\nPlayground\nExport",
  variant = "pill",
  accent = "#a259ff",
  textColor = "#ededf0",
  background = "#121219",
  radius = 999,
  stiffness = 380,
}: AnimatedTabsProps) {
  const list = tabs.split("\n").map((t) => t.trim()).filter(Boolean);
  const [active, setActive] = useState(0);
  const layoutId = useId();
  return (
    <div
      role="tablist"
      style={{
        display: "inline-flex",
        gap: 4,
        padding: variant === "pill" ? 5 : 0,
        background: variant === "pill" ? background : "transparent",
        borderRadius: radius,
        border: variant === "pill" ? "1px solid rgba(255,255,255,.08)" : "none",
        borderBottom: variant === "underline" ? "1px solid rgba(255,255,255,.1)" : undefined,
      }}
    >
      {list.map((t, i) => (
        <button
          key={t + i}
          role="tab"
          aria-selected={active === i}
          onClick={() => setActive(i)}
          style={{
            position: "relative",
            padding: "9px 18px",
            fontSize: 14,
            fontWeight: 500,
            color: active === i ? (variant === "pill" ? "#fff" : textColor) : `${textColor}99`,
            background: "transparent",
            border: 0,
            cursor: "pointer",
            borderRadius: radius,
          }}
        >
          {active === i && (
            <motion.span
              layoutId={layoutId}
              transition={{ type: "spring", stiffness, damping: 30 }}
              style={
                variant === "pill"
                  ? { position: "absolute", inset: 0, background: accent, borderRadius: radius, zIndex: 0 }
                  : { position: "absolute", left: 8, right: 8, bottom: -1, height: 2, background: accent, borderRadius: 2 }
              }
            />
          )}
          <span style={{ position: "relative", zIndex: 1 }}>{t}</span>
        </button>
      ))}
    </div>
  );
}
