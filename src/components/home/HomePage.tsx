"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
} from "motion/react";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";
import { CATEGORIES, getDefaults, type ComponentDefinition, type PropValue, type PropValues } from "@/lib/schema";
import { ComponentRenderer } from "../library/ComponentRenderer";
import { HUE, LiveThumbnail } from "../library/ComponentCard";
import { ControlsPanel } from "../playground/ControlsPanel";
import { cn } from "../ui";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { CrewHandle } from "./Hero3D";

const Hero3D = dynamic(() => import("./Hero3D"), { ssr: false, loading: () => null });

const FIGMA = ["#F24E1E", "#FF7262", "#A259FF", "#1ABCFE", "#0ACF83", "#FFC83D"];
const byId = (id: string) => BUILTIN_COMPONENTS.find((c) => c.id === id)!;

/* ================================ 1. HERO ================================ */

/** Letters that spring in, hop when touched and ripple every few seconds. */
function BouncyWord({ text, delay = 0, className }: { text: string; delay?: number; className?: string }) {
  return (
    <span className={cn("inline-block whitespace-nowrap", className)} aria-label={text}>
      {Array.from(text).map((ch, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="hero-letter inline-block"
          initial={{ y: "110%", rotate: i % 2 ? 18 : -18, opacity: 0 }}
          animate={{ y: 0, rotate: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 14, delay: delay + i * 0.045 }}
          whileHover={{ y: -18, rotate: i % 2 ? 10 : -10, color: FIGMA[(i + 2) % FIGMA.length], transition: { type: "spring", stiffness: 500, damping: 10 } }}
          style={{ ["--i" as string]: i }}
        >
          {ch === " " ? " " : ch}
        </motion.span>
      ))}
    </span>
  );
}

const ROTATING = [
  { word: "alive.", color: "#1ABCFE" },
  { word: "to play.", color: "#FFC83D" },
  { word: "unstuck.", color: "#0ACF83" },
  { word: "dancing.", color: "#FF7262" },
  { word: "to life.", color: "#A259FF" },
];

