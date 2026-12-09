"use client";
import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, Play } from "lucide-react";
import { useComponent } from "@/lib/registry";
import { useHydrated, useStore } from "@/lib/store";
import { categoryLabel, getDefaults, sanitizeValues, SOURCE_LABELS, type ComponentDefinition } from "@/lib/schema";
import { availableFormats, FORMAT_LABEL } from "@/lib/export";
import { useExport } from "../playground/ExportPanel";
import { ComponentRenderer, isFill } from "./ComponentRenderer";
import { CodeBlock } from "../ui/Code";
import { Badge, Button } from "../ui";
import { ComponentNotFound } from "../playground/PlaygroundLoader";
import { GridSkeleton } from "./Skeletons";

const SECTIONS = [
  ["overview", "Overview"],
  ["preview", "Live preview"],
  ["props", "Properties"],
  ["json", "JSON configuration"],
  ["react", "React source"],
  ["usage", "Usage"],
  ["dependencies", "Dependencies"],
  ["exports", "Export formats"],
] as const;

export function ComponentDocsLoader({ slug }: { slug: string }) {
  const def = useComponent(slug);
  const hydrated = useHydrated();
  if (!hydrated) return <GridSkeleton count={2} />;
  if (!def) return <ComponentNotFound slug={slug} />;
  return <ComponentDocs def={def} />;
}

function ComponentDocs({ def }: { def: ComponentDefinition }) {
  const stored = useStore((s) => s.configs[def.id]);
  const values = useMemo(() => (stored ? sanitizeValues(def, stored) : getDefaults(def)), [def, stored]);
  const json = useExport(def, values, "json");
  const formats = availableFormats(def);
  const react = useExport(def, values, formats.includes("react") ? "react" : "json");
  const reactFiles = formats.includes("react") ? (react.result?.files ?? []) : [];
  const source = reactFiles[0];
  const usage = reactFiles.find((f) => f.filename === "Example.tsx");
  const install = reactFiles.find((f) => f.filename === "install.sh");

  return (
    <div className="mx-auto grid w-full max-w-[1200px] gap-10 px-4 py-10 md:px-6 lg:grid-cols-[180px_1fr]">
      <title>{`${def.name} documentation · Figma Assets`}</title>
      <nav className="hidden lg:sticky lg:top-20 lg:block lg:self-start" aria-label="On this page">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[.14em] text-subtle">On this page</p>
        <ul className="space-y-1.5 border-l border-line">
          {SECTIONS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="-ml-px block border-l border-transparent pl-3 text-[13px] text-muted hover:border-fg hover:text-fg">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <article className="min-w-0 space-y-14">
        <section id="overview" className="scroll-mt-24">
          <p className="text-xs text-subtle">
            <Link href="/docs" className="hover:text-fg">Docs</Link> / <Link href={`/components?category=${def.category}`} className="hover:text-fg">{categoryLabel(def.category)}</Link>
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">{def.name}</h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-7 text-muted">{def.description}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge>v{def.version}</Badge>
            <Badge>{SOURCE_LABELS[def.source.platform]}</Badge>
            <Badge>{def.render.kind === "registered" ? "Code-backed" : def.render.kind === "declarative" ? "Declarative" : "Sandboxed"}</Badge>
            {def.tags.map((t) => (
              <span key={t} className="text-xs text-subtle">#{t}</span>
            ))}
          </div>
          <Link href={`/components/${def.id}`} className="mt-6 inline-block">
            <Button variant="primary">
              <Play size={14} /> Open playground <ArrowRight size={14} />
            </Button>
          </Link>
        </section>

        <section id="preview" className="scroll-mt-24">
          <H2>Live preview</H2>
          <div className="relative overflow-hidden rounded-2xl border border-line" style={{ background: def.preview.background, height: Math.min(def.preview.height, 520) }}>
            <ComponentRenderer def={def} values={values} />
          </div>
          {!isFill(def) && <p className="mt-2 text-xs text-subtle">Rendering with your last playground configuration.</p>}
        </section>

        <section id="props" className="scroll-mt-24">
          <H2>Configurable properties</H2>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-line bg-white/[.02] text-xs text-subtle">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Prop</th>
                  <th className="px-4 py-2.5 font-medium">Control</th>
                  <th className="px-4 py-2.5 font-medium">Default</th>
                  <th className="px-4 py-2.5 font-medium">Constraints</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(def.props).map(([k, c]) => (
                  <tr key={k} className="border-b border-line last:border-0">
                    <td className="px-4 py-2.5">
                      <code className="font-mono text-xs text-fg">{k}</code>
                      <div className="text-[11px] text-subtle">{c.label}</div>
                    </td>
                    <td className="px-4 py-2.5 text-muted">{c.type}</td>
                    <td className="max-w-[220px] truncate px-4 py-2.5 font-mono text-xs text-muted">{JSON.stringify(c.default)}</td>
                    <td className="px-4 py-2.5 text-xs text-subtle">
                      {c.type === "slider" ? `${c.min} – ${c.max}${c.step ? ` · step ${c.step}` : ""}${c.unit ? ` ${c.unit}` : ""}` : c.type === "select" || c.type === "segmented" ? c.options.map((o) => o.value).join(" | ") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="json" className="scroll-mt-24">
          <H2>JSON configuration</H2>
          <p className="mb-3 text-sm text-muted">The Universal Component Schema document for this component — re-import it anywhere to restore this exact configuration.</p>
          {json.result && <CodeBlock code={json.result.files[0].code} lang="json" filename={`${def.id}.json`} maxHeight={360} />}
        </section>

        <section id="react" className="scroll-mt-24">
          <H2>React source</H2>
          {source ? <CodeBlock code={source.code} lang="tsx" filename={source.filename} maxHeight={460} /> : <Unavailable what="React source" />}
        </section>

        <section id="usage" className="scroll-mt-24">
          <H2>Usage</H2>
          {usage ? (
            <div className="space-y-3">
              {install && <CodeBlock code={install.code} lang="bash" filename="Terminal" />}
              <CodeBlock code={usage.code} lang="tsx" filename="Example.tsx" />
            </div>
          ) : (
            <p className="text-sm text-muted">Export the JSON configuration or HTML from the playground to use this component.</p>
          )}
        </section>

        <section id="dependencies" className="scroll-mt-24">
          <H2>Dependencies</H2>
          <ul className="space-y-1.5">
            {def.dependencies.length ? (
              def.dependencies.map((d) => (
                <li key={d.name} className="font-mono text-sm text-muted">
                  {d.name}
                  <span className="text-subtle">@{d.version}</span>
                </li>
              ))
            ) : (
              <li className="text-sm text-muted">No dependencies.</li>
            )}
          </ul>
        </section>

        <section id="exports" className="scroll-mt-24">
          <H2>Supported export formats</H2>
          <div className="flex flex-wrap gap-2">
            {(["json", "react", "html", "tailwind", "zip"] as const).map((f) => (
              <span key={f} className={`rounded-lg border px-3 py-1.5 text-sm ${formats.includes(f) ? "border-success/30 bg-success/10 text-success" : "border-line text-subtle line-through"}`}>
                {FORMAT_LABEL[f]}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs text-subtle">Formats are only listed when a working exporter exists for this component.</p>
        </section>
      </article>
    </div>
  );
}

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-4 text-xl font-semibold tracking-tight">{children}</h2>;
}

function Unavailable({ what }: { what: string }) {
  return <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">{what} isn’t available for this component’s source type.</p>;
}
