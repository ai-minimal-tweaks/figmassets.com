"use client";
import { useId } from "react";

export type GradientTextProps = {
  text?: string;
  fontSize?: number;
  fontWeight?: number;
  colorA?: string;
  colorB?: string;
  colorC?: string;
  speed?: number;
  angle?: number;
  showBorder?: boolean;
};

export default function GradientText({
  text = "Gradient magic",
  fontSize = 64,
  fontWeight = 700,
  colorA = "#ff7262",
  colorB = "#a259ff",
  colorC = "#1abcfe",
  speed = 6,
  angle = 90,
  showBorder = false,
}: GradientTextProps) {
  const id = useId().replace(/:/g, "");
  const gradient = `linear-gradient(${angle}deg, ${colorA}, ${colorB}, ${colorC}, ${colorB}, ${colorA})`;
  return (
    <div
      style={{
        position: "relative",
        display: "inline-flex",
        padding: showBorder ? "14px 28px" : 0,
        borderRadius: 999,
      }}
    >
      <style>{`@keyframes gt-${id}{0%{background-position:0% 50%}100%{background-position:300% 50%}}`}</style>
      {showBorder && (
        <span
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 999,
            padding: 1.5,
            background: gradient,
            backgroundSize: "300% 100%",
            animation: `gt-${id} ${speed}s linear infinite`,
            WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
            WebkitMaskComposite: "xor",
            maskComposite: "exclude",
          }}
        />
      )}
      <span
        style={{
          fontSize,
          fontWeight,
          letterSpacing: "-0.03em",
          lineHeight: 1.1,
          background: gradient,
          backgroundSize: "300% 100%",
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          animation: `gt-${id} ${speed}s linear infinite`,
        }}
      >
        {text}
      </span>
    </div>
  );
}
