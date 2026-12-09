"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Monitor, RefreshCw, Smartphone, Tablet, Scan } from "lucide-react";
import type { ComponentDefinition, PropValues } from "@/lib/schema";
import { ComponentRenderer } from "../library/ComponentRenderer";
import { cn } from "../ui";

const VIEWPORTS = [
  { id: "fit", label: "Fit", icon: Scan, w: 0 },
  { id: "desktop", label: "Desktop", icon: Monitor, w: 1280 },
  { id: "tablet", label: "Tablet", icon: Tablet, w: 768 },
  { id: "mobile", label: "Mobile", icon: Smartphone, w: 375 },
] as const;

const BACKGROUNDS = [
  { id: "default", label: "Component default", css: "" },
  { id: "black", label: "Black", css: "#000000" },
  { id: "dark", label: "Dark", css: "#111116" },
  { id: "light", label: "Light", css: "#f4f4f5" },
  { id: "checker", label: "Transparent", css: "checker" },
  { id: "grid", label: "Grid", css: "grid" },
];

export function PreviewStage({ def, values, onSandboxError }: { def: ComponentDefinition; values: PropValues; onSandboxError?: (m: string) => void }) {
  const [vp, setVp] = useState<(typeof VIEWPORTS)[number]["id"]>("fit");
  const [bg, setBg] = useState("default");
  const [custom, setCustom] = useState("#1a1a22");
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [replay, setReplay] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  const viewport = VIEWPORTS.find((v) => v.id === vp)!;
  const bgDef = BACKGROUNDS.find((b) => b.id === bg);
  const bgCss = bg === "custom" ? custom : bgDef?.css || def.preview.background;

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === wrapRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await wrapRef.current?.requestFullscreen();
    } catch {
      setFullscreen((f) => !f);
    }
  }, []);

  // Drag-to-resize from the bottom-right handle.
  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    const onMove = (ev: PointerEvent) => {
      setSize({ w: Math.max(240, Math.round(rect.width + (ev.clientX - sx) * 2)), h: Math.max(160, Math.round(rect.height + (ev.clientY - sy))) });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const frameStyle: React.CSSProperties = size
    ? { width: size.w, height: size.h }
    : vp === "fit"
      ? { width: "100%", height: "100%" }
      : { width: viewport.w, height: "100%" };

  const background =
    bgCss === "checker" ? undefined : bgCss === "grid" ? "#0b0b0f" : bgCss;

  return (
    <div ref={wrapRef} className={cn("flex h-full min-h-0 flex-col bg-bg", fullscreen && "fixed inset-0 z-[70]")}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <div className="flex rounded-lg border border-line bg-bg-elev p-0.5" role="radiogroup" aria-label="Viewport">
          {VIEWPORTS.map((v) => (
            <button
              key={v.id}
              role="radio"
              aria-checked={vp === v.id}
              title={v.w ? `${v.label} · ${v.w}px` : "Fit to panel"}
              onClick={() => {
                setVp(v.id);
                setSize(null);
              }}
              className={cn("flex h-7 items-center gap-1.5 rounded-md px-2 text-xs transition", vp === v.id ? "bg-white/[.09] text-fg" : "text-muted hover:text-fg")}
            >
              <v.icon size={13} />
              <span className="hidden xl:inline">{v.label}</span>
            </button>
          ))}
        </div>
        <span className="font-mono text-[11px] text-subtle">{size ? `${size.w}×${size.h}` : viewport.w ? `${viewport.w}px` : "auto"}</span>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Preview background">
            {BACKGROUNDS.map((b) => (
              <button
                key={b.id}
                role="radio"
                aria-checked={bg === b.id}
                title={b.label}
                aria-label={`Background: ${b.label}`}
                onClick={() => setBg(b.id)}
                className={cn("h-5 w-5 rounded-full border transition", bg === b.id ? "border-white ring-2 ring-accent/40" : "border-white/20 hover:border-white/50", b.id === "checker" && "bg-checker", b.id === "grid" && "bg-grid")}
                style={b.id === "default" ? { background: def.preview.background } : b.css && !["checker", "grid"].includes(b.css) ? { background: b.css } : undefined}
              />
            ))}
            <label title="Custom colour" className={cn("relative h-5 w-5 cursor-pointer overflow-hidden rounded-full border", bg === "custom" ? "border-white ring-2 ring-accent/40" : "border-white/20")} style={{ background: "conic-gradient(#f24e1e,#ffc83d,#0acf83,#1abcfe,#a259ff,#f24e1e)" }}>
              <input
                type="color"
                aria-label="Custom background colour"
                value={custom}
                onChange={(e) => {
                  setCustom(e.target.value);
                  setBg("custom");
                }}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          </div>
          <span className="mx-1 h-4 w-px bg-line" />
          <button title="Replay animation" aria-label="Replay animation" onClick={() => setReplay((r) => r + 1)} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-white/5 hover:text-fg">
            <RefreshCw size={14} />
          </button>
          <button title={fullscreen ? "Exit fullscreen" : "Fullscreen"} aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen preview"} onClick={toggleFullscreen} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-white/5 hover:text-fg">
            {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>
      <div className="relative min-h-0 flex-1 overflow-auto bg-dots p-3 md:p-5">
        <div className="flex h-full min-h-[360px] items-start justify-center">
          <div
            ref={frameRef}
            className={cn("relative max-w-full overflow-hidden rounded-xl border border-line shadow-[0_30px_80px_-30px_rgba(0,0,0,.8)]", bgCss === "checker" && "bg-checker", bgCss === "grid" && "bg-grid")}
            style={{ ...frameStyle, background, minHeight: 280 }}
          >
            <ComponentRenderer key={replay} def={def} values={values} onSandboxError={onSandboxError} />
            <div
              role="separator"
              aria-label="Resize preview"
              title="Drag to resize"
              onPointerDown={startResize}
              onDoubleClick={() => setSize(null)}
              className="absolute bottom-0 right-0 z-10 h-5 w-5 cursor-nwse-resize"
              style={{ background: "linear-gradient(135deg, transparent 50%, rgba(255,255,255,.25) 50%, rgba(255,255,255,.25) 60%, transparent 60%, transparent 70%, rgba(255,255,255,.25) 70%, rgba(255,255,255,.25) 80%, transparent 80%)" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
