import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "@/components/ui/Code";
import { Footer } from "@/components/shell/Footer";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";
import { CATEGORIES, SCHEMA_VERSION } from "@/lib/schema";

export const metadata: Metadata = { title: "Documentation", description: "How Figma Assets works: the Universal Component Schema, imports, exports and the sandbox." };

const TOC = [
  ["getting-started", "Getting started"],
  ["concepts", "Component types"],
  ["schema", "Component schema"],
  ["controls", "Control types"],
  ["declarative", "Declarative primitives"],
  ["export", "Export formats"],
  ["import", "Importing"],
  ["claude-code", "Claude Code"],
  ["figma-make", "Figma Make"],
  ["security", "Security model"],
  ["persistence", "Collections & storage"],
  ["index", "Component index"],
];

const EXAMPLE = `{
  "schemaVersion": "${SCHEMA_VERSION}",
  "id": "glass-card",
  "name": "Glass Card",
  "version": "1.0.0",
  "category": "cards",
  "description": "A glassmorphism card component",
  "tags": ["card", "glass"],
  "source": { "type": "declarative", "platform": "json" },
  "preview": { "width": 640, "height": 400, "background": "#0b0b10", "padding": 24 },
  "props": {
    "title":  { "type": "text",   "label": "Title", "default": "Glass Card" },
    "tint":   { "type": "color",  "label": "Tint", "default": "#ffffff" },
    "blur":   { "type": "slider", "label": "Blur", "min": 0, "max": 40, "step": 1, "unit": "px", "default": 16, "value": 22 },
    "radius": { "type": "slider", "label": "Radius", "min": 0, "max": 48, "default": 24 }
  },
  "dependencies": [{ "name": "react", "version": "^19" }],
  "export": { "formats": ["json", "react", "html", "tailwind", "zip"] },
  "render": {
    "kind": "declarative",
    "tree": {
      "type": "box",
      "style": {
        "padding": "28px",
        "borderRadius": "{{radius}}px",
        "background": "color-mix(in srgb, {{tint}} 12%, transparent)",
        "backdropFilter": "blur({{blur}}px)"
      },
      "children": [{ "type": "heading", "text": "{{title}}" }]
    }
  }
}`;

const CLAUDE_PROMPT = `Create a React component for Figma Assets (figmassets.com).
Requirements:
- One file, default export, TypeScript.
- All configurable values are props with literal defaults in the
  destructured signature, e.g. ({ color = "#a259ff", speed = 1.2 }).
- String-literal unions for options, e.g. size?: "sm" | "md" | "lg".
- Only import from "react", "motion/react" or "lucide-react".
- No network calls, no localStorage.`;

const HTML_EXAMPLE = `<button class="pill">Hover me</button>
<style>
  :root { --accent: #a259ff; --radius: 999px; --size: 15px; }
  .pill { background: var(--accent); border-radius: var(--radius); font-size: var(--size); }
</style>
<script>
  // Optional: react to prop changes coming from the playground
  window.addEventListener("fa:props", (e) => console.log(e.detail));
</script>`;

