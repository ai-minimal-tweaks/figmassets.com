"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowRight, Braces, Code2, FileArchive, Hand, MousePointer2, Shuffle, SlidersHorizontal, Sparkles, Terminal, Upload, Wand2 } from "lucide-react";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";
import { CATEGORIES, getDefaults, type PropValue, type PropValues } from "@/lib/schema";
import { ComponentRenderer } from "../library/ComponentRenderer";
import { ControlsPanel } from "../playground/ControlsPanel";
import { LogoMark } from "../shell/Logo";
import { Button } from "../ui";
import type { CrewHandle } from "./Hero3D";

const Hero3D = dynamic(() => import("./Hero3D"), {
  ssr: false,
  loading: () => <HeroFallback />,
});

function HeroFallback() {
  return (
    <div className="grid h-full w-full place-items-center">
      <div className="animate-pulse">
        <LogoMark size={180} animated={false} />
      </div>
    </div>
  );
}

const byId = (id: string) => BUILTIN_COMPONENTS.find((c) => c.id === id)!;

/* --------------------------------- Cursors -------------------------------- */

const CURSORS = [
  { name: "Ava", color: "#F24E1E", path: { x: ["8%", "34%", "22%", "8%"], y: ["70%", "52%", "18%", "70%"] }, dur: 14 },
  { name: "Claude", color: "#FF7262", path: { x: ["78%", "58%", "84%", "78%"], y: ["14%", "40%", "64%", "14%"] }, dur: 17 },
  { name: "Leo", color: "#0ACF83", path: { x: ["60%", "86%", "46%", "60%"], y: ["86%", "76%", "60%", "86%"] }, dur: 12 },
];

function MultiplayerCursors() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 hidden md:block" aria-hidden>
      {CURSORS.map((c, i) => (
        <motion.div
          key={c.name}
          className="absolute"
          initial={{ left: c.path.x[0], top: c.path.y[0], opacity: 0 }}
          animate={{ left: c.path.x, top: c.path.y, opacity: 1 }}
          transition={{ duration: c.dur, repeat: Infinity, ease: "easeInOut", delay: 1.5 + i * 0.6, opacity: { duration: 0.6, delay: 1.5 + i * 0.6 } }}
        >
          <MousePointer2 size={20} fill={c.color} color={c.color} className="drop-shadow" />
          <span className="ml-4 mt-0.5 inline-block rounded-md rounded-tl-none px-2 py-0.5 text-[11px] font-medium text-white shadow-lg" style={{ background: c.color }}>
            {c.name}
          </span>
        </motion.div>
      ))}
    </div>
  );
}

/* ---------------------------------- Hero ---------------------------------- */

