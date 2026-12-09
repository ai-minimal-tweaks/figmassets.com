"use client";
import { useId } from "react";

export type MeshGradientProps = {
  colorA?: string;
  colorB?: string;
  colorC?: string;
  colorD?: string;
  speed?: number;
  blur?: number;
  grain?: boolean;
  grainOpacity?: number;
};

export default function MeshGradient({
  colorA = "#ff7262",
  colorB = "#a259ff",
  colorC = "#1abcfe",
  colorD = "#ffc83d",
  speed = 16,
  blur = 60,
  grain = true,
  grainOpacity = 18,
}: MeshGradientProps) {
  const id = useId().replace(/:/g, "");
  const noise =
    "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background: colorA }}>
      <style>{`@keyframes mg-${id}{0%{transform:rotate(0deg) scale(1.2)}50%{transform:rotate(180deg) scale(1.5)}100%{transform:rotate(360deg) scale(1.2)}}`}</style>
      <div
        style={{
          position: "absolute",
          inset: "-25%",
          background: `radial-gradient(at 20% 25%, ${colorB} 0px, transparent 50%), radial-gradient(at 80% 20%, ${colorC} 0px, transparent 50%), radial-gradient(at 70% 80%, ${colorD} 0px, transparent 50%), radial-gradient(at 15% 85%, ${colorC} 0px, transparent 45%)`,
          filter: `blur(${blur}px)`,
          animation: `mg-${id} ${speed}s linear infinite`,
        }}
      />
      {grain && <div style={{ position: "absolute", inset: 0, backgroundImage: noise, opacity: grainOpacity / 100, mixBlendMode: "overlay" }} />}
    </div>
  );
}
