"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { useComponents } from "@/lib/registry";
import { useStore } from "@/lib/store";
import { CATEGORIES, categoryLabel, type ComponentDefinition } from "@/lib/schema";
import { LiveThumbnail } from "./ComponentCard";
import { cn } from "../ui";

const WALL = "#15130f";
const WOOD = "#3b3128";
const BRASS = "#b8945a";
const MAT = "#ebe6dc";

/* --------------------------------- Frames --------------------------------- */

/** A picture frame with a mat and a museum placard. The piece plays when hovered. */
function GalleryFrame({ def, size = "md", index = 0, compact = false }: { def: ComponentDefinition; size?: "md" | "lg"; index?: number; compact?: boolean }) {
  const [hover, setHover] = useState(false);
  const year = (def.createdAt ?? "2026").slice(0, 4);
  return (
    <motion.figure
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7, delay: (index % 3) * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className="group"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <Link href={`/components/${def.id}`} className="block" aria-label={`Open ${def.name}`}>
        <div
          className={cn("relative transition-transform duration-500", hover && "-translate-y-1.5")}
          style={{
            border: `${size === "lg" ? 12 : 9}px solid ${WOOD}`,
            boxShadow: hover ? "0 40px 70px -30px rgba(0,0,0,.95), 0 0 0 1px rgba(184,148,90,.5)" : "0 26px 50px -30px rgba(0,0,0,.9), 0 0 0 1px rgba(184,148,90,.25)",
          }}
        >
          <div className="p-[6%]" style={{ background: MAT, boxShadow: `inset 0 0 0 1px ${BRASS}55` }}>
            <LiveThumbnail def={def} active={hover} className="aspect-[16/10] w-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.25)]" />
          </div>
        </div>
      </Link>
      <figcaption className={cn("mx-auto w-fit min-w-[60%] max-w-[90%] rounded-[2px] bg-[#f4f1ea] text-[#1b1915] shadow-[0_8px_20px_-12px_rgba(0,0,0,.8)]", compact ? "mt-3 hidden px-3 py-2 sm:block" : "mt-5 px-4 py-3")}>
        <p className="font-serif text-[15px] font-semibold leading-tight">{def.name}</p>
        <p className="mt-0.5 font-serif text-[12.5px] italic text-[#5b554b]">
          {categoryLabel(def.category)}, {year}
        </p>
        {!compact && <p className="mt-1.5 line-clamp-2 text-[12px] leading-snug text-[#3a362f]">{def.description}</p>}
      </figcaption>
    </motion.figure>
  );
}

/* ---------------------------------- Doors ---------------------------------- */

function Door({ side, progress }: { side: "left" | "right"; progress: MotionValue<number> }) {
  const rotate = useTransform(progress, [0, 0.62], [0, side === "left" ? -104 : 104]);
  const shade = useTransform(progress, [0, 0.62], [0, 0.55]);
  return (
    <motion.div
      className="absolute top-0 h-full w-1/2 [backface-visibility:hidden]"
      style={{
        left: side === "left" ? 0 : "50%",
        transformOrigin: side === "left" ? "left center" : "right center",
        rotateY: rotate,
        background: "#1d1a16",
      }}
    >
      {/* Raised panels */}
      <div className="absolute inset-[7%_10%_7%_10%] grid grid-rows-[1fr_1.6fr] gap-[5%]">
        {[0, 1].map((i) => (
          <div key={i} className="border-[3px]" style={{ borderColor: "#2b261f", boxShadow: "inset 0 0 0 10px #191612, inset 0 0 0 11px #332c24" }} />
        ))}
      </div>
      {/* Brass handle */}
      <div className="absolute top-1/2 h-24 w-2.5 -translate-y-1/2 rounded-full" style={{ background: BRASS, [side === "left" ? "right" : "left"]: "7%", boxShadow: "0 2px 6px rgba(0,0,0,.6)" }} />
      {/* Darkens as it swings away */}
      <motion.div className="absolute inset-0 bg-black" style={{ opacity: shade }} />
    </motion.div>
  );
}

