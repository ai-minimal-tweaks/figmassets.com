"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Braces, Check, Download, FileUp, LayoutTemplate, Play, RotateCcw, Save, ScanSearch, SlidersHorizontal, Type } from "lucide-react";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";
import { useStore, actions, toast } from "@/lib/store";
import { CATEGORIES, ComponentDefinition, formatZodError, getDefaults, SCHEMA_VERSION, type CategoryId, type PropControl, type PropValues } from "@/lib/schema";
import { parseHtml, parseReact, slugify } from "@/lib/import";
import { SAMPLES } from "@/lib/import/samples";
import { downloadText, exportJson } from "@/lib/export";
import { PropEditor } from "./PropEditor";
import { ComponentRenderer } from "../library/ComponentRenderer";
import { ControlsPanel } from "../playground/ControlsPanel";
import { CodeEditor } from "../ui/Code";
import { Button, cn, Field, Input, Segmented, Select, Textarea } from "../ui";

type Mode = "declarative" | "html" | "react";

const TEMPLATE_IDS = ["glass-card", "pricing-card", "profile-card", "hero-section", "newsletter-input"];

function blankDeclarative(): ComponentDefinition {
  return ComponentDefinition.parse({
    schemaVersion: SCHEMA_VERSION,
    id: "my-component",
    name: "My Component",
    category: "cards",
    description: "A custom declarative component.",
    tags: ["custom"],
    source: { type: "declarative", platform: "custom" },
    preview: { width: 640, height: 400, background: "#0b0b0f", padding: 24 },
    props: {
      title: { type: "text", label: "Title", default: "Hello, Figma Assets", group: "Content" },
      accent: { type: "color", label: "Accent", default: "#a259ff", group: "Style" },
      radius: { type: "slider", label: "Radius", min: 0, max: 40, step: 1, unit: "px", default: 16, group: "Style" },
    },
    export: { formats: ["json", "react", "html", "tailwind", "zip"] },
    render: {
      kind: "declarative",
      tree: {
        type: "box",
        style: { padding: "28px", borderRadius: "{{radius}}px", background: "#121219", border: "1px solid {{accent}}", color: "#ededf0" },
        children: [{ type: "heading", text: "{{title}}", style: { margin: 0, fontSize: "24px", fontWeight: 600 } }],
      },
    },
  });
}

function codeDraft(mode: "html" | "react"): ComponentDefinition {
  const parsed = mode === "html" ? parseHtml({ html: SAMPLES.html }, "custom") : parseReact(SAMPLES.claudeReact, "custom");
  return ComponentDefinition.parse({
    schemaVersion: SCHEMA_VERSION,
    id: mode === "html" ? "ripple-button" : "glow-badge",
    name: mode === "html" ? "Ripple Button" : "Glow Badge",
    category: "buttons",
    description: mode === "html" ? "A material-style ripple button written in plain HTML/CSS/JS." : "A pulsing status badge written in React.",
    tags: ["custom", mode],
    source: { type: "sandbox", platform: "custom" },
    preview: { width: 560, height: 320, background: "#0b0b0f", padding: 24 },
    props: parsed.props,
    dependencies: parsed.dependencies,
    export: { formats: ["json", mode, "zip"] },
    render: { kind: "sandbox", runtime: mode, html: parsed.html ?? "", css: parsed.css ?? "", js: parsed.js ?? "", tailwind: Boolean(parsed.tailwind) },
  });
}

