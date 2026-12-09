"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, BookOpen, Code2, Info, SlidersHorizontal, Trash2 } from "lucide-react";
import type { ComponentDefinition, PropValue, PropValues } from "@/lib/schema";
import { categoryLabel, getDefaults, getStoredValues, sanitizeValues, SOURCE_LABELS } from "@/lib/schema";
import { actions, toast, useHydrated, useStore } from "@/lib/store";
import { availableFormats, FORMAT_LABEL } from "@/lib/export";
import { isBuiltin } from "@/lib/registry";
import { ControlsPanel } from "./ControlsPanel";
import { PreviewStage } from "./PreviewStage";
import { ExportPanel } from "./ExportPanel";
import { AddToCollectionButton } from "./AddToCollection";
import { SaveButton, SourceBadge } from "../library/ComponentCard";
import { Badge, Button, cn, Segmented } from "../ui";
import { useMediaQuery } from "@/hooks/useMediaQuery";

export function Playground({ def }: { def: ComponentDefinition }) {
  const hydrated = useHydrated();
  const stored = useStore((s) => s.configs[def.id]);
  const [values, setValues] = useState<PropValues>(() => getStoredValues(def));
  const [leftTab, setLeftTab] = useState<"controls" | "info">("controls");
  const [mobileTab, setMobileTab] = useState<"controls" | "export" | "info">("controls");
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const loadedFor = useRef<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const router = useRouter();
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  // Restore the last configuration for this component once local state is available.
  useEffect(() => {
    if (!hydrated || loadedFor.current === def.id) return;
    loadedFor.current = def.id;
    setValues(stored ? sanitizeValues(def, stored) : getStoredValues(def));
    actions.visit(def.id);
  }, [hydrated, def, stored]);

  const update = useCallback(
    (key: string, v: PropValue) => {
      setValues((prev) => {
        const next = { ...prev, [key]: v };
        clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => actions.saveConfig(def.id, next), 300);
        return next;
      });
    },
    [def.id],
  );

  const reset = useCallback(() => {
    setValues(getDefaults(def));
    actions.clearConfig(def.id);
    toast("Reset to defaults");
  }, [def]);

  const onSandboxError = useCallback((m: string) => setSandboxError(m), []);

  const info = <InfoPanel def={def} onDeleted={() => router.push("/components")} />;
  const controls = <ControlsPanel def={def} values={values} onChange={update} onReset={reset} />;

  return (
    <div className="flex min-h-[calc(100dvh-56px)] flex-col lg:h-[calc(100dvh-56px)] lg:min-h-0">
      <title>{`${def.name} playground · Figma Assets`}</title>
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5 md:px-5">
        <Link href="/components" aria-label="Back to components" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-fg">
          <ArrowLeft size={16} />
        </Link>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-[15px] font-semibold tracking-tight">{def.name}</h1>
            <Badge>v{def.version}</Badge>
            {def.render.kind === "sandbox" && <Badge color="#ffc83d">Sandboxed</Badge>}
            {def.render.kind === "declarative" && <Badge color="#1abcfe">Declarative</Badge>}
          </div>
          <p className="truncate text-xs text-subtle">
            {categoryLabel(def.category)} {def.subcategory ? `· ${def.subcategory}` : ""}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link href={`/components/${def.id}/docs`} className="hidden sm:block">
            <Button size="sm" variant="ghost">
              <BookOpen size={14} /> Docs
            </Button>
          </Link>
          <AddToCollectionButton componentId={def.id} values={values} />
          <SaveButton id={def.id} className="!h-8 !w-8 border-line bg-panel-2" />
        </div>
      </div>

      {sandboxError && (
        <div className="flex items-start gap-2 border-b border-brand-yellow/20 bg-brand-yellow/[.06] px-5 py-2 text-xs text-brand-yellow">
          <AlertTriangle size={14} className="mt-px shrink-0" />
          <span className="min-w-0 flex-1 font-mono">Sandbox: {sandboxError}</span>
          <button onClick={() => setSandboxError(null)} className="text-brand-yellow/70 hover:text-brand-yellow">
            Dismiss
          </button>
        </div>
      )}

      {/* Desktop: three panels */}
      {isDesktop ? (
      <div className="grid min-h-0 flex-1 lg:grid lg:grid-cols-[300px_minmax(0,1fr)_380px] 2xl:grid-cols-[320px_minmax(0,1fr)_420px]">
        <aside className="flex min-h-0 flex-col border-r border-line bg-panel">
          <div className="border-b border-line p-2">
            <Segmented
              className="flex w-full"
              size="sm"
              value={leftTab}
              onChange={setLeftTab}
              options={[
                { value: "controls", label: <><SlidersHorizontal size={12} /> Controls</> },
                { value: "info", label: <><Info size={12} /> Info</> },
              ]}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{leftTab === "controls" ? controls : info}</div>
        </aside>
        <main className="min-h-0 min-w-0">
          <PreviewStage def={def} values={values} onSandboxError={onSandboxError} />
        </main>
        <aside className="flex min-h-0 flex-col border-l border-line bg-panel">
          <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
            <Code2 size={14} className="text-muted" />
            <span className="text-sm font-medium">Export</span>
          </div>
          <div className="min-h-0 flex-1">
            <ExportPanel def={def} values={values} />
          </div>
        </aside>
      </div>

      ) : (
      /* Mobile / tablet: stacked */
      <div className="flex flex-1 flex-col">
        <div className="h-[56vh] min-h-[380px] border-b border-line">
          <PreviewStage def={def} values={values} onSandboxError={onSandboxError} />
        </div>
        <div className="sticky top-14 z-10 border-b border-line bg-bg/90 p-2 backdrop-blur">
          <Segmented
            className="flex w-full"
            value={mobileTab}
            onChange={setMobileTab}
            options={[
              { value: "controls", label: "Controls" },
              { value: "export", label: "Export" },
              { value: "info", label: "Info" },
            ]}
          />
        </div>
        <div className={cn("bg-panel", mobileTab === "export" && "h-[80vh]")}>{mobileTab === "controls" ? controls : mobileTab === "export" ? <ExportPanel def={def} values={values} /> : info}</div>
      </div>
      )}
    </div>
  );
}