export default function DocsPage() {
  return (
    <>
      <div className="mx-auto grid w-full max-w-[1200px] gap-12 px-4 py-12 md:px-6 lg:grid-cols-[200px_1fr]">
        <nav className="hidden lg:sticky lg:top-20 lg:block lg:self-start" aria-label="Documentation">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[.14em] text-subtle">Documentation</p>
          <ul className="space-y-1.5 border-l border-line">
            {TOC.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="-ml-px block border-l border-transparent pl-3 text-[13px] text-muted hover:border-fg hover:text-fg">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <article className="min-w-0 space-y-16 text-[15px] leading-7 text-muted [&_h2]:mb-4 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-fg [&_h3]:mb-2 [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-fg [&_code]:rounded [&_code]:bg-white/[.06] [&_code]:px-1 [&_code]:py-px [&_code]:font-mono [&_code]:text-[13px] [&_code]:text-fg [&_section]:scroll-mt-24">
          <section id="getting-started">
            <p className="text-xs font-medium uppercase tracking-[.16em] text-accent">Docs</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight text-fg">Figma Assets documentation</h1>
            <p className="mt-4 max-w-2xl">
              Figma Assets is a visual-first playground for animated UI components. Every component has a live preview, schema-generated controls and honest exports. You can browse the
              library, tweak a component until it fits your brand, then copy JSON, React, HTML/CSS or Tailwind — or download everything as a ZIP.
            </p>
            <ol className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                ["Discover", "Browse /components with search, categories and filters.", "/components"],
                ["Customise", "Open a playground — every change updates the preview instantly.", "/components/blur-text"],
                ["Export", "Copy JSON or code, or download a ZIP package.", "#export"],
                ["Bring your own", "Import from Claude Code, Figma Make, React or HTML.", "/import"],
              ].map(([t, d, href], i) => (
                <li key={t} className="rounded-xl border border-line bg-panel p-4">
                  <span className="font-mono text-xs text-subtle">0{i + 1}</span>
                  <Link href={href} className="mt-1 block font-semibold text-fg hover:underline">
                    {t}
                  </Link>
                  <p className="mt-1 text-sm">{d}</p>
                </li>
              ))}
            </ol>
          </section>

          <section id="concepts">
            <h2>Component types</h2>
            <p>A JSON definition is not necessarily executable code. Figma Assets supports three render modes:</p>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {[
                ["Declarative", "Rendered from a JSON tree using a fixed set of trusted primitives (box, text, button, list…). No code runs. Exports to React, HTML and Tailwind are generated."],
                ["Code-backed", "A registered, trusted React implementation shipped with the app. Its props schema drives the controls; its exact source is exported."],
                ["Sandboxed", "Imported React or HTML/CSS/JS. Executed only inside an isolated iframe with no access to the app. Original source is preserved and exported."],
              ].map(([t, d]) => (
                <div key={t} className="rounded-xl border border-line bg-panel p-4">
                  <p className="font-semibold text-fg">{t}</p>
                  <p className="mt-1 text-sm">{d}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="schema">
            <h2>Universal Component Schema v{SCHEMA_VERSION}</h2>
            <p>
              Every component is described by one JSON document validated with Zod (<code>src/lib/schema.ts</code>). Copying a component’s JSON from the playground writes your current
              configuration into each prop’s <code>value</code> field, so re-importing restores it exactly.
            </p>
            <div className="mt-5 overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left text-sm">
                <tbody>
                  {[
                    ["schemaVersion", `Always "${SCHEMA_VERSION}". Bumped on breaking changes.`],
                    ["id / name / version", "kebab-case id, display name and semver version."],
                    ["category / subcategory / tags", `One of: ${CATEGORIES.map((c) => c.id).join(", ")}.`],
                    ["source", "{ type: registered | declarative | sandbox, platform, author?, url? }"],
                    ["preview", "{ width, height, background, padding } — default stage settings."],
                    ["props", "Record of control definitions (see Control types). Keys must be valid identifiers."],
                    ["dependencies", "[{ name, version }] — npm packages needed by the exported code."],
                    ["export.formats", "Declared formats. The UI only shows formats whose exporter actually works."],
                    ["render", "registered { componentKey } · declarative { tree } · sandbox { runtime, html, css, js, tailwind }"],
                    ["originalSource", "Original imported files, preserved unmodified next to the converted representation."],
                  ].map(([k, v]) => (
                    <tr key={k} className="border-b border-line last:border-0">
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-fg">{k}</td>
                      <td className="px-4 py-2.5 text-[13px]">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-5">
              <CodeBlock code={EXAMPLE} lang="json" filename="glass-card.json" maxHeight={520} />
            </div>
          </section>

          <section id="controls">
            <h2>Control types</h2>
            <p>The playground never hardcodes a UI per component — it generates controls from <code>props</code>. Optional <code>group</code> fields organise controls into sections.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {[
                ["slider", "min, max, step?, unit?, default: number"],
                ["number", "min?, max?, step?, default: number"],
                ["color", "default: any CSS colour (hex, rgb, hsl)"],
                ["toggle", "default: boolean"],
                ["select", "options: [{label, value}], default"],
                ["segmented", "≤ 6 options, rendered as a segmented control"],
                ["text", "default: string, maxLength?"],
                ["textarea", "default: string, rows? — newline-separated lists"],
                ["spacing", "default: { top, right, bottom, left }"],
                ["typography", "default: { family, size, weight, tracking, lineHeight }"],
              ].map(([t, d]) => (
                <div key={t} className="flex gap-3 rounded-lg border border-line px-3 py-2.5 text-sm">
                  <code className="h-fit">{t}</code>
                  <span className="text-[13px]">{d}</span>
                </div>
              ))}
            </div>
          </section>

          <section id="declarative">
            <h2>Declarative primitives</h2>
            <p>
              Trees are built from <code>box</code>, <code>stack</code>, <code>text</code>, <code>heading</code>, <code>button</code>, <code>badge</code>, <code>image</code>, <code>input</code>,{" "}
              <code>list</code> and <code>divider</code>. Bind props with <code>{"{{propName}}"}</code> in any string — including nested values like <code>{"{{titleType.size}}"}</code>. Spacing
              values expand to CSS shorthand. Use <code>when: &quot;{"{{showBadge}}"}&quot;</code> (or <code>&quot;!{"{{x}}"}&quot;</code>) for conditional nodes and <code>hoverStyle</code> for
              interaction states.
            </p>
            <p className="mt-3">
              Styles are whitelisted: property names must be plain CSS properties, and values containing <code>url(</code>, <code>javascript:</code>, <code>expression(</code> or markup are
              dropped. Images only load from <code>https://</code> or inline <code>data:image</code> URLs.
            </p>
          </section>

          <section id="export">
            <h2>Export formats</h2>
            <ul className="mt-2 space-y-3">
              <li><strong className="text-fg">JSON</strong> — the full definition with your current values. Re-import it to restore the exact configuration.</li>
              <li><strong className="text-fg">React</strong> — the implementation, a usage example with your values as props, and an install command for dependencies.</li>
              <li><strong className="text-fg">HTML/CSS</strong> — a self-contained document (with vanilla JS where interaction requires it).</li>
              <li><strong className="text-fg">Tailwind</strong> — JSX and HTML using Tailwind arbitrary values (declarative components).</li>
              <li><strong className="text-fg">ZIP</strong> — every available format plus a README and any preserved original source.</li>
            </ul>
            <p className="mt-3">A format is only offered when its exporter works for that component — e.g. the WebGL orb exports React and JSON but not HTML.</p>
          </section>

          <section id="import">
            <h2>Importing</h2>
            <p>The <Link href="/import" className="text-accent hover:underline">Import wizard</Link> runs seven steps: select source → provide code → validate & parse → map props → configure preview → security review → save.</p>
            <h3>React</h3>
            <p>Props are inferred from the <code>Props</code> type and destructured defaults. Numbers become sliders, colours become colour pickers, booleans become toggles and string unions become selects.</p>
            <h3>HTML / CSS</h3>
            <p>CSS custom properties become controls. Inline <code>&lt;style&gt;</code> and <code>&lt;script&gt;</code> blocks are extracted. Props reach your code as CSS variables, <code>window.__FA_PROPS__</code> and an <code>fa:props</code> event.</p>
            <div className="mt-3"><CodeBlock code={HTML_EXAMPLE} lang="html" filename="component.html" /></div>
          </section>

          <section id="claude-code">
            <h2>Claude Code</h2>
            <p>Import JSON definitions, React files or HTML/CSS/JS bundles generated by Claude Code. For best results, prompt it with the constraints below so every prop is detected:</p>
            <div className="mt-3"><CodeBlock code={CLAUDE_PROMPT} lang="text" filename="prompt.txt" /></div>
          </section>

          <section id="figma-make">
            <h2>Figma Make</h2>
            <p>
              Figma Make exports React + Tailwind code rather than a native component schema, so Figma Assets converts it: props are mapped to controls, Tailwind is enabled in the sandbox and{" "}
              <code>figma:asset/…</code> references are flagged so you can replace them with hosted https images. The original files are kept alongside the converted definition.
            </p>
          </section>

          <section id="security">
            <h2>Security model</h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>Imported code never executes in the main application.</li>
              <li>Sandboxed components run in <code>&lt;iframe sandbox=&quot;allow-scripts&quot;&gt;</code> without <code>allow-same-origin</code> — an opaque origin with no access to cookies, storage or the app DOM.</li>
              <li>A strict Content-Security-Policy blocks network requests, forms, nested frames and plugins; scripts may only load from pinned CDNs used to compile React.</li>
              <li>Props flow one way via <code>postMessage</code>; the app only accepts error reports from the exact iframe window.</li>
              <li>JSON is validated with Zod; declarative styles are whitelisted and asset URLs must be https.</li>
              <li>Expensive components are code-split, lazily mounted when visible and respect <code>prefers-reduced-motion</code>.</li>
            </ul>
          </section>

          <section id="persistence">
            <h2>Collections & storage</h2>
            <p>
              Saved components, recently viewed items, collections, your components and per-component configurations are stored locally in your browser. Collections remember each item’s
              configuration, support reordering and export as JSON or a ZIP of every component. Use <Link href="/profile#settings" className="text-accent hover:underline">Profile → Settings</Link> to
              back up or move your workspace.
            </p>
          </section>

          <section id="index">
            <h2>Component index</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {BUILTIN_COMPONENTS.map((c) => (
                <Link key={c.id} href={`/components/${c.id}/docs`} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm hover:border-line-strong">
                  <span className="text-fg">{c.name}</span>
                  <span className="text-xs text-subtle">{CATEGORIES.find((x) => x.id === c.category)?.label}</span>
                </Link>
              ))}
            </div>
          </section>
        </article>
      </div>
      <Footer />
    </>
  );
}
