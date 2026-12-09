import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "@/components/ui/Code";
import { Footer } from "@/components/shell/Footer";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";
import { CATEGORIES, SCHEMA_VERSION } from "@/lib/schema";

export const metadata: Metadata = { title: "Documentation", description: "How to use Figma Assets components, the component schema, exports and the sandbox." };

const TOC = [
  ["getting-started", "Getting started"],
  ["react", "Use in React"],
  ["html", "Use in plain HTML"],
  ["tailwind", "Use with Tailwind"],
  ["json", "Save and restore a configuration"],
  ["export", "Export formats"],
  ["concepts", "Component types"],
  ["schema", "Component schema"],
  ["controls", "Control types"],
  ["declarative", "Declarative components"],
  ["claude-code", "Prompting Claude Code"],
  ["publishing", "Publishing (admins)"],
  ["security", "Security model"],
  ["index", "Component index"],
];

const NEXT_SETUP = `npx create-next-app@latest my-site --ts --tailwind --app
cd my-site`;

const REACT_INSTALL = `npm install motion`;

const REACT_FILE = `// components/BlurText.tsx
// Paste the file from the "React" tab of the playground here.`;

const REACT_USAGE = `import BlurText from "@/components/BlurText";

export default function Page() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#08080c" }}>
      <BlurText text="Design that moves people" fontSize={64} blur={14} />
    </main>
  );
}`;

const HTML_EMBED = `<!-- Paste the exported <style> and markup where you want the component -->
<section class="fa-stage">
  <!-- exported markup goes here -->
</section>

<!-- If the export includes a script, add it just before </body> -->
<script src="script.js"></script>`;

const TAILWIND_CONFIG = `/* app/globals.css (Tailwind v4) */
@import "tailwindcss";`;

const TAILWIND_USAGE = `import GlassCard from "@/components/GlassCard.tailwind";

export default function Page() {
  return <GlassCard />;
}`;

const JSON_RESTORE = `{
  "schemaVersion": "${SCHEMA_VERSION}",
  "id": "glass-card",
  "props": {
    "blur": { "type": "slider", "min": 0, "max": 40, "default": 16, "value": 24 },
    "tint": { "type": "color", "default": "#ffffff", "value": "#a259ff" }
  }
}`;

const SCHEMA_EXAMPLE = `{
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
    "blur":   { "type": "slider", "label": "Blur", "min": 0, "max": 40, "step": 1, "unit": "px", "default": 16 },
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

const CONTROL_EXAMPLES = `{
  "speed":    { "type": "slider", "min": 0, "max": 10, "step": 0.1, "unit": "s", "default": 2 },
  "count":    { "type": "number", "min": 1, "max": 99, "default": 8 },
  "accent":   { "type": "color", "default": "#a259ff" },
  "loop":     { "type": "toggle", "default": true },
  "easing":   { "type": "select", "options": [{ "label": "Smooth", "value": "smooth" }, { "label": "Spring", "value": "spring" }], "default": "smooth" },
  "align":    { "type": "segmented", "options": [{ "label": "Left", "value": "start" }, { "label": "Center", "value": "center" }], "default": "center" },
  "title":    { "type": "text", "default": "Hello" },
  "items":    { "type": "textarea", "rows": 4, "default": "One\\nTwo\\nThree" },
  "padding":  { "type": "spacing", "default": { "top": 16, "right": 24, "bottom": 16, "left": 24 } },
  "headline": { "type": "typography", "default": { "family": "inherit", "size": 48, "weight": 700, "tracking": -0.02, "lineHeight": 1.1 } }
}`;

const DECLARATIVE_EXAMPLE = `{
  "type": "box",
  "style": { "padding": "{{padding}}", "borderRadius": "{{radius}}px" },
  "hoverStyle": { "transform": "translateY(-4px)" },
  "children": [
    { "type": "badge", "when": "{{showBadge}}", "text": "{{badge}}" },
    { "type": "heading", "text": "{{title}}", "style": { "fontSize": "{{titleType.size}}px" } },
    { "type": "list", "items": "{{features}}", "marker": "✓" }
  ]
}`;

const CLAUDE_PROMPT = `Create a React component for Figma Assets (figmassets.com).
Requirements:
- One file, default export, TypeScript.
- Every configurable value is a prop with a literal default in the
  destructured signature, for example ({ color = "#a259ff", speed = 1.2 }).
- Use string literal unions for options, for example size?: "sm" | "md" | "lg".
- Only import from "react", "motion/react" or "lucide-react".
- No network calls and no localStorage.`;

const PUBLISH_STEPS = `# 1. Download the definition from /admin/import (last step)
# 2. Add it to the repository
mv ~/Downloads/my-component.json src/content/components/