function InfoPanel({ def, onDeleted }: { def: ComponentDefinition; onDeleted: () => void }) {
  const builtin = isBuiltin(def.id);
  return (
    <div className="space-y-5 p-4 text-sm">
      <p className="leading-6 text-muted">{def.description || "No description provided."}</p>
      <dl className="grid grid-cols-[96px_1fr] gap-y-2.5 text-xs">
        <dt className="text-subtle">Source</dt>
        <dd><SourceBadge platform={def.source.platform} /></dd>
        <dt className="text-subtle">Type</dt>
        <dd className="text-muted capitalize">{def.render.kind === "registered" ? "Code-backed (trusted)" : def.render.kind === "declarative" ? "Declarative JSON" : `Sandboxed ${def.render.runtime}`}</dd>
        <dt className="text-subtle">Platform</dt>
        <dd className="text-muted">{SOURCE_LABELS[def.source.platform]}</dd>
        {def.source.author && (
          <>
            <dt className="text-subtle">Author</dt>
            <dd className="text-muted">{def.source.author}</dd>
          </>
        )}
        <dt className="text-subtle">Exports</dt>
        <dd className="flex flex-wrap gap-1">
          {availableFormats(def).map((f) => (
            <span key={f} className="rounded border border-line px-1.5 font-mono text-[10px] text-muted">
              {FORMAT_LABEL[f]}
            </span>
          ))}
        </dd>
        <dt className="text-subtle">Dependencies</dt>
        <dd className="space-y-0.5 font-mono text-[11px] text-muted">
          {def.dependencies.length ? def.dependencies.map((d) => <div key={d.name}>{d.name}@{d.version}</div>) : "none"}
        </dd>
      </dl>
      {def.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {def.tags.map((t) => (
            <Link key={t} href={`/components?q=${encodeURIComponent(t)}`} className="rounded-md bg-white/[.05] px-2 py-0.5 text-[11px] text-muted hover:text-fg">
              #{t}
            </Link>
          ))}
        </div>
      )}
      <Link href={`/components/${def.id}/docs`} className="flex items-center gap-2 text-xs text-accent hover:underline">
        <BookOpen size={13} /> Full documentation
      </Link>
      {!builtin && (
        <Button
          size="sm"
          variant="danger"
          className="w-full"
          onClick={() => {
            if (!confirm(`Delete “${def.name}” from your library? This cannot be undone.`)) return;
            actions.deleteUserComponent(def.id);
            toast("Component deleted");
            onDeleted();
          }}
        >
          <Trash2 size={13} /> Delete from library
        </Button>
      )}
    </div>
  );
}
