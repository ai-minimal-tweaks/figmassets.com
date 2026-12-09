"use client";
import { useId } from "react";

export type BeamsProps = {
  beamCount?: number;
  color?: string;
  background?: string;
  speed?: number;
  angle?: number;
  beamWidth?: number;
  glow?: number;
};

export default function Beams({
  beamCount = 14,
  color = "#1abcfe",
  background = "#040409",
  speed = 4,
  angle = -30,
  beamWidth = 2,
  glow = 12,
}: BeamsProps) {
  const id = useId().replace(/:/g, "");
  const beams = Array.from({ length: beamCount }, (_, i) => {
    const seed = Math.sin(i * 91.7) * 10000;
    const r = seed - Math.floor(seed);
    return { left: (i / beamCount) * 140 - 20, delay: r * speed, len: 20 + r * 30, op: 0.35 + r * 0.65 };
  });
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background }}>
      <style>{`@keyframes bm-${id}{0%{transform:translateY(-120%)}100%{transform:translateY(320%)}}`}</style>
      <div style={{ position: "absolute", inset: "-50%", transform: `rotate(${angle}deg)` }}>
        {beams.map((b, i) => (
          <div key={i} style={{ position: "absolute", left: `${b.left}%`, top: 0, height: "100%", width: beamWidth, background: `linear-gradient(transparent, ${color}22, transparent)` }}>
            <div
              style={{
                width: "100%",
                height: `${b.len}%`,
                background: `linear-gradient(to bottom, transparent, ${color})`,
                boxShadow: `0 0 ${glow}px ${color}`,
                borderRadius: 999,
                opacity: b.op,
                animation: `bm-${id} ${speed + b.delay}s linear ${-b.delay}s infinite`,
              }}
            />
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at center, transparent 30%, ${background} 85%)` }} />
    </div>
  );
}
