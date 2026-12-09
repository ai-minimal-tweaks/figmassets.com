"use client";
import { motion } from "motion/react";
import { useEffect, useState } from "react";

export type SplitTextProps = {
  text?: string;
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  from?: "bottom" | "top" | "scale" | "rotate";
  duration?: number;
  stagger?: number;
  ease?: "smooth" | "spring" | "linear";
  loop?: boolean;
};

const initialFor = (from: string) => {
  switch (from) {
    case "top":
      return { y: "-110%", opacity: 0 };
    case "scale":
      return { scale: 0, opacity: 0 };
    case "rotate":
      return { rotateX: -90, y: "40%", opacity: 0 };
    default:
      return { y: "110%", opacity: 0 };
  }
};

export default function SplitText({
  text = "Split. Stagger. Reveal.",
  fontSize = 60,
  fontWeight = 700,
  color = "#ffffff",
  from = "bottom",
  duration = 0.6,
  stagger = 0.03,
  ease = "smooth",
  loop = true,
}: SplitTextProps) {
  const [cycle, setCycle] = useState(0);
  const chars = Array.from(text);
  useEffect(() => {
    if (!loop) return;
    const id = setInterval(() => setCycle((c) => c + 1), (duration + stagger * chars.length) * 1000 + 1800);
    return () => clearInterval(id);
  }, [loop, duration, stagger, chars.length]);

  const transition =
    ease === "spring"
      ? { type: "spring" as const, stiffness: 260, damping: 18 }
      : { duration, ease: ease === "linear" ? ("linear" as const) : ([0.16, 1, 0.3, 1] as const) };

  return (
    <h2
      key={`${cycle}-${text}-${from}-${ease}-${duration}-${stagger}`}
      aria-label={text}
      style={{ fontSize, fontWeight, color, letterSpacing: "-0.03em", margin: 0, lineHeight: 1.15, perspective: 600, textAlign: "center" }}
    >
      {chars.map((ch, i) => (
        <span key={i} aria-hidden style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top" }}>
          <motion.span
            style={{ display: "inline-block", whiteSpace: "pre", transformOrigin: "50% 100%" }}
            initial={initialFor(from)}
            animate={{ y: 0, scale: 1, rotateX: 0, opacity: 1 }}
            transition={{ ...transition, delay: i * stagger }}
          >
            {ch}
          </motion.span>
        </span>
      ))}
    </h2>
  );
}
