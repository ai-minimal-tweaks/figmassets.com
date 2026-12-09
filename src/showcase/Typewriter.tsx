"use client";
import { useEffect, useMemo, useState } from "react";

export type TypewriterProps = {
  phrases?: string;
  prefix?: string;
  fontSize?: number;
  color?: string;
  accent?: string;
  typeSpeed?: number;
  deleteSpeed?: number;
  pause?: number;
  cursor?: string;
  loop?: boolean;
};

export default function Typewriter({
  phrases = "beautiful interfaces\nmotion systems\ncreative tools",
  prefix = "We craft",
  fontSize = 44,
  color = "#ededf0",
  accent = "#a259ff",
  typeSpeed = 70,
  deleteSpeed = 35,
  pause = 1400,
  cursor = "|",
  loop = true,
}: TypewriterProps) {
  const list = useMemo(() => phrases.split("\n").map((p) => p.trim()).filter(Boolean), [phrases]);
  const [state, setState] = useState({ key: phrases, index: 0, shown: "", deleting: false });
  // Restart typing whenever the phrase list changes.
  if (state.key !== phrases) setState({ key: phrases, index: 0, shown: "", deleting: false });
  const { index, shown, deleting } = state;

  useEffect(() => {
    if (!list.length) return;
    const full = list[index % list.length];
    const isLast = index % list.length === list.length - 1;
    let delay: number;
    let next: typeof state;
    if (!deleting && shown === full) {
      if (!loop && isLast) return;
      delay = pause;
      next = { ...state, deleting: true };
    } else if (deleting && shown === "") {
      delay = typeSpeed;
      next = { ...state, deleting: false, index: index + 1 };
    } else {
      delay = deleting ? deleteSpeed : typeSpeed;
      next = { ...state, shown: deleting ? full.slice(0, shown.length - 1) : full.slice(0, shown.length + 1) };
    }
    const t = setTimeout(() => setState(next), delay);
    return () => clearTimeout(t);
  }, [state, list, index, shown, deleting, loop, pause, typeSpeed, deleteSpeed]);

  return (
    <p style={{ fontSize, color, fontWeight: 600, letterSpacing: "-0.02em", margin: 0, textAlign: "center" }}>
      <style>{`@keyframes tw-blink{0%,49%{opacity:1}50%,100%{opacity:0}}`}</style>
      {prefix && <span>{prefix} </span>}
      <span style={{ color: accent }}>{shown}</span>
      <span style={{ color: accent, animation: "tw-blink 1s steps(1) infinite", marginLeft: 2 }}>{cursor}</span>
    </p>
  );
}
