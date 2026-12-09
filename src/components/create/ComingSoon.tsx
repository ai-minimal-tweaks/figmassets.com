"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRef } from "react";
import { motion, useReducedMotion } from "motion/react";

const WaterTank = dynamic(() => import("./WaterTank"), { ssr: false, loading: () => null });

const WORDS = ["COMING", "SOON"];
const COLORS = ["#F24E1E", "#FF7262", "#A259FF", "#1ABCFE", "#0ACF83", "#FFC83D"];

export function ComingSoon() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  // Pointer position drives every letter through CSS variables, so the
  // text follows the mouse without re-rendering React on each move.
  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || reduce) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", String((e.clientX - r.left) / r.width - 0.5));
    el.style.setProperty("--my", String((e.clientY - r.top) / r.height - 0.5));
  };

  let index = 0;
  return (
    <section
      ref={ref}
      onPointerMove={onMove}
      className="relative flex min-h-[calc(100dvh-56px)] flex-col items-center overflow-hidden px-4 pt-10 md:pt-12"
      style={{ ["--mx" as string]: 0, ["--my" as string]: 0 }}
    >
      <style>{`
        @keyframes cs-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-0.08em) } }
        .cs-letter {
          display: inline-block;
          transform: translate3d(calc(var(--mx) * var(--d) * 1px), calc(var(--my) * var(--d) * 0.6px), 0)
                     rotateY(calc(var(--mx) * 28deg)) rotateX(calc(var(--my) * -22deg));
          transition: transform .45s cubic-bezier(.2,.8,.2,1), color .3s;
          will-change: transform;
        }
        .cs-letter > span { display: inline-block; animation: cs-bob 2.6s ease-in-out infinite; animation-delay: var(--delay); }
        .cs-letter:hover { color: var(--c); transition-duration: .15s; }
        @media (prefers-reduced-motion: reduce) { .cs-letter, .cs-letter > span { transform: none !important; animation: none !important; } }
      `}</style>

      <h1 aria-label="Coming soon" className="relative z-10 select-none text-center font-semibold leading-[0.9] tracking-[-0.05em] [perspective:900px]">
        {WORDS.map((word) => (
          <span key={word} className="block text-[18vw] md:text-[112px] lg:text-[136px]">
            {Array.from(word).map((ch) => {
              const i = index++;
              return (
                <motion.span
                  key={i}
                  aria-hidden
                  className="cs-letter"
                  initial={{ opacity: 0, y: 80, rotateX: -80 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0 }}
                  transition={{ type: "spring", stiffness: 160, damping: 14, delay: 0.1 + i * 0.05 }}
                  style={{ ["--d" as string]: 30 + ((i * 37) % 70), ["--delay" as string]: `${i * 0.12}s`, ["--c" as string]: COLORS[i % COLORS.length] }}
                >
                  <span>{ch}</span>
                </motion.span>
              );
            })}
          </span>
        ))}
      </h1>

      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8, duration: 0.6 }}
        className="relative z-10 mt-5 max-w-xl text-center text-base leading-7 text-muted md:text-lg"
      >
        Soon you will be able to create your own animation presets and components in a sandbox, right here, and tune them with the same live controls as the library.
      </motion.p>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="relative z-10 mt-6">
        <Link href="/components" className="rounded-lg border border-line-strong px-4 py-2 text-sm text-fg transition-colors hover:bg-white/[.06]">
          Browse the library meanwhile
        </Link>
      </motion.div>

      <div className="relative -mt-2 h-[50vh] min-h-[320px] w-full max-w-[1100px] md:-mt-14 md:h-[58vh]">
        <WaterTank className="absolute inset-0" />
      </div>
      <p className="relative z-10 -mt-4 pb-10 text-center text-xs text-subtle">Move your cursor across the water. Click to make a splash.</p>
    </section>
  );
}