export function CreateWorkspace() {
  const params = useSearchParams();
  const editId = params.get("edit");
  const router = useRouter();
  const userComponents = useStore((s) => s.userComponents);
  const [def, setDef] = useState<ComponentDefinition>(blankDeclarative);
  const [jsonText, setJsonText] = useState(() => JSON.stringify(blankDeclarative(), null, 2));
  const [jsonErrors, setJsonErrors] = useState<string[]>([]);
  const [leftTab, setLeftTab] = useState<"meta" | "props" | "code" | "try">("meta");
  const [values, setValues] = useState<PropValues>(() => getDefaults(blankDeclarative()));
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const [loadedEdit, setLoadedEdit] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const mode: Mode = def.render.kind === "sandbox" ? def.render.runtime : "declarative";

  /** Apply a visual change: updates the definition and regenerates the JSON. */
  const apply = (next: ComponentDefinition, resetValues = false) => {
    setDef(next);
    setJsonText(JSON.stringify(next, null, 2));
    setJsonErrors([]);
    setValues((prev) => (resetValues ? getDefaults(next) : { ...getDefaults(next), ...Object.fromEntries(Object.entries(prev).filter(([k]) => k in next.props && typeof prev[k] === typeof next.props[k].default)) }));
  };

  // Load a component for editing once it is available from local storage.
  const editing = editId ? userComponents.find((c) => c.id === editId) : undefined;
  if (editing && loadedEdit !== editId) {
    setLoadedEdit(editId);
    setDef(editing);
    setJsonText(JSON.stringify(editing, null, 2));
    setJsonErrors([]);
    setValues(getDefaults(editing));
  }

  const onJsonChange = (text: string) => {
    setJsonText(text);
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch (e) {
      setJsonErrors([`JSON syntax: ${(e as Error).message}`]);
      return;
    }
    const r = ComponentDefinition.safeParse(raw);
    if (!r.success) {
      setJsonErrors(formatZodError(r.error));
      return;
    }
    setJsonErrors([]);
    setDef(r.data);
    setValues((prev) => ({ ...getDefaults(r.data), ...Object.fromEntries(Object.entries(prev).filter(([k]) => k in r.data.props)) }));
  };

  const setMode = (m: Mode) => {
    if (m === mode) return;
    apply(m === "declarative" ? blankDeclarative() : codeDraft(m), true);
    setSandboxError(null);
  };

  const applyTemplate = (id: string) => {
    const t = BUILTIN_COMPONENTS.find((c) => c.id === id);
    if (!t) return;
    apply({ ...t, id: `${t.id}-custom`, name: `${t.name} (custom)`, source: { type: "declarative", platform: "custom" }, popularity: 0, featured: false }, true);
    toast(`Started from “${t.name}”`);
  };

  const detectProps = () => {
    if (def.render.kind !== "sandbox") return;
    const r = def.render;
    const parsed = r.runtime === "html" ? parseHtml({ html: r.html, css: r.css, js: r.js }, "custom") : parseReact(r.js, "custom");
    const merged = { ...parsed.props, ...def.props };
    apply({ ...def, props: merged, dependencies: parsed.dependencies.length ? parsed.dependencies : def.dependencies, render: { ...r, tailwind: r.tailwind || Boolean(parsed.tailwind) } });
    toast(`Detected ${Object.keys(parsed.props).length} props`, { tone: "success" });
  };

  const save = () => {
    const id = def.id.startsWith("user-") ? def.id : `user-${slugify(def.id)}`;
    const r = ComponentDefinition.safeParse({ ...def, id, createdAt: def.createdAt ?? new Date().toISOString(), originalSource: def.render.kind === "sandbox" ? [{ filename: def.render.runtime === "react" ? "Component.tsx" : "index.html", language: def.render.runtime === "react" ? "tsx" : "html", code: def.render.runtime === "react" ? def.render.js : def.render.html }] : def.originalSource });
    if (!r.success) return toast("Fix validation errors first", { tone: "error", description: formatZodError(r.error)[0] });
    actions.upsertUserComponent(r.data);
    actions.saveConfig(r.data.id, values);
    toast("Saved to your library", { tone: "success", description: "Opening in the playground…" });
    router.push(`/components/${r.data.id}`);
  };

  const meta = (patch: Partial<ComponentDefinition>) => apply({ ...def, ...patch });

  const preview = useMemo(() => def, [def]);

  return (
    <div className="flex min-h-[calc(100dvh-56px)] flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 md:px-6">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Create workspace</h1>
          <p className="text-xs text-subtle">Define metadata, controls and structure. The JSON stays in sync both ways.</p>
        </div>
        <Segmented
          className="ml-auto"
          value={mode}
          onChange={setMode}
          options={[
            { value: "declarative", label: "Declarative" },
            { value: "html", label: "HTML/CSS" },
            { value: "react", label: "React" },
          ]}
        />
        <div className="flex gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) onJsonChange(await f.text());
              e.target.value = "";
            }}
          />
          <Button size="sm" onClick={() => fileRef.current?.click()}>
            <FileUp size={14} /> Import JSON
          </Button>
          <Button size="sm" onClick={() => downloadText(exportJson(def, values), `${def.id}.json`, "application/json")} disabled={jsonErrors.length > 0}>
            <Download size={14} /> Export
          </Button>
          <Button size="sm" variant="primary" onClick={save} disabled={jsonErrors.length > 0}>
            <Save size={14} /> Save & open
          </Button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[360px_minmax(0,1fr)_420px]">
        {/* Left: visual editors */}
        <aside className="flex min-h-0 flex-col border-b border-line bg-panel lg:border-b-0 lg:border-r">
          <div className="border-b border-line p-2">
            <Segmented
              size="sm"
              className="flex w-full"
              value={leftTab}
              onChange={setLeftTab}
              options={[
                { value: "meta", label: <><Type size={12} /> Meta</> },
                { value: "props", label: <><SlidersHorizontal size={12} /> Props</> },
                { value: "code", label: mode === "declarative" ? <><LayoutTemplate size={12} /> Start</> : <><Braces size={12} /> Code</> },
                { value: "try", label: <><Play size={12} /> Try</> },
              ]}
            />
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 lg:max-h-[calc(100dvh-140px)]">
            {leftTab === "meta" && (
              <>
                <Field label="Name">
                  <Input value={def.name} maxLength={80} onChange={(e) => meta({ name: e.target.value || "Untitled" })} />
                </Field>
                <Field label="ID" hint="kebab-case; prefixed with user- when saved">
                  <Input value={def.id} onChange={(e) => meta({ id: slugify(e.target.value) || "component" })} className="font-mono text-xs" />
                </Field>
                <Field label="Description">
                  <Textarea value={def.description} rows={3} maxLength={400} onChange={(e) => meta({ description: e.target.value })} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Category">
                    <Select value={def.category} onChange={(v) => meta({ category: v as CategoryId })} options={CATEGORIES.map((c) => ({ label: c.label, value: c.id }))} />
                  </Field>
                  <Field label="Version">
                    <Input value={def.version} onChange={(e) => /^\d+\.\d+\.\d+$/.test(e.target.value) && meta({ version: e.target.value })} className="font-mono text-xs" />
                  </Field>
                </div>
                <Field label="Tags" hint="Comma separated">
                  <Input defaultValue={def.tags.join(", ")} key={def.id + def.tags.join()} onBlur={(e) => meta({ tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 16) })} />
                </Field>
                <Field label="Preview background">
                  <Input value={def.preview.background} onChange={(e) => meta({ preview: { ...def.preview, background: e.target.value.slice(0, 400) } })} className="font-mono text-xs" />
                </Field>
                <div className="grid grid-cols-3 gap-2">
                  <Field label="Width">
                    <Input type="number" value={def.preview.width} onChange={(e) => meta({ preview: { ...def.preview, width: Math.max(120, Math.min(2400, Number(e.target.value) || 640)) } })} />
                  </Field>
                  <Field label="Height">
                    <Input type="number" value={def.preview.height} onChange={(e) => meta({ preview: { ...def.preview, height: Math.max(80, Math.min(1600, Number(e.target.value) || 400)) } })} />
                  </Field>
                  <Field label="Padding">
                    <Input type="number" value={def.preview.padding} onChange={(e) => meta({ preview: { ...def.preview, padding: Math.max(0, Math.min(200, Number(e.target.value) || 0)) } })} />
                  </Field>
                </div>
                <Field label="Export formats">
                  <div className="flex flex-wrap gap-1.5">
                    {(["json", "react", "html", "tailwind", "zip"] as const).map((f) => {
                      const on = def.export.formats.includes(f);
                      return (
                        <button
                          key={f}
                          onClick={() => meta({ export: { formats: on ? def.export.formats.filter((x) => x !== f) : [...def.export.formats, f] } })}
                          className={cn("rounded-md border px-2 py-1 font-mono text-[11px]", on ? "border-accent/40 bg-accent/10 text-fg" : "border-line text-subtle")}
                          aria-pressed={on}
                        >
                          {f}
                        </button>
                      );
                    })}
                  </div>
                </Field>
              </>
            )}
            {leftTab === "props" && <PropEditor props={def.props} onChange={(p: Record<string, PropControl>) => apply({ ...def, props: p })} />}
            {leftTab === "code" && mode === "declarative" && (
              <div className="space-y-3">
                <p className="text-xs text-muted">Start from a template, then refine the props and the <code className="font-mono">render.tree</code> in the JSON editor. Use <code className="font-mono">{"{{propName}}"}</code> to bind values.</p>
                <button onClick={() => apply(blankDeclarative(), true)} className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left text-sm hover:border-line-strong">
                  <RotateCcw size={14} className="text-muted" /> Blank component
                </button>
                {TEMPLATE_IDS.map((id) => {
                  const t = BUILTIN_COMPONENTS.find((c) => c.id === id)!;
                  return (
                    <button key={id} onClick={() => applyTemplate(id)} className="w-full rounded-xl border border-line p-3 text-left hover:border-line-strong">
                      <p className="text-sm font-medium">{t.name}</p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted">{t.description}</p>
                    </button>
                  );
                })}
              </div>
            )}
            {leftTab === "code" && def.render.kind === "sandbox" && (
              <div className="space-y-3">
                {def.render.runtime === "html" ? (
                  <>
                    <p className="text-xs font-medium text-muted">HTML</p>
                    <CodeEditor lang="html" height={160} value={def.render.html} onChange={(v) => def.render.kind === "sandbox" && apply({ ...def, render: { ...def.render, html: v } })} />
                    <p className="text-xs font-medium text-muted">CSS</p>
                    <CodeEditor lang="css" height={200} value={def.render.css} onChange={(v) => def.render.kind === "sandbox" && apply({ ...def, render: { ...def.render, css: v } })} />
                    <p className="text-xs font-medium text-muted">JavaScript</p>
                    <CodeEditor lang="js" height={160} value={def.render.js} onChange={(v) => def.render.kind === "sandbox" && apply({ ...def, render: { ...def.render, js: v } })} />
                  </>
                ) : (
                  <CodeEditor lang="tsx" height={420} value={def.render.js} onChange={(v) => def.render.kind === "sandbox" && apply({ ...def, render: { ...def.render, js: v } })} />
                )}
                <Button size="sm" className="w-full" onClick={detectProps}>
                  <ScanSearch size={14} /> Detect props from code
                </Button>
                <p className="text-[11px] text-subtle">Code runs only in the isolated sandbox preview.</p>
              </div>
            )}
            {leftTab === "try" && (
              <div className="-m-4">
                <ControlsPanel def={def} values={values} onChange={(k, v) => setValues((p) => ({ ...p, [k]: v }))} onReset={() => setValues(getDefaults(def))} />
              </div>
            )}
          </div>
        </aside>

        {/* Centre: preview */}
        <main className="flex min-h-[420px] flex-col bg-dots">
          <div className="flex items-center justify-between border-b border-line bg-bg/70 px-4 py-2 text-xs text-subtle">
            <span>Live preview · {mode === "declarative" ? "trusted primitives" : "sandboxed iframe"}</span>
            {jsonErrors.length ? <span className="text-danger">JSON invalid, showing the last valid version</span> : <span className="flex items-center gap-1 text-success"><Check size={12} /> Valid UCS v{SCHEMA_VERSION}</span>}
          </div>
          <div className="flex flex-1 items-center justify-center p-4 md:p-8">
            <div className="relative w-full max-w-full overflow-hidden rounded-xl border border-line shadow-2xl" style={{ background: def.preview.background, maxWidth: def.preview.width, height: Math.min(def.preview.height, 640) }}>
              <ComponentRenderer def={preview} values={values} onSandboxError={setSandboxError} />
            </div>
          </div>
          {sandboxError && <p className="border-t border-danger/20 bg-danger/10 px-4 py-2 font-mono text-xs text-danger">Sandbox: {sandboxError}</p>}
        </main>

        {/* Right: JSON */}
        <aside className="flex min-h-0 flex-col border-t border-line bg-panel lg:border-l lg:border-t-0">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="flex items-center gap-2 text-sm font-medium"><Braces size={14} className="text-muted" /> Component JSON</span>
            <span className="font-mono text-[10px] text-subtle">schemaVersion {SCHEMA_VERSION}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto p-3">
            <CodeEditor lang="json" value={jsonText} onChange={onJsonChange} height={560} ariaLabel="Component JSON editor" />
            {jsonErrors.length > 0 && (
              <ul className="mt-3 space-y-1 rounded-lg border border-danger/30 bg-danger/10 p-3 font-mono text-[11px] text-danger">
                {jsonErrors.map((e) => <li key={e}>{e}</li>)}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
