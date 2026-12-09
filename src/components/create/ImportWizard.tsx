"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Download, FileUp, XCircle } from "lucide-react";
import { CATEGORIES, ComponentDefinition, getDefaults, type CategoryId, type PropControl, type SourcePlatform } from "@/lib/schema";
import { buildDefinition, detectKind, parseHtml, parseJson, parseReact, type ImportSource, type ParsedImport } from "@/lib/import";
import { SAMPLES } from "@/lib/import/samples";
import { actions, toast } from "@/lib/store";
import { downloadText } from "@/lib/export";
import { PropEditor } from "./PropEditor";
import { ComponentRenderer } from "../library/ComponentRenderer";
import { CodeBlock, CodeEditor } from "../ui/Code";
import { Button, cn, Field, Input, Segmented, Select, Textarea } from "../ui";

const SOURCES: { id: ImportSource; label: string; description: string; accepts: string }[] = [
  { id: "claude-code", label: "Claude Code", description: "A JSON definition, a React file or an HTML, CSS and JS bundle generated with Claude Code.", accepts: ".json .tsx .jsx .ts .js .html .css" },
  { id: "figma-make", label: "Figma Make", description: "Exported React and Tailwind code, or HTML and CSS. Figma asset references are detected so you can replace them.", accepts: ".tsx .jsx .html .css .json" },
  { id: "react", label: "React", description: "A single React component file. Its props become playground controls.", accepts: ".tsx .jsx .ts .js" },
  { id: "html", label: "HTML and CSS", description: "Markup, styles and an optional script. CSS custom properties become controls.", accepts: ".html .htm .css .js" },
  { id: "json", label: "JSON", description: "A Universal Component Schema document, or a looser JSON config that we convert.", accepts: ".json" },
  { id: "custom", label: "Anything else", description: "Paste code in any of the formats above and the format is detected for you.", accepts: ".json .tsx .jsx .ts .js .html .css" },
];

const STEPS = ["Source", "Provide code", "Validate", "Map props", "Preview", "Review", "Save"];

type Mode = "auto" | "json" | "react" | "html";

