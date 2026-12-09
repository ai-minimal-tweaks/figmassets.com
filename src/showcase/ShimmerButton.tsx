"use client";
import { useId } from "react";

export type ShimmerButtonProps = {
  label?: string;
  background?: string;
  shimmerColor?: string;
  textColor?: string;
  speed?: number;
  radius?: number;
  borderWidth?: number;
  fontSize?: number;
};

export default function ShimmerButton({
  label = "Get started",
  background = "#0b0b10",
  shimmerColor = "#a259ff",
  textColor = "#ffffff",
  speed = 2.5,
  radius = 14,
  borderWidth = 1.5,
  fontSize = 15,
}: ShimmerButtonProps) {
  const id = useId().replace(/:/g, "");
  return (
    <button
      style={{
        position: "relative",
        padding: `14px 28px`,
        borderRadius: radius,
        background,
        color: textColor,
        border: 0,
        fontSize,
        fontWeight: 600,
        cursor: "pointer",
        overflow: "hidden",
        isolation: "isolate",
      }}
    >
      <style>{`@keyframes sb-${id}{to{transform:rotate(360deg)}}`}</style>
      <span
        aria-hidden
        style={{
          position: "absolute",
          inset: "-150%",
          background: `conic-gradient(from 0deg, transparent 0 300deg, ${shimmerColor} 360deg)`,
          animation: `sb-${id} ${speed}s linear infinite`,
          zIndex: -2,
        }}
      />
      <span aria-hidden style={{ position: "absolute", inset: borderWidth, borderRadius: radius - borderWidth, background, zIndex: -1 }} />
      {label}
    </button>
  );
}