function RotatingWord() {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setI((n) => (n + 1) % ROTATING.length), 2600);
    return () => clearInterval(id);
  }, [reduce]);
  const cur = ROTATING[i];
  return (
    <span className="relative inline-grid align-baseline [perspective:600px]">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={cur.word} className="col-start-1 row-start-1 inline-block whitespace-nowrap" style={{ color: cur.color }}>
          {Array.from(cur.word).map((ch, k) => (
            <motion.span
              key={k}
              className="inline-block origin-bottom"
              initial={{ rotateX: -90, y: "0.4em", opacity: 0 }}
              animate={{ rotateX: 0, y: 0, opacity: 1 }}
              exit={{ rotateX: 90, y: "-0.4em", opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 20, delay: k * 0.03 }}
            >
              {ch === " " ? " " : ch}
            </motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Tiny logo-coloured shapes that chase the cursor with increasing lag. */
function Chaser({ color, i, x, y }: { color: string; i: number; x: MotionValue<number>; y: MotionValue<number> }) {
  const sx = useSpring(x, { stiffness: 260 - i * 34, damping: 18 + i * 2 });
  const sy = useSpring(y, { stiffness: 260 - i * 34, damping: 18 + i * 2 });
  const size = 14 - i;
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute left-0 top-0 z-30"
      style={{ x: sx, y: sy, width: size, height: size, marginLeft: 14 + i * 6, marginTop: 12 + i * 5, background: color, borderRadius: i % 3 === 0 ? "50%" : i % 3 === 1 ? 3 : "50% 50% 50% 0", rotate: i * 30 }}
    />
  );
}

function Hero() {
  const crew = useRef<CrewHandle>(null);
  const [assembled, setAssembled] = useState(true);
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const fine = useMediaQuery("(pointer: fine)", false);
  const mx = useMotionValue(-100);
  const my = useMotionValue(-100);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const textY = useTransform(scrollYProgress, [0, 1], [0, -160]);
  const crewY = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const crewScale = useTransform(scrollYProgress, [0, 1], [1, 0.85]);
  const fade = useTransform(scrollYProgress, [0, 0.75], [1, 0]);

  return (
    <section
      ref={ref}
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        mx.set(e.clientX - r.left);
        my.set(e.clientY - r.top);
      }}
      className="relative -mt-14 overflow-hidden pt-14"
    >
      <style>{`
        @keyframes hero-hop { 0%, 88%, 100% { transform: translateY(0) } 92% { transform: translateY(-0.16em) } 96% { transform: translateY(0.02em) } }
        .hero-wave .hero-letter { animation: hero-hop 7s ease-in-out infinite; animation-delay: calc(2.2s + var(--i) * 0.05s); }
        @media (prefers-reduced-motion: reduce) { .hero-wave .hero-letter { animation: none } }
      `}</style>
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-60 [mask-image:radial-gradient(ellipse_at_60%_40%,black_10%,transparent_70%)]" />
      {fine && !reduce && FIGMA.map((c, i) => <Chaser key={c} color={c} i={i} x={mx} y={my} />)}

      <div className="relative mx-auto grid w-full max-w-[1440px] items-center gap-4 px-5 pb-12 pt-6 md:px-8 lg:min-h-[calc(100dvh-56px)] lg:grid-cols-[1.1fr_1fr] lg:pb-16">
        <motion.div style={{ y: textY, opacity: fade }} className="relative z-20 order-2 lg:order-1">
          <h1 className="hero-wave text-[13.5vw] font-semibold leading-[0.95] tracking-[-0.045em] text-white sm:text-7xl xl:text-[104px]">
            <BouncyWord text="Components" />
            <br />
            <BouncyWord text="that come " delay={0.45} />
            <br className="sm:hidden" />
            <RotatingWord />
          </h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.6 }} className="mt-7 max-w-lg text-lg leading-8 text-[#d2d2da]">
            Animated components for websites, videos and decks. Play with every setting, watch it change live, then take the code with you.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.05, duration: 0.6 }} className="mt-9 flex flex-wrap gap-3">
            <Link href="/components" className="rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-black transition-transform duration-300 hover:-rotate-2 hover:scale-[1.04] active:scale-95">
              Browse components
            </Link>
            <Link href="/explore" className="rounded-full border border-white/30 px-6 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-white hover:text-black">
              Walk the gallery
            </Link>
          </motion.div>
        </motion.div>

        <motion.div style={{ y: crewY, scale: crewScale }} className="relative order-1 h-[360px] sm:h-[440px] lg:order-2 lg:h-[640px]">
          <Hero3D ref={crew} className="absolute inset-0" onAssembledChange={setAssembled} />
          <div className="absolute bottom-1 left-1/2 z-20 flex -translate-x-1/2 gap-1 rounded-full border border-white/15 bg-black/60 p-1 backdrop-blur">
            <button onClick={() => crew.current?.wave()} className="rounded-full px-4 py-1.5 text-[13px] text-white/80 transition hover:bg-white/10 hover:text-white">
              Wave
            </button>
            <button onClick={() => crew.current?.toggle()} className="rounded-full px-4 py-1.5 text-[13px] text-white/80 transition hover:bg-white/10 hover:text-white">
              {assembled ? "Scatter" : "Assemble"}
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ========================= 2. KINETIC TYPE BAND ========================= */

function BandRow({ words, x, skew, outline }: { words: string[]; x: MotionValue<string>; skew: MotionValue<number>; outline?: boolean }) {
  return (
    <motion.div style={{ x, skewX: skew }} className="flex w-max whitespace-nowrap">
      {[...words, ...words].map((w, i) => (
        <span
          key={i}
          className="text-[15vw] font-semibold leading-[1.05] tracking-[-0.04em] md:text-[9vw]"
          style={outline ? { color: "transparent", WebkitTextStroke: "1.5px rgba(255,255,255,.6)" } : { color: i % 3 === 1 ? FIGMA[(i + 3) % FIGMA.length] : "#ffffff" }}
        >
          {w}
          <span className="px-[0.3em] text-white/25">/</span>
        </span>
      ))}
    </motion.div>
  );
}

