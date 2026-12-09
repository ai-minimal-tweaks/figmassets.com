"use client";
import { useEffect, useRef, useState } from "react";

export type ScrambleTextProps = {
  text?: string;
  fontSize?: number;
  color?: string;
  scrambleColor?: string;
  speed?: number;
  characters?: string;
  revealFrom?: "start" | "end" | "center";
  loop?: boolean;
  monospace?: boolean;
};

export default function ScrambleText({
  text = "DECRYPTING ASSETS",
  fontSize = 48,
  color = "#0acf83",
  scrambleColor = "#3d6b57",
  speed = 40,
  characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*",
  revealFrom = "start",
  loop = true,
  monospace = true,
}: ScrambleTextProps) {
  const [output, setOutput] = useState<{ ch: string; done: boolean }[]>([]);
  const frame = useRef(0);

  useEffect(() => {
    let revealed = 0;
    let timer: ReturnType<typeof setInterval>;
    let restart: ReturnType<typeof setTimeout>;
    const order = Array.from(text).map((_, i) => i);
    if (revealFrom === "end") order.reverse();
    if (revealFrom === "center") {
      const mid = (text.length - 1) / 2;
      order.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    }
    const run = () => {
      revealed = 0;
      frame.current = 0;
      timer = setInterval(() => {
        frame.current++;
        if (frame.current % 2 === 0) revealed++;
        const done = new Set(order.slice(0, revealed));
        setOutput(
          Array.from(text).map((c, i) =>
            done.has(i) || c === " "
              ? { ch: c, done: true }
              : { ch: characters[Math.floor(Math.random() * characters.length)] ?? c, done: false },
          ),
        );
        if (revealed >= text.length) {
          clearInterval(timer);
          if (loop) restart = setTimeout(run, 1800);
        }
      }, speed);
    };
    run();
    return () => {
      clearInterval(timer);
      clearTimeout(restart);
    };
  }, [text, speed, characters, revealFrom, loop]);

  return (
    <p
      aria-label={text}
      style={{
        fontSize,
        fontWeight: 600,
        margin: 0,
        fontFamily: monospace ? "ui-monospace, SFMono-Regular, Menlo, monospace" : "inherit",
        letterSpacing: "0.04em",
        textAlign: "center",
      }}
    >
      {output.map((o, i) => (
        <span key={i} aria-hidden style={{ color: o.done ? color : scrambleColor }}>
          {o.ch}
        </span>
      ))}
    </p>
  );
}