function DoorHero({ pieces }: { pieces: ComponentDefinition[] }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });

  const titleOpacity = useTransform(progress, [0, 0.18], [1, 0]);
  const titleY = useTransform(progress, [0, 0.18], [0, -40]);
  const roomScale = useTransform(progress, [0, 0.75], [0.82, 1]);
  const roomBrightness = useTransform(progress, [0, 0.55], [0.35, 1]);
  const roomFilter = useTransform(roomBrightness, (b) => `brightness(${b})`);
  const lintel = useTransform(progress, [0.55, 0.85], [0, 1]);

  if (reduce)
    return (
      <section className="px-4 py-16 md:px-8" style={{ background: WALL }}>
        <h1 className="text-center text-5xl font-semibold tracking-tight text-white md:text-7xl">Explore</h1>
        <div className="mx-auto mt-12 grid max-w-6xl gap-10 md:grid-cols-3">
          {pieces.map((d, i) => (
            <GalleryFrame key={d.id} def={d} index={i} />
          ))}
        </div>
      </section>
    );

  return (
    <section ref={ref} className="relative h-[260vh]" aria-label="Explore">
      <div className="sticky top-14 h-[calc(100dvh-56px)] overflow-hidden [perspective:1600px]" style={{ background: "#0d0c0a" }}>
        {/* The gallery room behind the doors */}
        <motion.div className="absolute inset-0 flex flex-col items-center justify-center px-4 md:px-10" style={{ scale: roomScale, filter: roomFilter, background: WALL }}>
          <motion.p style={{ opacity: lintel }} className="mb-6 font-serif text-sm uppercase tracking-[.35em] text-[#cbb48a] md:mb-10">
            The Figma Assets collection
          </motion.p>
          <div className="grid w-full max-w-6xl grid-cols-3 items-end gap-3 sm:gap-6 md:gap-12">
            {pieces.map((d, i) => (
              <div key={d.id} className={cn(i === 1 ? "md:-mb-6" : "md:mb-6")}>
                <GalleryFrame def={d} size={i === 1 ? "lg" : "md"} index={i} compact />
              </div>
            ))}
          </div>
          {/* Floor line */}
          <div className="absolute inset-x-0 bottom-0 h-[14%] border-t border-[#2a251e]" style={{ background: "#100e0b" }} />
        </motion.div>

        {/* Door frame and doors */}
        <div className="pointer-events-none absolute inset-0 [transform-style:preserve-3d]">
          <Door side="left" progress={progress} />
          <Door side="right" progress={progress} />
        </div>

        {/* Title painted across both doors, split down the middle */}
        <motion.div style={{ opacity: titleOpacity, y: titleY }} className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <h1 className="text-[19vw] font-semibold leading-none tracking-[-0.05em] text-[#efe7d8] md:text-[13vw]">Explore</h1>
          <p className="mt-4 font-serif text-base italic text-[#cbb48a] md:text-lg">Scroll to step inside</p>
        </motion.div>
      </div>
    </section>
  );
}

/* --------------------------------- Rooms --------------------------------- */

function Room({ title, note, children, tone = WALL }: { title: string; note?: string; children: React.ReactNode; tone?: string }) {
  return (
    <section className="px-4 py-20 md:px-10 md:py-28" style={{ background: tone }}>
      <div className="mx-auto w-full max-w-[1280px]">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="mb-14 border-b border-[#2f2921] pb-6">
          <h2 className="font-serif text-3xl text-[#f2ead9] md:text-5xl">{title}</h2>
          {note && <p className="mt-3 max-w-xl text-[15px] leading-7 text-[#b9ad98]">{note}</p>}
        </motion.div>
        {children}
      </div>
    </section>
  );
}

export function ExplorePage() {
  const all = useComponents();
  const recent = useStore((s) => s.recent);
  const featured = useMemo(() => ["aurora", "holo-card", "blur-text"].map((id) => all.find((d) => d.id === id)).filter((d) => d !== undefined), [all]);
  const trending = useMemo(() => [...all].sort((a, b) => b.popularity - a.popularity).slice(0, 6), [all]);
  const newest = useMemo(() => [...all].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, 3), [all]);
  const recentDefs = useMemo(() => recent.slice(0, 3).map((r) => all.find((d) => d.id === r.id)).filter((d) => d !== undefined), [recent, all]);
  const byCategory = useMemo(
    () =>
      CATEGORIES.map((c) => {
        const items = all.filter((d) => d.category === c.id).sort((a, b) => b.popularity - a.popularity);
        return { ...c, items, hero: items[0] };
      }).filter((c) => c.hero),
    [all],
  );

  return (
    <div style={{ background: WALL }}>
      <DoorHero pieces={featured} />

      <Room title="Most loved" note="The pieces visitors return to most. Hover any frame to see it move.">
        <div className="grid gap-x-10 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
          {trending.map((d, i) => (
            <GalleryFrame key={d.id} def={d} index={i} />
          ))}
        </div>
      </Room>

      <Room title="New arrivals" note="Recently added to the collection." tone="#12100d">
        <div className="grid gap-x-10 gap-y-16 md:grid-cols-3">
          {newest.map((d, i) => (
            <GalleryFrame key={d.id} def={d} index={i} />
          ))}
        </div>
      </Room>

      {recentDefs.length > 0 && (
        <Room title="You looked at these" note="Pick up where you left off.">
          <div className="grid gap-x-10 gap-y-16 md:grid-cols-3">
            {recentDefs.map((d, i) => (
              <GalleryFrame key={d.id} def={d} index={i} />
            ))}
          </div>
        </Room>
      )}

      <Room title="Wings of the gallery" note="Each wing holds one kind of component." tone="#12100d">
        <div className="grid gap-x-10 gap-y-16 sm:grid-cols-2 lg:grid-cols-4">
          {byCategory.map((c, i) => (
            <div key={c.id}>
              <GalleryFrame def={c.hero!} index={i} />
              <Link href={`/components?category=${c.id}`} className="mt-4 block text-center font-serif text-[15px] text-[#e7dcc6] underline-offset-4 hover:underline">
                Enter {c.label} ({c.items.length})
              </Link>
            </div>
          ))}
        </div>
      </Room>
    </div>
  );
}