function Hero() {
  const crew = useRef<CrewHandle>(null);
  const [assembled, setAssembled] = useState(true);
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const total = BUILTIN_COMPONENTS.length;

  return (
    <section ref={ref} className="relative -mt-14 overflow-hidden pt-14">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
        <div className="absolute left-[8%] top-[10%] h-[420px] w-[420px] rounded-full bg-brand-purple/25 blur-[120px]" />
        <div className="absolute right-[6%] top-[30%] h-[380px] w-[380px] rounded-full bg-brand-blue/20 blur-[120px]" />
        <div className="absolute bottom-0 left-1/2 h-[300px] w-[600px] -translate-x-1/2 rounded-full bg-brand-orange/10 blur-[120px]" />
      </div>
      <motion.div style={{ y, opacity }} className="relative mx-auto grid max-w-[1440px] items-center gap-6 px-4 pb-10 pt-10 md:px-6 lg:min-h-[calc(100dvh-56px)] lg:grid-cols-[1.05fr_1fr] lg:pb-16 lg:pt-6">
        <div className="relative z-20 order-2 lg:order-1">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Link href="/import" className="group inline-flex items-center gap-2 rounded-full border border-line bg-white/[.03] py-1 pl-1 pr-3 text-xs text-muted backdrop-blur transition hover:border-line-strong hover:text-fg">
              <span className="rounded-full bg-gradient-to-r from-brand-orange to-brand-purple px-2 py-0.5 text-[10px] font-semibold text-white">NEW</span>
              Import from Claude Code &amp; Figma Make
              <ArrowRight size={12} className="transition group-hover:translate-x-0.5" />
            </Link>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-6xl xl:text-[84px]"
          >
            Components
            <br />
            that come <span className="text-gradient-brand">alive.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.25 }} className="mt-6 max-w-xl text-base leading-7 text-muted md:text-lg">
            Figma Assets is a playground of world-class animated components for your websites, videos and decks. Preview them live, tweak every property visually, then export React,
            HTML, Tailwind or JSON in one click.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.35 }} className="mt-8 flex flex-wrap gap-3">
            <Link href="/components">
              <Button variant="primary" size="lg">
                Browse components <ArrowRight size={16} />
              </Button>
            </Link>
            <Link href="/import">
              <Button variant="outline" size="lg">
                <Upload size={16} /> Import yours
              </Button>
            </Link>
          </motion.div>
          <motion.dl initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-line pt-6">
            {[
              [String(total), "live components"],
              ["5", "export formats"],
              ["6", "import sources"],
            ].map(([n, l]) => (
              <div key={l}>
                <dt className="sr-only">{l}</dt>
                <dd className="text-2xl font-semibold tracking-tight">{n}</dd>
                <dd className="text-xs text-subtle">{l}</dd>
              </div>
            ))}
          </motion.dl>
        </div>

        <div className="relative order-1 h-[380px] sm:h-[460px] lg:order-2 lg:h-[640px]">
          <Hero3D ref={crew} className="absolute inset-0" onAssembledChange={setAssembled} />
          <MultiplayerCursors />
          <div className="absolute bottom-2 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-bg/70 p-1 backdrop-blur">
            <button onClick={() => crew.current?.wave()} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted transition hover:bg-white/5 hover:text-fg">
              <Hand size={13} /> Wave
            </button>
            <button onClick={() => crew.current?.toggle()} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted transition hover:bg-white/5 hover:text-fg">
              <Shuffle size={13} /> {assembled ? "Scatter" : "Assemble"}
            </button>
            <span className="hidden whitespace-nowrap px-2 text-[11px] text-subtle sm:inline">Click a character to make it jump</span>
          </div>
        </div>
      </motion.div>
    </section>
  );
}

/* --------------------------------- Marquee -------------------------------- */

function Marquee() {
  const items = ["React", "Next.js", "Claude Code", "Figma Make", "HTML / CSS", "Tailwind", "JSON Schema", "Motion", "Three.js", "TypeScript"];
  return (
    <div className="relative overflow-hidden border-y border-line py-5 [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
      <style>{`@keyframes fa-marquee{to{transform:translateX(-50%)}}`}</style>
      <div className="flex w-max gap-12 pr-12" style={{ animation: "fa-marquee 32s linear infinite" }}>
        {[...items, ...items].map((t, i) => (
          <span key={i} className="flex items-center gap-3 whitespace-nowrap text-sm text-subtle">
            <span className="h-1.5 w-1.5 rotate-45 rounded-[2px]" style={{ background: ["#F24E1E", "#FF7262", "#A259FF", "#1ABCFE", "#0ACF83", "#FFC83D"][i % 6] }} />
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------- Bento --------------------------------- */

function LiveTile({ id, className, values, label }: { id: string; className?: string; values?: Partial<PropValues>; label?: string }) {
  const def = byId(id);
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "100px" });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const v = useMemo(() => ({ ...getDefaults(def), ...values }) as PropValues, [def, values]);
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5 }}
      className={`group relative overflow-hidden rounded-3xl border border-line ${className ?? ""}`}
      style={{ background: def.preview.background }}
    >
      {inView && <ComponentRenderer def={{ ...def, preview: { ...def.preview, padding: 16 } }} values={v} />}
      <Link
        href={`/components/${id}`}
        className="absolute bottom-3 left-3 z-10 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs text-white/80 backdrop-blur transition hover:text-white"
      >
        {label ?? def.name} <ArrowRight size={12} className="transition group-hover:translate-x-0.5" />
      </Link>
    </motion.div>
  );
}

