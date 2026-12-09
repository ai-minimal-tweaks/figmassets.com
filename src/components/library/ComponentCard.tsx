"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bookmark, Box, Code2, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import type { ComponentDefinition, PropValues } from "@/lib/schema";
import { SOURCE_LABELS, categoryLabel, getDefaults } from "@/lib/schema";
import { actions, toast, useStore } from "@/lib/store";
import { availableFormats, FORMAT_LABEL } from "@/lib/export";
import { HEAVY_COMPONENTS } from "@/lib/registry/implementations";
import { ComponentRenderer } from "./ComponentRenderer";
import { cn } from "../ui";

/** Live, scaled-down render of a component that only mounts while visible. */
export function LiveThumbnail({ def, values, className, forceLive = false }: { def: ComponentDefinition; values?: PropValues; className?: string; forceLive?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [scale, setScale] = useState(0.5);
  const [hovered, setHovered] = useState(false);
  const heavy = def.render.kind === "registered" && HEAVY_COMPONENTS.has(def.render.componentKey);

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

  const live = visible && (!heavy || hovered || forceLive);
  return (
    <div
      ref={ref}
      onMouseEnter={() => setHovered(true)}
      className={cn("relative overflow-hidden", className)}
      style={{ background: def.preview.background }}
    >
      {live ? (
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 [&_*]:!pointer-events-none"
          style={{ width: def.preview.width, height: def.preview.height, transform: `translate(-50%,-50%) scale(${scale})` }}
          aria-hidden
          inert
        >
          <ComponentRenderer def={def} values={values ?? getDefaults(def)} />
        </div>
      ) : (
        <div className="absolute inset-0 grid place-items-center">
          {heavy ? (
            <div className="flex flex-col items-center gap-2 text-subtle">
              <div className="h-16 w-16 rounded-full bg-[radial-gradient(circle_at_35%_30%,#c7a0ff,#a259ff_45%,#1abcfe_90%)] opacity-80 blur-[1px]" />
              <span className="text-[11px]">Hover to load WebGL</span>
            </div>
          ) : (
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/10 border-t-white/40" />
          )}
        </div>
      )}
    </div>
  );
}

export function SourceBadge({ platform }: { platform: ComponentDefinition["source"]["platform"] }) {
  const colors: Record<string, string> = {
    figmassets: "#a259ff",
    "claude-code": "#ff7262",
    "figma-make": "#0acf83",
    react: "#1abcfe",
    html: "#ffc83d",
    json: "#9a9aa6",
    custom: "#f24e1e",
  };
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: colors[platform] }} />
      {SOURCE_LABELS[platform]}
    </span>
  );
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
        "grid h-8 w-8 place-items-center rounded-lg border backdrop-blur transition",
        saved ? "border-accent/40 bg-accent/20 text-accent" : "border-white/10 bg-black/40 text-white/70 hover:text-white",
        className,
      )}
    >
      <Bookmark size={14} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}

export function ComponentCard({ def, index = 0 }: { def: ComponentDefinition; index?: number }) {
  const formats = availableFormats(def).filter((f) => f !== "zip");
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 12) * 0.03, duration: 0.35 }}>
      <Link
        href={`/components/${def.id}`}
        className="group block overflow-hidden rounded-2xl border border-line bg-panel transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_20px_50px_-20px_rgba(162,89,255,.35)]"
      >
        <div className="relative">
          <LiveThumbnail def={def} className="aspect-[16/10] w-full" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
          <div className="absolute right-2.5 top-2.5 opacity-100 md:opacity-0 md:transition-opacity md:group-hover:opacity-100">
            <SaveButton id={def.id} />
          </div>
          <div className="absolute left-2.5 top-2.5 flex gap-1">
            {def.render.kind === "declarative" && (
              <span className="inline-flex items-center gap-1 rounded-md bg-black/50 px-1.5 py-0.5 text-[10px] font-medium text-white/80 backdrop-blur">
                <Box size={10} /> Declarative
              </span>
            )}
            {def.render.kind === "sandbox" && (
              <span className="inline-flex items-center gap-1 rounded-md bg-black/50 px-1.5 py-0.5 text-[10px] font-medium text-brand-yellow backdrop-blur">
                <Code2 size={10} /> Sandboxed
              </span>
            )}
            {def.featured && (
              <span className="inline-flex items-center gap-1 rounded-md bg-black/50 px-1.5 py-0.5 text-[10px] font-medium text-brand-green backdrop-blur">
                <Sparkles size={10} /> Featured
              </span>
            )}
          </div>
        </div>
        <div className="border-t border-line p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold tracking-tight">{def.name}</h3>
              <p className="mt-0.5 text-xs text-subtle">{categoryLabel(def.category)}</p>
            </div>
            <SourceBadge platform={def.source.platform} />
          </div>
          <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-[13px] leading-5 text-muted">{def.description}</p>
          <div className="mt-3 flex flex-wrap items-center gap-1">
            {formats.map((f) => (
              <span key={f} className="rounded border border-line px-1.5 py-px font-mono text-[10px] text-muted">
                {FORMAT_LABEL[f]}
              </span>
            ))}
            <span className="mx-1 h-3 w-px bg-line" />
            {def.tags.slice(0, 2).map((t) => (
              <span key={t} className="text-[11px] text-subtle">
                #{t}
              </span>
            ))}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