export function ImportWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [source, setSource] = useState<ImportSource | null>(null);
  const [mode, setMode] = useState<Mode>("auto");
  const [code, setCode] = useState("");
  const [css, setCss] = useState("");
  const [js, setJs] = useState("");
  const [htmlTab, setHtmlTab] = useState<"html" | "css" | "js">("html");
  const [files, setFiles] = useState<{ filename: string; code: string }[]>([]);
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [props, setProps] = useState<Record<string, PropControl>>({});
  const [meta, setMeta] = useState({ name: "", description: "", category: "cards" as CategoryId, tags: "", previewBackground: "#0b0b0f", previewWidth: 640, previewHeight: 400 });
  const [reviewed, setReviewed] = useState(false);
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const platform: SourcePlatform = source === "custom" || !source ? "custom" : source;
  const effectiveMode: Exclude<Mode, "auto"> = mode === "auto" ? (code.trim() ? detectKind(code) : source === "html" ? "html" : source === "json" ? "json" : "react") : mode;

  const pickSource = (s: ImportSource) => {
    setSource(s);
    setMode(s === "json" ? "json" : s === "react" ? "react" : s === "html" ? "html" : "auto");
    setStep(1);
  };

  const loadSample = () => {
    setFiles([]);
    if (source === "figma-make") {
      setCode(SAMPLES.figmaMake);
      setMode("react");
    } else if (source === "html") {
      setCode(SAMPLES.html);
      setCss("");
      setJs("");
      setMode("html");
    } else if (source === "json") {
      setCode(SAMPLES.json);
      setMode("json");
    } else {
      setCode(SAMPLES.claudeReact);
      setMode("react");
    }
  };

  const onFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    const read = await Promise.all([...list].slice(0, 10).map(async (f) => ({ filename: f.name, code: (await f.text()).slice(0, 400_000) })));
    setFiles(read);
    const by = (re: RegExp) => read.filter((f) => re.test(f.filename));
    const html = by(/\.html?$/i), styles = by(/\.css$/i), scripts = by(/\.(m?js)$/i), comps = by(/\.(tsx|jsx|ts)$/i), jsons = by(/\.json$/i);
    if (jsons.length && !comps.length && !html.length) {
      setCode(jsons[0].code);
      setMode("json");
    } else if (comps.length) {
      setCode(comps[0].code);
      setCss(styles.map((s) => s.code).join("\n"));
      setMode("react");
    } else if (html.length || styles.length) {
      setCode(html.map((h) => h.code).join("\n"));
      setCss(styles.map((s) => s.code).join("\n"));
      setJs(scripts.map((s) => s.code).join("\n"));
      setMode("html");
    } else if (scripts.length) {
      setCode(scripts[0].code);
      setMode("react");
    }
    toast(`Loaded ${read.length} file${read.length > 1 ? "s" : ""}`, { tone: "success" });
  };

  const validate = () => {
    let p: ParsedImport;
    try {
      if (effectiveMode === "json") p = parseJson(code, platform);
      else if (effectiveMode === "react") {
        p = parseReact(code, platform);
        if (css.trim()) p.css = css;
      } else p = parseHtml({ html: code, css, js }, platform);
    } catch (e) {
      p = { kind: effectiveMode, props: {}, dependencies: [], assets: [], checks: [{ level: "block", title: "Parser failed", detail: (e as Error).message }], warnings: [] };
    }
    setParsed(p);
    setProps(p.props);
    setReviewed(false);
    setSandboxError(null);
    const d = p.definition;
    setMeta((m) => ({
      ...m,
      name: d?.name ?? p.componentName?.replace(/([a-z])([A-Z])/g, "$1 $2") ?? (m.name || "Imported Component"),
      description: d?.description ?? (m.description || `Imported from ${SOURCES.find((s) => s.id === source)?.label ?? "code"}.`),
      category: d?.category ?? m.category,
      tags: d?.tags.join(", ") ?? (m.tags || [...new Set([source, effectiveMode].filter(Boolean))].join(", ")),
      previewBackground: d?.preview.background ?? m.previewBackground,
      previewWidth: d?.preview.width ?? m.previewWidth,
      previewHeight: d?.preview.height ?? m.previewHeight,
    }));
    setStep(2);
  };

  const blocked = parsed?.checks.some((c) => c.level === "block") ?? false;
  const isCode = parsed?.kind !== "json" || parsed?.definition?.render.kind === "sandbox";

  const draft = useMemo<ComponentDefinition | null>(() => {
    if (!parsed || blocked) return null;
    try {
      const orig = files.length ? files : [{ filename: effectiveMode === "json" ? "component.json" : effectiveMode === "react" ? "Component.tsx" : "index.html", code }, ...(css ? [{ filename: "styles.css", code: css }] : []), ...(js ? [{ filename: "script.js", code: js }] : [])];
      return buildDefinition(
        { ...parsed, props },
        { name: meta.name || "Imported Component", description: meta.description, category: meta.category, tags: meta.tags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 16), platform, previewBackground: meta.previewBackground, previewWidth: meta.previewWidth, previewHeight: meta.previewHeight },
        orig,
      );
    } catch {
      return null;
    }
  }, [parsed, blocked, props, meta, platform, files, code, css, js, effectiveMode]);

  const draftValues = useMemo(() => (draft ? getDefaults(draft) : {}), [draft]);

  const save = () => {
    if (!draft) return;
    const final = { ...draft, id: draft.id.startsWith("user-") ? draft.id : `user-${draft.id}` };
    const r = ComponentDefinition.safeParse(final);
    if (!r.success) return toast("Could not save", { tone: "error", description: r.error.issues[0]?.message });
    actions.upsertUserComponent(r.data);
    if (parsed?.values && parsed.kind === "json") actions.saveConfig(r.data.id, parsed.values);
    toast("Saved to your library", { tone: "success", description: r.data.name });
    router.push(`/components/${r.data.id}`);
  };

  const publishId = draft ? draft.id.replace(/^user-/, "") : "component";
  const downloadForPublishing = () => {
    if (!draft) return;
    const r = ComponentDefinition.safeParse({ ...draft, id: publishId, popularity: 0 });
    if (!r.success) return toast("Could not export", { tone: "error", description: r.error.issues[0]?.message });
    downloadText(JSON.stringify(r.data, null, 2) + "\n", `${publishId}.json`, "application/json");
    toast("Definition downloaded", { tone: "success", description: `${publishId}.json` });
  };

  const canNext =
    (step === 1 && code.trim().length > 0) ||
    (step === 2 && !blocked) ||
    step === 3 ||
    (step === 4 && Boolean(meta.name.trim()) && Boolean(draft)) ||
    (step === 5 && (!isCode || reviewed));

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-10 md:px-6">
      <div className="mb-10 border-b border-line pb-8">
        <p className="text-sm text-subtle">Admin</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">Import a component</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-7 text-muted">
          Add components, code or presets to the public library. Code is parsed without being executed, props are mapped to controls, and anything executable only ever runs inside an isolated sandbox.
        </p>
      </div>

      <div className="grid gap-10 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="Import steps" className="lg:sticky lg:top-24 lg:self-start">
        <p className="text-sm text-muted lg:hidden">
          Step {step + 1} of {STEPS.length}: <span className="text-fg">{STEPS[step]}</span>
        </p>
        <ol className="hidden space-y-1 lg:block">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button
                disabled={i > step}
                onClick={() => i < step && setStep(i)}
                aria-current={i === step ? "step" : undefined}
                className={cn(
                  "flex w-full items-baseline gap-3 border-l-2 py-1.5 pl-3 text-left text-sm transition-colors",
                  i === step ? "border-fg text-fg" : i < step ? "border-line text-muted hover:text-fg" : "border-transparent text-subtle",
                )}
              >
                <span className="w-4 font-mono text-xs">{i + 1}</span>
                {s}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div className="min-w-0">

      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
          {step === 0 && (
            <div>
              <h2 className="mb-4 text-lg font-semibold">Where does the component come from?</h2>
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line-strong bg-panel">
                {SOURCES.map((s) => (
                  <li key={s.id}>
                    <button onClick={() => pickSource(s.id)} className="group flex w-full items-center gap-6 px-5 py-4 text-left transition-colors hover:bg-white/[.04]">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-fg">{s.label}</p>
                        <p className="mt-1 text-sm leading-6 text-muted">{s.description}</p>
                        <p className="mt-1 font-mono text-xs text-subtle">{s.accepts}</p>
                      </div>
                      <ArrowRight size={16} className="shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {step === 1 && source && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Segmented
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: "auto", label: `Auto${mode === "auto" && code.trim() ? ` · ${effectiveMode}` : ""}` },
                    { value: "react", label: "React" },
                    { value: "html", label: "HTML/CSS" },
                    { value: "json", label: "JSON" },
                  ]}
                />
                <div className="ml-auto flex gap-2">
                  <input ref={fileRef} type="file" multiple accept={SOURCES.find((s) => s.id === source)?.accepts} className="hidden" onChange={(e) => onFiles(e.target.files)} />
                  <Button size="sm" onClick={() => fileRef.current?.click()}>
                    <FileUp size={14} /> Upload files
                  </Button>
                  <Button size="sm" variant="ghost" onClick={loadSample}>
                    Load example
                  </Button>
                </div>
              </div>
              {files.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {files.map((f) => (
                    <span key={f.filename} className="rounded-md border border-line px-2 py-0.5 font-mono text-[11px] text-muted">{f.filename}</span>
                  ))}
                </div>
              )}
              {effectiveMode === "html" ? (
                <div className="space-y-2">
                  <Segmented size="sm" value={htmlTab} onChange={setHtmlTab} options={[{ value: "html", label: "HTML" }, { value: "css", label: "CSS" }, { value: "js", label: "JavaScript" }]} />
                  {htmlTab === "html" && <CodeEditor lang="html" value={code} onChange={setCode} height={380} placeholder="<div class='my-component'>…</div>  (inline <style> and <script> are extracted automatically)" />}
                  {htmlTab === "css" && <CodeEditor lang="css" value={css} onChange={setCss} height={380} placeholder=":root { --primary-color: #a259ff; } custom properties become controls" />}
                  {htmlTab === "js" && <CodeEditor lang="js" value={js} onChange={setJs} height={380} placeholder="// Optional. Read props via window.__FA_PROPS__ or listen to the 'fa:props' event." />}
                </div>
              ) : (
                <CodeEditor lang={effectiveMode === "json" ? "json" : "tsx"} value={code} onChange={setCode} height={420} placeholder={effectiveMode === "json" ? "{ \"name\": \"My Component\", \"props\": { … } }" : "export default function MyComponent({ color = '#a259ff' }) { … }"} />
              )}
              {source === "figma-make" && <Hint>Figma Make exports React + Tailwind. Paste a component file (e.g. <code>App.tsx</code>); <code>figma:asset/…</code> imports are detected and flagged for replacement.</Hint>}
              {source === "claude-code" && <Hint>Ask Claude Code to “export this component as a Figma Assets JSON definition” for the best result, or paste the React/HTML it generated.</Hint>}
              {source === "custom" && <Hint>Prefer to define a component by hand? Use the <Link href="/admin/create" className="text-fg underline underline-offset-2">create workspace</Link>.</Hint>}
            </div>
          )}

          {step === 2 && parsed && (
            <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
              <div className="space-y-3">
                <h2 className="text-lg font-semibold">Validation results</h2>
                <ChecksList checks={parsed.checks} />
                {parsed.warnings.length > 0 && (
                  <div className="rounded-xl border border-brand-yellow/20 bg-brand-yellow/[.05] p-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-brand-yellow">Conversion notes</p>
                    <ul className="list-disc space-y-1 pl-4 text-[13px] text-muted">
                      {parsed.warnings.map((w) => <li key={w}>{w}</li>)}
                    </ul>
                  </div>
                )}
              </div>
              <div className="space-y-3 rounded-xl border border-line-strong bg-panel p-4 text-sm">
                <Row k="Detected format" v={parsed.kind.toUpperCase()} />
                {parsed.componentName && <Row k="Component" v={parsed.componentName} />}
                <Row k="Props found" v={String(Object.keys(parsed.props).length)} />
                <Row k="Dependencies" v={parsed.dependencies.map((d) => d.name).join(", ") || "none"} />
                <Row k="Tailwind" v={parsed.tailwind ? "yes" : "no"} />
                <Row k="Render mode" v={parsed.kind === "json" ? (parsed.definition?.render.kind ?? "none") : "sandbox"} />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
              <div>
                <h2 className="mb-1 text-lg font-semibold">Map properties to controls</h2>
                <p className="mb-4 text-sm text-muted">Choose which props are exposed in the playground and how they’re edited.</p>
                <PropEditor props={props} onChange={setProps} />
              </div>
              <LivePreview draft={draft} values={draftValues} onError={setSandboxError} error={sandboxError} />
            </div>
          )}

          {step === 4 && (
            <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">Configure metadata & preview</h2>
                <Field label="Name">
                  <Input value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} maxLength={80} />
                </Field>
                <Field label="Description">
                  <Textarea value={meta.description} rows={3} maxLength={400} onChange={(e) => setMeta({ ...meta, description: e.target.value })} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Category">
                    <Select value={meta.category} onChange={(v) => setMeta({ ...meta, category: v as CategoryId })} options={CATEGORIES.map((c) => ({ label: c.label, value: c.id }))} />
                  </Field>
                  <Field label="Tags" hint="Comma separated">
                    <Input value={meta.tags} onChange={(e) => setMeta({ ...meta, tags: e.target.value })} />
                  </Field>
                </div>
                <Field label="Preview background" hint="Any CSS colour or gradient">
                  <Input value={meta.previewBackground} onChange={(e) => setMeta({ ...meta, previewBackground: e.target.value.slice(0, 400) })} className="font-mono text-xs" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Preview width">
                    <Input type="number" min={120} max={2400} value={meta.previewWidth} onChange={(e) => setMeta({ ...meta, previewWidth: Math.max(120, Math.min(2400, Number(e.target.value) || 640)) })} />
                  </Field>
                  <Field label="Preview height">
                    <Input type="number" min={80} max={1600} value={meta.previewHeight} onChange={(e) => setMeta({ ...meta, previewHeight: Math.max(80, Math.min(1600, Number(e.target.value) || 400)) })} />
                  </Field>
                </div>
              </div>
              <LivePreview draft={draft} values={draftValues} onError={setSandboxError} error={sandboxError} tall />
            </div>
          )}

          {step === 5 && parsed && (
            <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  Security and compatibility review
                </h2>
                <ChecksList checks={parsed.checks} />
                {parsed.assets.length > 0 && (
                  <div className="rounded-xl border border-line p-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-subtle">Asset references</p>
                    <ul className="space-y-1 font-mono text-xs">
                      {parsed.assets.map((a) => (
                        <li key={a.ref} className="flex items-center gap-2">
                          {a.status === "ok" ? <CheckCircle2 size={12} className="text-success" /> : a.status === "unresolved" ? <AlertTriangle size={12} className="text-brand-yellow" /> : <XCircle size={12} className="text-danger" />}
                          <span className="truncate text-muted">{a.ref}</span>
                          <span className="ml-auto text-subtle">{a.status}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {sandboxError && <p className="rounded-xl border border-danger/30 bg-danger/10 p-3 font-mono text-xs text-danger">Runtime error in sandbox: {sandboxError}</p>}
              </div>
              <div className="space-y-4 rounded-xl border border-line-strong bg-panel p-5">
                <p className="text-sm text-muted">
                  {isCode
                    ? "This component contains executable code. It will only ever run inside a sandboxed iframe with an opaque origin, a strict Content-Security-Policy and no network access."
                    : "This is a declarative component rendered from trusted primitives, so no code is executed."}
                </p>
                {isCode && (
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 text-sm">
                    <input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#a259ff]" />
                    <span>I’ve reviewed this code and want to add it to my library as a sandboxed component.</span>
                  </label>
                )}
              </div>
            </div>
          )}

          {step === 6 && draft && (
            <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
              <LivePreview draft={draft} values={draftValues} onError={setSandboxError} error={sandboxError} tall />
              <div className="space-y-5 rounded-xl border border-line-strong bg-panel p-5">
                <h2 className="text-lg font-semibold">Publish {draft.name}</h2>
                <div className="space-y-2">
                  <Row k="Category" v={CATEGORIES.find((c) => c.id === draft.category)?.label ?? draft.category} />
                  <Row k="Source" v={platform} />
                  <Row k="Render" v={draft.render.kind} />
                  <Row k="Controls" v={String(Object.keys(draft.props).length)} />
                  <Row k="Original files kept" v={String(draft.originalSource?.length ?? 0)} />
                </div>
                <div className="space-y-3 border-t border-line pt-5">
                  <p className="text-sm leading-6 text-muted">
                    To publish for everyone, download the definition, add it to <code className="font-mono text-fg">src/content/components/</code> and deploy.
                  </p>
                  <Button variant="primary" className="w-full" onClick={downloadForPublishing}>
                    <Download size={15} /> Download JSON for publishing
                  </Button>
                  <CodeBlock lang="bash" filename="Terminal" code={`mv ~/Downloads/${publishId}.json src/content/components/\ngit add src/content/components/${publishId}.json\ngit commit -m "Publish ${draft.name.replace(/"/g, "")}"\ngit push`} />
                </div>
                <div className="space-y-2 border-t border-line pt-5">
                  <p className="text-sm leading-6 text-muted">Or try it in the playground first. This saves it in this browser only.</p>
                  <Button className="w-full" onClick={save}>
                    Preview in my browser
                  </Button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {step > 0 && step < 6 && (
        <div className="mt-8 flex items-center justify-between border-t border-line pt-6">
          <Button variant="ghost" onClick={() => setStep(step - 1)}>
            <ArrowLeft size={14} /> Back
          </Button>
          <Button variant="primary" disabled={!canNext} onClick={() => (step === 1 ? validate() : setStep(step + 1))}>
            {step === 1 ? "Validate & parse" : step === 5 ? "Continue to save" : "Continue"} <ArrowRight size={14} />
          </Button>
        </div>
      )}
      {step === 6 && (
        <div className="mt-8 border-t border-line pt-6">
          <Button variant="ghost" onClick={() => setStep(5)}>
            <ArrowLeft size={14} /> Back
          </Button>
        </div>
      )}
      </div>
      </div>
    </div>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-line bg-white/[.02] px-4 py-3 text-[13px] text-muted [&_code]:font-mono [&_code]:text-fg">{children}</p>;
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-4 text-[13px]">
      <span className="text-subtle">{k}</span>
      <span className="truncate text-right font-medium">{v}</span>
    </div>
  );
}

function ChecksList({ checks }: { checks: ParsedImport["checks"] }) {
  return (
    <ul className="space-y-2">
      {checks.map((c, i) => (
        <li key={i} className={cn("flex gap-3 rounded-xl border p-3", c.level === "block" ? "border-danger/30 bg-danger/[.06]" : c.level === "warn" ? "border-brand-yellow/20 bg-brand-yellow/[.04]" : "border-line")}>
          {c.level === "ok" ? <CheckCircle2 size={16} className="mt-px shrink-0 text-success" /> : c.level === "warn" ? <AlertTriangle size={16} className="mt-px shrink-0 text-brand-yellow" /> : <XCircle size={16} className="mt-px shrink-0 text-danger" />}
          <div className="min-w-0">
            <p className="text-sm font-medium">{c.title}</p>
            {c.detail && <p className="mt-0.5 whitespace-pre-wrap font-mono text-xs text-muted">{c.detail}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function LivePreview({ draft, values, onError, error, tall }: { draft: ComponentDefinition | null; values: Record<string, unknown>; onError: (m: string) => void; error: string | null; tall?: boolean }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-subtle">Live preview</p>
      <div className={cn("relative overflow-hidden rounded-2xl border border-line", tall ? "h-[460px]" : "h-[360px]")} style={{ background: draft?.preview.background ?? "#0b0b0f" }}>
        {draft ? <ComponentRenderer def={draft} values={values as never} onSandboxError={onError} /> : <p className="grid h-full place-items-center text-sm text-muted">Fix validation errors to preview.</p>}
      </div>
      {error && <p className="mt-2 font-mono text-xs text-danger">Sandbox: {error}</p>}
    </div>
  );
}