function KineticBand() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), { stiffness: 120, damping: 30 });
  const skew = useTransform(velocity, [-2500, 0, 2500], [8, 0, -8]);
  const x1 = useTransform(scrollYProgress, [0, 1], ["5%", "-35%"]);
  const x2 = useTransform(scrollYProgress, [0, 1], ["-35%", "5%"]);
  return (
    <section ref={ref} aria-label="Works with your stack" className="overflow-hidden border-y border-white/10 bg-black py-10 md:py-14">
      <BandRow words={["React", "Next.js", "Claude Code", "Figma Make", "Motion"]} x={x1} skew={skew} />
      <BandRow words={["HTML", "CSS", "Tailwind", "Three.js", "JSON", "TypeScript"]} x={x2} skew={skew} outline />
    </section>
  );
}

/* ========================= 3. CANVAS (THE LIBRARY) ========================= */

type TileSpec = { id: string; cls: string; from: [number, number, number]; values?: Partial<PropValues> };

const TILES: TileSpec[] = [
  { id: "aurora", cls: "md:col-span-4 md:row-span-2", from: [-180, 120, -8], values: { title: "Figma Assets" } },
  { id: "magnetic-button", cls: "md:col-span-2", from: [220, -80, 10], values: { label: "Try to catch me" } },
  { id: "orbit-loader", cls: "md:col-span-2", from: [260, 140, -12] },
  { id: "blur-text", cls: "md:col-span-3", from: [-240, 60, 6], values: { fontSize: 40, text: "Make every pixel move" } },
  { id: "dock", cls: "md:col-span-3", from: [200, 120, -6], values: { baseSize: 40, magnification: 66 } },
  { id: "carousel-3d", cls: "md:col-span-2 md:row-span-2", from: [-160, 200, 12], values: { radius: 170, cardWidth: 90, cardHeight: 130, items: 7 } },
  { id: "glass-card", cls: "md:col-span-2 md:row-span-2", from: [0, 260, -4], values: { width: 300 } },
  { id: "particles", cls: "md:col-span-2 md:row-span-2", from: [180, 220, 8] },
];

function CanvasTile({ spec, progress, index }: { spec: TileSpec; progress: MotionValue<number>; index: number }) {
  const def = byId(spec.id);
  const start = 0.05 + (index % 4) * 0.04;
  const x = useTransform(progress, [start, start + 0.45], [spec.from[0], 0]);
  const y = useTransform(progress, [start, start + 0.45], [spec.from[1], 0]);
  const rotate = useTransform(progress, [start, start + 0.45], [spec.from[2], 0]);
  const opacity = useTransform(progress, [start, start + 0.25], [0, 1]);
  const [hover, setHover] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "100px" });
  const values = useMemo(() => ({ ...getDefaults(def), ...spec.values }) as PropValues, [def, spec.values]);
  return (
    <motion.div ref={ref} style={{ x, y, rotate, opacity }} className={cn("flex flex-col", spec.cls)} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <Link href={`/components/${def.id}`} className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium" style={{ color: "#c79bff" }}>
        <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden>
          <path d="M5 0 10 5 5 10 0 5Z" fill={HUE.component} />
        </svg>
        {def.name}
      </Link>
      <div className="relative min-h-0 flex-1 rounded-[4px] border border-fig-border" style={{ background: def.preview.background }}>
        {inView && <ComponentRenderer def={{ ...def, preview: { ...def.preview, padding: 12 } }} values={values} />}
        <div className={cn("pointer-events-none absolute -inset-[3px] rounded-[5px] border-[1.5px] transition-opacity", hover ? "opacity-100" : "opacity-0")} style={{ borderColor: HUE.select }}>
          {["-left-1 -top-1", "-right-1 -top-1", "-left-1 -bottom-1", "-right-1 -bottom-1"].map((p) => (
            <span key={p} className={cn("absolute h-2 w-2 border-[1.5px] bg-white", p)} style={{ borderColor: HUE.select }} />
          ))}
        </div>
      </div>
    </motion.div>
  );
}