function Bento() {
  return (
    <section className="mx-auto w-full max-w-[1440px] px-4 py-24 md:px-6">
      <Heading eyebrow="The library" title="Not screenshots. The real thing." description="Every tile below is a live component — hover, drag and click them. Open any one to tune it in the playground." />
      <div className="grid auto-rows-[220px] gap-4 md:grid-cols-6">
        <LiveTile id="aurora" className="md:col-span-4 md:row-span-2" values={{ title: "Figma Assets" }} />
        <LiveTile id="magnetic-button" className="md:col-span-2" values={{ label: "I'm magnetic" }} />
        <LiveTile id="orbit-loader" className="md:col-span-2" />
        <LiveTile id="blur-text" className="md:col-span-3" values={{ fontSize: 40, text: "Make every pixel move" }} />
        <LiveTile id="dock" className="md:col-span-3" values={{ baseSize: 40, magnification: 66 }} />
        <LiveTile id="carousel-3d" className="md:col-span-2 md:row-span-2" values={{ radius: 170, cardWidth: 90, cardHeight: 130, items: 7 }} />
        <LiveTile id="glass-card" className="md:col-span-2 md:row-span-2" values={{ width: 300 }} />
        <LiveTile id="particles" className="md:col-span-2 md:row-span-2" />
        <LiveTile id="gradient-text" className="md:col-span-3" values={{ fontSize: 48 }} />
        <LiveTile id="shimmer-button" className="md:col-span-3" />
      </div>
      <div className="mt-8 text-center">
        <Link href="/components">
          <Button size="lg">
            See all {BUILTIN_COMPONENTS.length} components <ArrowRight size={16} />
          </Button>
        </Link>
      </div>
    </section>
  );
}

/* ------------------------------ Mini playground ----------------------------- */

