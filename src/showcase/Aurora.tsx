"use client";
import { useId } from "react";

export type AuroraProps = {
  colorA?: string;
  colorB?: string;
  colorC?: string;
  background?: string;
  speed?: number;
  blur?: number;
  intensity?: number;
  scale?: number;
  title?: string;
};

export default function Aurora({
  colorA = "#a259ff",
  colorB = "#1abcfe",
  colorC = "#0acf83",
  background = "#05050a",
  speed = 12,
  blur = 70,
  intensity = 70,
  scale = 100,
  title = "Aurora",
}: AuroraProps) {
  const id = useId().replace(/:/g, "");
  const blob = (color: string, i: number): React.CSSProperties => ({
    position: "absolute",
    width: `${55 * (scale / 100)}%`,
    height: `${65 * (scale / 100)}%`,
    left: `${[5, 40, 20][i]}%`,
    top: `${[10, 5, 40][i]}%`,
    borderRadius: "50%",
    background: color,
    opacity: intensity / 100,
    filter: `blur(${blur}px)`,
    mixBlendMode: "screen",
    animation: `au-${id}-${i} ${speed * (1 + i * 0.25)}s ease-in-out infinite alternate`,
  });
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background, display: "grid", placeItems: "center" }}>
      <style>{`
        @keyframes au-${id}-0{0%{transform:translate(0,0) rotate(0)}100%{transform:translate(30%,20%) rotate(40deg)}}
        @keyframes au-${id}-1{0%{transform:translate(0,0) scale(1)}100%{transform:translate(-35%,30%) scale(1.3)}}
        @keyframes au-${id}-2{0%{transform:translate(0,0) scale(1.1)}100%{transform:translate(20%,-35%) scale(.8)}}
      `}</style>
      <div style={blob(colorA, 0)} />
      <div style={blob(colorB, 1)} />
      <div style={blob(colorC, 2)} />
      {title && (
        <span style={{ position: "relative", color: "#fff", fontSize: 44, fontWeight: 700, letterSpacing: "-0.03em", mixBlendMode: "overlay" }}>
          {title}
        </span>
      )}
    </div>
  );
}