function CanvasLibrary() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 24 });
  return (
    <section ref={ref} className="bg-figma-canvas overflow-x-clip border-b border-fig-border px-5 py-24 md:px-8 md:py-32">
      <div className="mx-auto w-full max-w-[1280px]">
        <div className="mb-14 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="font-mono text-[13px] text-[#8fd6ff]">Page 1 / Library</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-white md:text-6xl">Every frame on this canvas is running for real.</h2>
          </div>
          <p className="max-w-sm text-[15px] leading-7 text-[#c4c4cc]">Hover to select one like you would in Figma, then drag, click and poke at it. Open any frame to tune it in the playground.</p>
        </div>
        <div className="grid auto-rows-[200px] gap-x-5 gap-y-9 md:grid-cols-6">
          {TILES.map((t, i) => (
            <CanvasTile key={t.id} spec={t} progress={progress} index={i} />
          ))}
        </div>
        <div className="mt-14">
          <Link href="/components" className="inline-block rounded-md px-5 py-3 text-[15px] font-semibold text-white transition-transform hover:-translate-y-0.5" style={{ background: "#0D99FF" }}>
            Open all {BUILTIN_COMPONENTS.length} components
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ========================= 4. POSTERS (HOW IT WORKS) ========================= */

const POSTERS = [
  { n: "01", title: "Find something that moves you.", body: "Search text effects, backgrounds, cards, navigation, buttons and 3D scenes. Every one is live.", bg: "#F24E1E", fg: "#1a0700" },
  { n: "02", title: "Make it yours without writing code.", body: "Sliders, colours, type and spacing controls redraw the preview the instant you touch them.", bg: "#A259FF", fg: "#14002e" },
  { n: "03", title: "Take the code and ship it.", body: "Copy React, HTML and CSS, Tailwind or JSON, or download a ZIP with all of it and a README.", bg: "#0ACF83", fg: "#00170e" },
];

function Poster({ p, className }: { p: (typeof POSTERS)[number]; className?: string }) {
  return (
    <article className={cn("flex shrink-0 flex-col justify-between rounded-[28px] p-8 md:p-12", className)} style={{ background: p.bg, color: p.fg }}>
      <span className="text-[30vw] font-semibold leading-[0.8] tracking-[-0.06em] md:text-[180px] xl:text-[220px]">{p.n}</span>
      <div>
        <h3 className="max-w-xl text-3xl font-semibold leading-[1.05] tracking-tight md:text-5xl">{p.title}</h3>
        <p className="mt-4 max-w-md text-base leading-7 opacity-85 md:text-lg">{p.body}</p>
      </div>
    </article>
  );
}

function Posters() {
  const ref = useRef<HTMLElement>(null);
  const desktop = useMediaQuery("(min-width: 900px)", true);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  // Each poster is (100vw - 6rem) wide with a 2rem gap, so the track slides 2 posters plus 2 gaps.
  const x = useTransform(scrollYProgress, [0.05, 0.95], [0, 1], { clamp: true });
  const translate = useTransform(x, (v) => `calc(${-v} * (200vw - 8rem))`);

  if (!desktop)
    return (
      <section className="space-y-5 bg-[#0e0e10] px-5 py-20">
        <h2 className="mb-8 text-4xl font-semibold tracking-tight text-white">How it works</h2>
        {POSTERS.map((p, i) => (
          <motion.div
            key={p.n}
            initial={{ opacity: 0, y: 50, rotate: i % 2 ? 2 : -2 }}
            whileInView={{ opacity: 1, y: 0, rotate: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ type: "spring", stiffness: 120, damping: 16 }}
          >
            <Poster p={p} className="min-h-[68vh]" />
          </motion.div>
        ))}
      </section>
    );

  return (
    <section ref={ref} className="relative h-[300vh] bg-[#0e0e10]" aria-label="How it works">
      <div className="sticky top-14 flex h-[calc(100dvh-56px)] items-center overflow-hidden">
        <motion.div style={{ x: translate }} className="flex h-[78%] w-max gap-8 px-8">
          {POSTERS.map((p) => (
            <Poster key={p.n} p={p} className="h-full w-[calc(100vw-6rem)]" />
          ))}
        </motion.div>
        <p className="absolute left-8 top-6 font-mono text-[13px] text-white/70">How it works, in three posters</p>
      </div>
    </section>
  );
}

/* ========================= 5. LIGHT PLAYGROUND ========================= */

function LightPlayground() {
  const def = byId("glass-card");
  const [values, setValues] = useState<PropValues>(() => getDefaults(def));
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [32, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.86, 1]);
  return (
    <section ref={ref} className="bg-[#f2f1ed] px-5 py-24 text-[#111] md:px-8 md:py-32">
      <div className="mx-auto w-full max-w-[1280px]">
        <div className="mb-14 max-w-3xl">
          <h2 className="text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">Drag a slider and watch the card answer back.</h2>
          <p className="mt-5 max-w-xl text-lg leading-8 text-[#45454d]">This is the real playground. Change the blur, the tint, the corners. Nothing here is a recording.</p>
        </div>
        <div className="[perspective:1400px]">
          <motion.div
            style={{ rotateX, scale, transformOrigin: "50% 100%" }}
            className="grid overflow-hidden rounded-2xl border border-black/10 bg-panel shadow-[0_50px_100px_-40px_rgba(0,0,0,.55)] lg:grid-cols-[320px_1fr]"
          >
            <div className="max-h-[260px] overflow-y-auto border-b border-line lg:max-h-[520px] lg:border-b-0 lg:border-r">
              <ControlsPanel def={def} values={values} onChange={(k: string, v: PropValue) => setValues((p) => ({ ...p, [k]: v }))} onReset={() => setValues(getDefaults(def))} />
            </div>
            <div className="relative order-first min-h-[360px] lg:order-none lg:min-h-[420px]" style={{ background: def.preview.background }}>
              <ComponentRenderer def={def} values={values} />
            </div>
          </motion.div>
        </div>
        <Link href="/components/glass-card" className="mt-10 inline-block rounded-full bg-[#111] px-6 py-3.5 text-[15px] font-semibold text-white transition-transform hover:-translate-y-0.5">
          Open the full playground
        </Link>
      </div>
    </section>
  );
}

/* ========================= 6. TERMINAL (SOURCES) ========================= */

const TERMINAL = [
  { t: '$ claude "build a pulsing status badge in React"', c: "#e6e6e6" },
  { t: "  wrote GlowBadge.tsx, 5 props detected", c: "#0ACF83" },
  { t: "$ figma make: export StatCard.tsx", c: "#e6e6e6" },
  { t: "  react and tailwind, 1 figma asset mapped", c: "#0ACF83" },
  { t: "$ review --sandbox GlowBadge.tsx StatCard.tsx", c: "#e6e6e6" },
  { t: "  no network, no storage, isolated iframe: passed", c: "#1ABCFE" },
  { t: "$ publish", c: "#e6e6e6" },
  { t: "  2 components added to figmassets.com", c: "#FFC83D" },
];

function TerminalSources() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-120px" });
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const id = setInterval(() => setShown((n) => (n >= TERMINAL.length ? n : n + 1)), 420);
    return () => clearInterval(id);
  }, [inView]);
  return (
    <section className="bg-black px-5 py-24 md:px-8 md:py-32">
      <div className="mx-auto grid w-full max-w-[1280px] gap-14 lg:grid-cols-[1fr_1.15fr] lg:items-center">
        <div>
          <h2 className="font-mono text-3xl leading-tight text-white md:text-[44px] md:leading-[1.15]">
            Made in Claude Code.
            <br />
            Made in Figma Make.
            <br />
            <span className="text-[#9a9aa4]">Reviewed, then published here.</span>
          </h2>
          <p className="mt-6 max-w-md font-mono text-[15px] leading-7 text-[#c4c4cc]">
            Components arrive from the tools designers and developers already use. Each one is converted to a single schema, checked in a sandbox, and keeps its original source.
          </p>
        </div>
        <div ref={ref} className="overflow-hidden rounded-xl border border-white/15 bg-[#0b0b0b] shadow-[0_40px_120px_-40px_rgba(26,188,254,.35)]">
          <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
            {["#F24E1E", "#FFC83D", "#0ACF83"].map((c) => (
              <span key={c} className="h-3 w-3 rounded-full" style={{ background: c }} />
            ))}
            <span className="ml-3 font-mono text-xs text-white/60">~/figmassets</span>
          </div>
          <pre className="min-h-[330px] overflow-x-auto p-5 font-mono text-[13px] leading-8 md:text-[15px]">
            {TERMINAL.slice(0, shown).map((l, i) => (
              <motion.div key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} style={{ color: l.c }}>
                {l.t}
              </motion.div>
            ))}
            <span className="inline-block h-5 w-2.5 translate-y-1 animate-pulse bg-white/80" />
          </pre>
        </div>
      </div>
    </section>
  );
}