function MiniPlayground() {
  const def = byId("glass-card");
  const [values, setValues] = useState<PropValues>(() => getDefaults(def));
  return (
    <section className="mx-auto w-full max-w-[1440px] px-4 py-24 md:px-6">
      <Heading eyebrow="The playground" title="Drag a slider. Watch it change." description="Controls are generated from each component’s schema — no code needed. When it looks right, export it." />
      <div className="grid overflow-hidden rounded-3xl border border-line bg-panel lg:grid-cols-[320px_1fr]">
        <div className="max-h-[520px] overflow-y-auto border-b border-line lg:border-b-0 lg:border-r">
          <ControlsPanel def={def} values={values} onChange={(k: string, v: PropValue) => setValues((p) => ({ ...p, [k]: v }))} onReset={() => setValues(getDefaults(def))} />
        </div>
        <div className="relative min-h-[420px]" style={{ background: def.preview.background }}>
          <ComponentRenderer def={def} values={values} />
          <div className="absolute right-3 top-3 flex gap-2">
            <Link href="/components/glass-card">
              <Button size="sm" variant="primary">
                Open in playground <ArrowRight size={13} />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------- How it works ------------------------------- */

function HowItWorks() {
  const steps = [
    { icon: Sparkles, title: "Discover", text: "Search a growing library of text effects, backgrounds, cards, navigation, buttons and 3D.", color: "#A259FF" },
    { icon: SlidersHorizontal, title: "Customise", text: "Sliders, colour pickers, typography and spacing controls update the live preview instantly.", color: "#1ABCFE" },
    { icon: Code2, title: "Export", text: "Copy JSON, React, HTML/CSS or Tailwind — or grab a ZIP with everything and a README.", color: "#0ACF83" },
  ];
  return (
    <section className="mx-auto w-full max-w-[1440px] px-4 py-24 md:px-6">
      <Heading eyebrow="How it works" title="Visual first. Code second." />
      <div className="grid gap-4 md:grid-cols-3">
        {steps.map((s, i) => (
          <motion.div
            key={s.title}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1, duration: 0.5 }}
            className="relative overflow-hidden rounded-3xl border border-line bg-panel p-7"
          >
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full blur-3xl" style={{ background: `${s.color}22` }} />
            <span className="font-mono text-xs text-subtle">0{i + 1}</span>
            <div className="mt-6 grid h-11 w-11 place-items-center rounded-xl" style={{ background: `${s.color}1f`, color: s.color }}>
              <s.icon size={20} />
            </div>
            <h3 className="mt-5 text-xl font-semibold tracking-tight">{s.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted">{s.text}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------- Sources --------------------------------- */

function Sources() {
  const sources = [
    { icon: Terminal, name: "Claude Code", text: "Paste a component Claude wrote — props become controls automatically.", color: "#FF7262" },
    { icon: Wand2, name: "Figma Make", text: "Bring React + Tailwind from Make. Assets are detected and mapped.", color: "#0ACF83" },
    { icon: Code2, name: "React & HTML", text: "Any component or HTML/CSS bundle, safely sandboxed.", color: "#1ABCFE" },
    { icon: Braces, name: "JSON schema", text: "Declarative definitions rendered from trusted primitives.", color: "#A259FF" },
  ];
  return (
    <section className="mx-auto w-full max-w-[1440px] px-4 py-24 md:px-6">
      <div className="relative overflow-hidden rounded-[32px] border border-line bg-panel p-8 md:p-14">
        <div className="pointer-events-none absolute -left-20 top-0 h-80 w-80 rounded-full bg-brand-orange/15 blur-[100px]" />
        <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-brand-green/15 blur-[100px]" />
        <div className="relative grid gap-12 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="text-xs font-medium uppercase tracking-[.16em] text-accent">Bring your own</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">Made anywhere. Tuned here.</h2>
            <p className="mt-4 max-w-md text-muted">
              Import components from the tools you already use. We convert them to one Universal Component Schema, keep the original source, and run any code in an isolated sandbox.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/import">
                <Button variant="primary">
                  <Upload size={15} /> Start an import
                </Button>
              </Link>
              <Link href="/create">
                <Button variant="outline">
                  <Wand2 size={15} /> Create from scratch
                </Button>
              </Link>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {sources.map((s, i) => (
              <motion.div
                key={s.name}
                initial={{ opacity: 0, scale: 0.96 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="rounded-2xl border border-line bg-bg-elev/80 p-5 backdrop-blur"
              >
                <s.icon size={18} style={{ color: s.color }} />
                <h3 className="mt-3 font-semibold">{s.name}</h3>
                <p className="mt-1 text-[13px] leading-5 text-muted">{s.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------- Categories -------------------------------- */

function Categories() {
  return (
    <section className="mx-auto w-full max-w-[1440px] px-4 py-12 md:px-6">
      <div className="flex flex-wrap justify-center gap-2">
        {CATEGORIES.map((c) => (
          <Link key={c.id} href={`/components?category=${c.id}`} className="rounded-full border border-line px-4 py-2 text-sm text-muted transition hover:border-line-strong hover:bg-white/[.03] hover:text-fg">
            {c.label} <span className="ml-1 font-mono text-xs text-subtle">{BUILTIN_COMPONENTS.filter((d) => d.category === c.id).length}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------ CTA ----------------------------------- */

function FinalCta() {
  return (
    <section className="mx-auto w-full max-w-[1440px] px-4 py-24 md:px-6">
      <div className="relative flex flex-col items-center overflow-hidden rounded-[32px] border border-line px-6 py-20 text-center">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(162,89,255,.18),transparent_60%)]" />
        <motion.div initial={{ rotate: -8, scale: 0.8, opacity: 0 }} whileInView={{ rotate: 0, scale: 1, opacity: 1 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 120, damping: 12 }}>
          <LogoMark size={88} />
        </motion.div>
        <h2 className="relative mt-8 max-w-2xl text-4xl font-semibold tracking-tight md:text-6xl">The missing piece of your design system.</h2>
        <p className="relative mt-4 max-w-lg text-muted">Start with a component, make it yours, ship it today. Free, local-first and export-ready.</p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/components">
            <Button variant="primary" size="lg">
              Explore the library <ArrowRight size={16} />
            </Button>
          </Link>
          <Link href="/docs">
            <Button variant="outline" size="lg">
              <FileArchive size={16} /> Read the docs
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}

function Heading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <div className="mb-10 max-w-2xl">
      <p className="text-xs font-medium uppercase tracking-[.16em] text-accent">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">{title}</h2>
      {description && <p className="mt-4 text-muted">{description}</p>}
    </div>
  );
}

export function HomePage() {
  return (
    <>
      <Hero />
      <Marquee />
      <Bento />
      <HowItWorks />
      <MiniPlayground />
      <Sources />
      <Categories />
      <FinalCta />
    </>
  );
}
