"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bookmark } from "lucide-react";
import { motion } from "motion/react";
import type { ComponentDefinition, PropValues } from "@/lib/schema";
import { SOURCE_LABELS, categoryLabel, getDefaults } from "@/lib/schema";
import { actions, toast, useStore } from "@/lib/store";
import { availableFormats, FORMAT_LABEL } from "@/lib/export";
import { HEAVY_COMPONENTS } from "@/lib/registry/implementations";
import { ComponentRenderer } from "./ComponentRenderer";
import { cn } from "../ui";

/**
 * Three-colour hierarchy taken from the Figma Assets logo:
 * purple marks components, blue marks selection and interaction,
 * green marks what you can export.
 */
export const HUE = { component: "#A259FF", select: "#1ABCFE", export: "#0ACF83" } as const;

/**
 * Live, scaled-down render of a component. It only mounts while visible.
 * While hovered (or when `active`), it accepts pointer input and replays
 * its entrance animation so every preset shows itself off on hover.
 */
export function LiveThumbnail({
  def,
  values,
  className,
  active,
}: {
  def: ComponentDefinition;
  values?: PropValues;
  className?: string;
  /** Controlled hover state; falls back to the thumbnail's own hover. */
  active?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [scale, setScale] = useState(0.5);
  const [ownHover, setOwnHover] = useState(false);
  const [replay, setReplay] = useState(0);
  const hovered = active ?? ownHover;
  const heavy = def.render.kind === "registered" && HEAVY_COMPONENTS.has(def.render.componentKey);

  // Replay entrance animations each time hover starts.
  const [wasHovered, setWasHovered] = useState(hovered);
  if (hovered !== wasHovered) {
    setWasHovered(hovered);
    if (hovered) setReplay((r) => r + 1);
  }

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "200px" });
    io.observe(el);
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setScale(Math.min(width / def.preview.width, height / def.preview.height));
    });
    ro.observe(el);
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, [def.preview.width, def.preview.height]);

  const live = visible && (!heavy || hovered);
  return (
    <div
      ref={ref}
      onMouseEnter={() => setOwnHover(true)}
      onMouseLeave={() => setOwnHover(false)}
      className={cn("relative overflow-hidden", className)}
      style={{ background: def.preview.background }}
    >
      {live ? (
        <div
          className={cn("absolute left-1/2 top-1/2", !hovered && "pointer-events-none")}
          style={{ width: def.preview.width, height: def.preview.height, transform: `translate(-50%,-50%) scale(${scale})` }}
          aria-hidden
          inert={!hovered}
        >
          <ComponentRenderer key={replay} def={def} values={values ?? getDefaults(def)} />
        </div>
      ) : (
        <div className="absolute inset-0 grid place-items-center">
          {heavy ? (
            <div className="flex flex-col items-center gap-2 text-muted">
              <div className="h-16 w-16 rounded-full bg-[radial-gradient(circle_at_35%_30%,#c7a0ff,#a259ff_45%,#1abcfe_90%)] opacity-90" />
              <span className="text-[11px]">Hover to load WebGL</span>
            </div>
          ) : (
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/10 border-t-white/50" />
          )}
        </div>
      )}
    </div>
  );
}

export function SourceBadge({ platform }: { platform: ComponentDefinition["source"]["platform"] }) {
  return <span className="text-[11px] text-subtle">{SOURCE_LABELS[platform]}</span>;
}

export function SaveButton({ id, className }: { id: string; className?: string }) {
  const saved = useStore((s) => s.saved.includes(id));
  return (
    <button
      aria-label={saved ? "Remove from saved" : "Save component"}
      aria-pressed={saved}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const now = actions.toggleSaved(id);
        toast(now ? "Saved to your library" : "Removed from saved", { tone: now ? "success" : "default" });
      }}
      className={cn(
        "grid h-8 w-8 place-items-center rounded-md border transition",
        saved ? "border-[#A259FF]/60 bg-[#A259FF]/20 text-[#c79bff]" : "border-white/15 bg-black/55 text-white/80 hover:text-white",
        className,
      )}
    >
      <Bookmark size={14} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}

/** Figma-style selection: outline, corner handles and a size label. */
function Selection({ show, w, h }: { show: boolean; w: number; h: number }) {
  return (
    <div className={cn("pointer-events-none absolute -inset-[3px] z-20 transition-opacity duration-150", show ? "opacity-100" : "opacity-0")} aria-hidden>
      <div className="absolute inset-0 rounded-[3px] border-[1.5px]" style={{ borderColor: HUE.select }} />
      {["-left-[4px] -top-[4px]", "-right-[4px] -top-[4px]", "-left-[4px] -bottom-[4px]", "-right-[4px] -bottom-[4px]"].map((p) => (
        <span key={p} className={cn("absolute h-[8px] w-[8px] border-[1.5px] bg-white", p)} style={{ borderColor: HUE.select }} />
      ))}
      <span className="absolute -bottom-[26px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-1.5 py-[3px] font-mono text-[10.5px] font-medium leading-none text-white" style={{ background: HUE.select }}>
        {w} × {h}
      </span>
    </div>
  );
}

export function ComponentCard({ def, index = 0 }: { def: ComponentDefinition; index?: number }) {
  const router = useRouter();
  const [hover, setHover] = useState(false);
  const formats = availableFormats(def).filter((f) => f !== "zip");
  const href = `/components/${def.id}`;
  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 12) * 0.03, duration: 0.35 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => router.push(href)}
      className="group cursor-pointer"
    >
      {/* Frame label, like a component name on the Figma canvas */}
      <div className="mb-2 flex items-center gap-1.5 px-0.5 text-[12px]">
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="shrink-0">
          <path d="M5 0 10 5 5 10 0 5Z" fill={HUE.component} />
        </svg>
        <Link href={href} onClick={(e) => e.stopPropagation()} className="truncate font-medium transition-colors" style={{ color: hover ? "#d9bfff" : "#c79bff" }}>
          {def.name}
        </Link>
        <span className="ml-auto shrink-0 text-subtle">{categoryLabel(def.category)}</span>
      </div>

      <div
        className={cn(
          "relative rounded-[6px] transition-[transform,box-shadow] duration-300",
          hover ? "-translate-y-1 shadow-[0_24px_60px_-18px_rgba(26,188,254,.45)]" : "shadow-[0_10px_30px_-18px_rgba(0,0,0,.9)]",
        )}
      >
        <Selection show={hover} w={def.preview.width} h={def.preview.height} />
        <LiveThumbnail def={def} active={hover} className="aspect-[16/10] w-full rounded-[6px] border border-fig-border" />
        <div className={cn("absolute right-2.5 top-2.5 z-30 transition-opacity", hover ? "opacity-100" : "opacity-100 md:opacity-0")}>
          <SaveButton id={def.id} />
        </div>
      </div>

      <div className="mt-8 px-0.5">
        <p className="line-clamp-2 min-h-[2.75rem] text-[13.5px] leading-[1.375rem] text-muted">{def.description}</p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {formats.map((f) => (
            <span key={f} className="rounded-[4px] px-1.5 py-[3px] font-mono text-[10.5px] font-medium leading-none" style={{ color: HUE.export, background: `${HUE.export}1a`, boxShadow: `inset 0 0 0 1px ${HUE.export}40` }}>
              {FORMAT_LABEL[f]}
            </span>
          ))}
          <span className="ml-auto">
            <SourceBadge platform={def.source.platform} />
          </span>
        </div>
      </div>
    </motion.article>
  );
}