/* ========================= 7. CATEGORY INDEX ========================= */

function CategoryIndex() {
  const fine = useMediaQuery("(pointer: fine)", false);
  const [active, setActive] = useState<string | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 24 });
  const sy = useSpring(y, { stiffness: 220, damping: 24 });
  const ref = useRef<HTMLElement>(null);
  const rows = CATEGORIES.map((c, i) => ({
    ...c,
    color: FIGMA[i % FIGMA.length],
    count: BUILTIN_COMPONENTS.filter((d) => d.category === c.id).length,
    hero: [...BUILTIN_COMPONENTS].filter((d) => d.category === c.id).sort((a, b) => b.popularity - a.popularity)[0] as ComponentDefinition | undefined,
  })).filter((r) => r.hero);
  const activeRow = rows.find((r) => r.id === active);

  return (
    <section
      ref={ref}
      className="relative bg-[#0b0b0d] px-5 py-24 md:px-8 md:py-32"
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        x.set(e.clientX - r.left + 28);
        y.set(e.clientY - r.top - 90);
      }}
      onMouseLeave={() => setActive(null)}
    >
      <div className="mx-auto w-full max-w-[1280px]">
        <h2 className="mb-12 text-sm uppercase tracking-[.3em] text-[#b0b0ba]">The index</h2>
        <ul>
          {rows.map((r, i) => (
            <motion.li
              key={r.id}
              initial={{ opacity: 0, x: -60 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.6, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="border-t border-white/15 last:border-b"
            >
              <Link href={`/components?category=${r.id}`} onMouseEnter={() => setActive(r.id)} className="group flex items-center gap-4 py-5 md:py-6">
                <span className="w-8 font-mono text-sm text-[#8a8a94] md:w-10">{String(i + 1).padStart(2, "0")}</span>
                <span
                  className="flex-1 text-[8vw] font-semibold leading-none tracking-[-0.04em] text-white transition-[color,transform] duration-300 group-hover:translate-x-3 md:text-7xl"
                  style={active === r.id ? { color: r.color } : undefined}
                >
                  {r.label}
                </span>
                {!fine && r.hero && <LiveThumbnail def={r.hero} className="aspect-[16/10] w-20 shrink-0 rounded-md border border-white/15" />}
                <span className="font-mono text-sm text-[#b0b0ba]">{r.count}</span>
              </Link>
            </motion.li>
          ))}
        </ul>
      </div>
      {fine && (
        <motion.div className="pointer-events-none absolute left-0 top-0 z-20 w-[320px]" style={{ x: sx, y: sy }}>
          <AnimatePresence>
            {activeRow?.hero && (
              <motion.div
                key={activeRow.id}
                initial={{ opacity: 0, scale: 0.8, rotate: -6 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.8, rotate: 6 }}
                transition={{ type: "spring", stiffness: 300, damping: 22 }}
              >
                <LiveThumbnail def={activeRow.hero} active className="aspect-[16/10] w-full rounded-xl border-2 border-white/80 shadow-2xl" />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </section>
  );
}

/* ========================= 8. ASSEMBLE CTA ========================= */

const PIECES = [
  { d: "M18.5 0H9.5a9.5 9.5 0 0 0 0 19h9z", c: "#F24E1E", from: [-260, -180, -120] },
  { d: "M19.5 0h9a9.5 9.5 0 0 1 0 19h-9z", c: "#FF7262", from: [240, -220, 140] },
  { d: "M18.5 20H9.5a9 9 0 0 0 0 18h9z", c: "#A259FF", from: [-300, 40, 200] },
  { d: "M28.5 19.5c.75 5.9 2.6 7.75 8.5 8.5-5.9.75-7.75 2.6-8.5 8.5-.75-5.9-2.6-7.75-8.5-8.5 5.9-.75 7.75-2.6 8.5-8.5z", c: "#1ABCFE", from: [300, 0, -180] },
  { d: "M18.5 39H9.5a9.25 9.25 0 1 0 9 9.25z", c: "#0ACF83", from: [-200, 240, -90] },
  { d: "M27 41.9Q28.5 40.4 30 41.9L34.6 46.5Q36.1 48 34.6 49.5L30 54.1Q28.5 55.6 27 54.1L22.4 49.5Q20.9 48 22.4 46.5Z", c: "#FFC83D", from: [220, 260, 160] },
] as const;

function Piece({ p, progress }: { p: (typeof PIECES)[number]; progress: MotionValue<number> }) {
  const x = useTransform(progress, [0, 1], [p.from[0], 0]);
  const y = useTransform(progress, [0, 1], [p.from[1], 0]);
  const rotate = useTransform(progress, [0, 1], [p.from[2], 0]);
  return (
    <motion.svg viewBox="-1 -1 40 59" className="absolute inset-0 h-full w-full overflow-visible" style={{ x, y, rotate }} aria-hidden>
      <path d={p.d} fill={p.c} />
    </motion.svg>
  );
}

function AssembleCta() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const progress = useSpring(scrollYProgress, { stiffness: 80, damping: 20 });
  const textOpacity = useTransform(progress, [0.6, 1], [0, 1]);
  const textY = useTransform(progress, [0.6, 1], [30, 0]);
  return (
    <section ref={ref} className="overflow-hidden bg-[#0b0b0d] px-5 pb-28 pt-40 md:pb-40 md:pt-56">
      <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
        <div className="relative h-[180px] w-[120px] md:h-[240px] md:w-[160px]">
          {PIECES.map((p) => (
            <Piece key={p.c} p={p} progress={progress} />
          ))}
        </div>
        <motion.div style={{ opacity: textOpacity, y: textY }}>
          <h2 className="mt-12 text-4xl font-semibold leading-[1.05] tracking-tight text-white md:text-6xl">Every piece clicks into place. Now make something move.</h2>
          <Link href="/components" className="mt-10 inline-block rounded-full bg-white px-7 py-4 text-base font-semibold text-black transition-transform hover:scale-105">
            Start with a component
          </Link>
        </motion.div>
      </div>
    </section>
  );
}

/* ================================ PAGE ================================ */

export function HomePage() {
  return (
    <>
      <Hero />
      <KineticBand />
      <CanvasLibrary />
      <Posters />
      <LightPlayground />
      <TerminalSources />
      <CategoryIndex />
      <AssembleCta />
    </>
  );
}
