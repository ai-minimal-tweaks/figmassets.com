"use client";
import { motion } from "motion/react";
import { useEffect, useState } from "react";

export type BlurTextProps = {
  text?: string;
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  splitBy?: "words" | "chars";
  direction?: "top" | "bottom";
  duration?: number;
  stagger?: number;
  delay?: number;
  blur?: number;
  trigger?: "mount" | "loop" | "hover";
};

export default function BlurText({
  text = "Design that moves people",
  fontSize = 56,
  fontWeight = 600,
  color = "#ffffff",
  splitBy = "words",
  direction = "top",
  duration = 0.7,
  stagger = 0.08,
  delay = 0,
  blur = 12,
  trigger = "loop",
}: BlurTextProps) {
  const [cycle, setCycle] = useState(0);
  const parts = splitBy === "words" ? text.split(" ") : Array.from(text);
  const total = (delay + duration + stagger * parts.length) * 1000;

  useEffect(() => {
    if (trigger !== "loop") return;
    const id = setInterval(() => setCycle((c) => c + 1), total + 1600);
    return () => clearInterval(id);
  }, [trigger, total]);

  const offset = direction === "top" ? -24 : 24;

  return (
    <p
      key={`${cycle}-${text}-${splitBy}-${direction}-${blur}-${duration}-${stagger}-${delay}`}
      onMouseEnter={() => trigger === "hover" && setCycle((c) => c + 1)}
      style={{
        fontSize,
        fontWeight,
        color,
        lineHeight: 1.1,
        letterSpacing: "-0.02em",
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        textAlign: "center",
        margin: 0,
      }}
    >
      {parts.map((part, i) => (
        <motion.span
          key={i}
          initial={{ filter: `blur(${blur}px)`, opacity: 0, y: offset }}
          animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
          transition={{ duration, delay: delay + i * stagger, ease: [0.22, 1, 0.36, 1] }}
          style={{ display: "inline-block", whiteSpace: "pre", willChange: "transform, filter" }}
        >
          {part}
          {splitBy === "words" && i < parts.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </p>
  );
}