# 3. Check it builds, then ship it
npm run build
git add src/content/components/my-component.json
git commit -m "Publish my-component"
git push`;

const ADMIN_ENV = `# .env.local, or your hosting provider's environment variables
ADMIN_USERNAME=your-admin-name
ADMIN_PASSWORD=a-long-random-password`;

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-4 text-2xl font-semibold tracking-tight text-fg">{children}</h2>;
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <p className="mb-2 mt-6 text-[15px] text-fg">
      <span className="mr-2 font-mono text-subtle">{n}.</span>
      {children}
    </p>
  );
}

export default function DocsPage() {
  return (
    <>
      <div className="mx-auto grid w-full max-w-[1200px] gap-12 px-4 py-12 md:px-6 lg:grid-cols-[220px_1fr]">
        <nav className="hidden lg:sticky lg:top-20 lg:block lg:self-start" aria-label="Documentation">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[.14em] text-subtle">On this page</p>
          <ul className="space-y-1.5 border-l border-line">
            {TOC.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="-ml-px block border-l border-transparent pl-3 text-[13.5px] text-muted hover:border-fg hover:text-fg">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <article className="min-w-0 space-y-16 text-[15px] leading-7 text-muted [&_code]:font-mono [&_p>code]:rounded [&_p>code]:bg-white/[.08] [&_p>code]:px-1 [&_p>code]:py-px [&_p>code]:text-[13px] [&_p>code]:text-fg [&_li>code]:rounded [&_li>code]:bg-white/[.08] [&_li>code]:px-1 [&_li>code]:text-[13px] [&_li>code]:text-fg [&_section]:scroll-mt-24">
          <section id="getting-started">
            <h1 className="text-4xl font-semibold tracking-tight text-fg md:text-5xl">Documentation</h1>
            <p className="mt-4 max-w-2xl">
              Every component on Figma Assets has a live preview, controls generated from its schema, and exports that you can paste straight into a project. Pick a component, adjust
              it until it fits, then copy the format you need from the export panel on the right of the playground.
            </p>
            <Step n={1}>Find a component on the <Link href="/components" className="text-fg underline underline-offset-4">components page</Link> and open its playground.</Step>
            <Step n={2}>Change the controls on the left. The preview updates as you type and your settings are remembered.</Step>
            <Step n={3}>Choose React, HTML/CSS, Tailwind or JSON in the export panel and copy the code, or download everything as a ZIP.</Step>
            <p className="mt-6">If you are starting from scratch, this creates a Next.js project ready for any export:</p>
            <div className="mt-3">
              <CodeBlock code={NEXT_SETUP} lang="bash" filename="Terminal" />
            </div>
          </section>

          <section id="react">
            <H2>Use in React</H2>
            <p>The React export contains the component file, a usage example with your current settings as props, and an install command for anything it depends on.</p>
            <Step n={1}>Install the dependencies listed in the export. Most components need nothing beyond React; motion-based ones need:</Step>
            <CodeBlock code={REACT_INSTALL} lang="bash" filename="Terminal" />
            <Step n={2}>Create the component file and paste the code from the React tab.</Step>
            <CodeBlock code={REACT_FILE} lang="tsx" filename="components/BlurText.tsx" />
            <Step n={3}>Render it anywhere. Every prop is optional and defaults to the value you saw in the playground.</Step>
            <CodeBlock code={REACT_USAGE} lang="tsx" filename="app/page.tsx" />
          </section>

          <section id="html">
            <H2>Use in plain HTML</H2>
            <p>
              The HTML/CSS export is a complete, self-contained page. Open it in a browser to see it running, or copy the style block and markup into an existing page. Components that
              need interaction also export a small script.
            </p>
            <div className="mt-4">
              <CodeBlock code={HTML_EMBED} lang="html" filename="index.html" />
            </div>
          </section>

          <section id="tailwind">
            <H2>Use with Tailwind</H2>
            <p>
              Declarative components can be exported as Tailwind markup in both JSX and HTML. The classes use arbitrary values, so they work with Tailwind v3.3 and later and with v4 without
              any configuration.
            </p>
            <div className="mt-4 space-y-3">
              <CodeBlock code={TAILWIND_CONFIG} lang="css" filename="app/globals.css" />
              <CodeBlock code={TAILWIND_USAGE} lang="tsx" filename="app/page.tsx" />
            </div>
          </section>

          <section id="json">
            <H2>Save and restore a configuration</H2>
            <p>
              Copy JSON in the playground writes the full component definition with your settings stored in each prop&apos;s <code>value</code> field. Keep it alongside your project to
              recreate the exact same look later. A trimmed example:
            </p>
            <div className="mt-4">
              <CodeBlock code={JSON_RESTORE} lang="json" filename="glass-card.json" />
            </div>
          </section>

          <section id="export">
            <H2>Export formats</H2>
            <div className="overflow-x-auto rounded-xl border border-line-strong">
              <table className="w-full text-left text-sm">
                <tbody>
                  {[
                    ["JSON", "The full definition with your current values."],
                    ["React", "Component file, usage example and install command."],
                    ["HTML/CSS", "A self-contained document, with vanilla JavaScript where interaction requires it."],
                    ["Tailwind", "JSX and HTML using Tailwind arbitrary values (declarative components)."],
                    ["ZIP", "Every available format, a README and any original source files."],
                  ].map(([k, v]) => (
                    <tr key={k} className="border-b border-line last:border-0">
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-fg">{k}</td>
                      <td className="px-4 py-3">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3">A format only appears when it works for that component. The WebGL orb, for example, exports React and JSON but not HTML.</p>
          </section>

          <section id="concepts">
            <H2>Component types</H2>
            <ul className="space-y-3">
              <li>
                <span className="text-fg">Declarative.</span> Built from a JSON tree of trusted primitives such as box, text and button. No code runs, and React, HTML and Tailwind exports
                are generated from the tree.
              </li>
              <li>
                <span className="text-fg">Code-backed.</span> A trusted React implementation that ships with the site. Its schema drives the controls and its exact source is exported.
              </li>
              <li>
                <span className="text-fg">Sandboxed.</span> React or HTML added by an admin. It only runs inside an isolated iframe and its original source is kept and exported.
              </li>
            </ul>
          </section>

          <section id="schema">
            <H2>Component schema v{SCHEMA_VERSION}</H2>
            <p>
              Every component is one JSON document validated with Zod in <code>src/lib/schema.ts</code>. The main fields are <code>id</code>, <code>name</code>, <code>version</code>,{" "}
              <code>category</code>, <code>source</code>, <code>preview</code>, <code>props</code>, <code>dependencies</code>, <code>export</code> and <code>render</code>. Categories are{" "}
              {CATEGORIES.map((c) => c.id).join(", ")}.
            </p>
            <div className="mt-4">
              <CodeBlock code={SCHEMA_EXAMPLE} lang="json" filename="glass-card.json" maxHeight={560} />
            </div>
          </section>

          <section id="controls">
            <H2>Control types</H2>
            <p>The playground builds its controls from <code>props</code>, so every component gets a consistent editing experience. Add an optional <code>group</code> to organise controls into sections.</p>
            <div className="mt-4">
              <CodeBlock code={CONTROL_EXAMPLES} lang="json" filename="props.json" />
            </div>
          </section>

          <section id="declarative">
            <H2>Declarative components</H2>
            <p>
              Trees use the primitives box, stack, text, heading, button, badge, image, input, list and divider. Bind any string to a prop with <code>{"{{propName}}"}</code>, including
              nested values such as <code>{"{{titleType.size}}"}</code>. Use <code>when</code> to show a node conditionally and <code>hoverStyle</code> for hover states.
            </p>
            <div className="mt-4">
              <CodeBlock code={DECLARATIVE_EXAMPLE} lang="json" filename="tree.json" />
            </div>
            <p className="mt-4">
              Styles are filtered: property names must be plain CSS properties, and values containing <code>url(</code>, <code>javascript:</code> or markup are dropped. Images only load
              from https or inline image data.
            </p>
          </section>

          <section id="claude-code">
            <H2>Prompting Claude Code</H2>
            <p>Components written to these rules import cleanly, with every prop detected as a control:</p>
            <div className="mt-4">
              <CodeBlock code={CLAUDE_PROMPT} lang="text" filename="prompt.txt" />
            </div>
          </section>

          <section id="publishing">
            <H2>Publishing (admins)</H2>
            <p>
              Admins add new components at <code>/admin/import</code>. The importer accepts Claude Code output, Figma Make exports, React files, HTML and CSS, and JSON. It maps props to
              controls, runs a security review, and produces a definition file that ships with the next deploy.
            </p>
            <Step n={1}>Set admin credentials. Without them the admin area is closed in production.</Step>
            <CodeBlock code={ADMIN_ENV} lang="bash" filename=".env.local" />
            <Step n={2}>Import the component, then add the downloaded file to the repository and deploy.</Step>
            <CodeBlock code={PUBLISH_STEPS} lang="bash" filename="Terminal" />
          </section>

          <section id="security">
            <H2>Security model</H2>
            <ul className="list-disc space-y-2 pl-5">
              <li>Imported code never runs in the main application.</li>
              <li>Sandboxed components run in an iframe with <code>sandbox=&quot;allow-scripts&quot;</code> and no same-origin access, so they cannot read cookies, storage or the page.</li>
              <li>A strict Content-Security-Policy blocks network requests, forms and nested frames. Scripts may only load from the pinned CDNs used to compile React.</li>
              <li>Settings flow into the sandbox one way. The app only accepts error reports from that exact iframe.</li>
              <li>The admin area is protected on the server and is closed when no credentials are configured.</li>
            </ul>
          </section>

          <section id="index">
            <H2>Component index</H2>
            <div className="grid gap-2 sm:grid-cols-2">
              {BUILTIN_COMPONENTS.map((c) => (
                <Link key={c.id} href={`/components/${c.id}/docs`} className="flex items-center justify-between rounded-lg border border-line-strong bg-panel px-3 py-2.5 text-sm transition-colors hover:border-white/40">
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
