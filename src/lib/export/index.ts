import type { ComponentType } from "react";
import { SHOWCASE_SOURCES } from "@/showcase/sources.generated";
import { SCHEMA_VERSION, type ComponentDefinition, type ExportFormat, type PropValues, withValues } from "../schema";
import { declarativeToHtml, declarativeToReact, declarativeToTailwind } from "./declarative";
import { FILL_STATIC, HTML_TEMPLATES, STATIC_MARKUP_COMPONENTS } from "./templates";
import { htmlDocument, pascal } from "./util";

const STATIC_LOADERS: Record<string, () => Promise<{ default: ComponentType<Record<string, unknown>> }>> = {
  GradientText: () => import("@/showcase/GradientText") as never,
  Aurora: () => import("@/showcase/Aurora") as never,
  Beams: () => import("@/showcase/Beams") as never,
  MeshGradient: () => import("@/showcase/MeshGradient") as never,
  ShimmerButton: () => import("@/showcase/ShimmerButton") as never,
  OrbitLoader: () => import("@/showcase/OrbitLoader") as never,
};

export type CodeFile = { filename: string; language: "tsx" | "html" | "css" | "json" | "js" | "bash" | "md"; code: string };
export type ExportResult = { files: CodeFile[]; notes?: string[] };

/** Which exporters truly work for this component (never advertise more). */
export function supportedFormats(def: ComponentDefinition): ExportFormat[] {
  const r = def.render;
  const out: ExportFormat[] = ["json"];
  if (r.kind === "declarative") out.push("react", "html", "tailwind");
  if (r.kind === "registered") {
    if (SHOWCASE_SOURCES[r.componentKey]) out.push("react");
    if (HTML_TEMPLATES[r.componentKey] || STATIC_MARKUP_COMPONENTS.has(r.componentKey)) out.push("html");
  }
  if (r.kind === "sandbox") {
    if (r.runtime === "react") out.push("react");
    if (r.runtime === "html") out.push("html");
  }
  out.push("zip");
  return out;
}

export function availableFormats(def: ComponentDefinition): ExportFormat[] {
  const declared = new Set<ExportFormat>([...def.export.formats, "json", "zip"]);
  return supportedFormats(def).filter((f) => declared.has(f));
}

export const FORMAT_LABEL: Record<ExportFormat, string> = { json: "JSON", react: "React", html: "HTML/CSS", tailwind: "Tailwind", zip: "ZIP" };

/* --------------------------------- JSON --------------------------------- */

export function exportJson(def: ComponentDefinition, values: PropValues): string {
  const withVals = withValues(def, values);
  return JSON.stringify(
    { $schema: `https://figmassets.com/schema/component/${SCHEMA_VERSION}.json`, ...withVals, exportedAt: new Date().toISOString() },
    null,
    2,
  );
}

/* --------------------------------- React -------------------------------- */

function jsxValue(v: unknown): string {
  if (typeof v === "string") return /["{}\n\\]/.test(v) ? `{${JSON.stringify(v)}}` : `"${v}"`;
  return `{${JSON.stringify(v)}}`;
}

function usage(name: string, file: string, values: PropValues) {
  const props = Object.entries(values)
    .map(([k, v]) => `      ${k}=${jsxValue(v)}`)
    .join("\n");
  return `import ${name} from "./${file}";

export default function Example() {
  return (
    <${name}
${props}
    />
  );
}
`;
}

export function exportReact(def: ComponentDefinition, values: PropValues): ExportResult {
  const r = def.render;
  const deps = def.dependencies.filter((d) => d.name !== "react");
  const install: CodeFile = {
    filename: "install.sh",
    language: "bash",
    code: deps.length ? `npm install ${deps.map((d) => `${d.name}@${d.version}`).join(" ")}\n` : `# No extra dependencies — only React ${def.dependencies.find((d) => d.name === "react")?.version ?? "^19"}\n`,
  };
  if (r.kind === "registered") {
    const source = SHOWCASE_SOURCES[r.componentKey];
    if (!source) throw new Error("React source unavailable for this component");
    return {
      files: [
        { filename: `${r.componentKey}.tsx`, language: "tsx", code: source },
        { filename: "Example.tsx", language: "tsx", code: usage(r.componentKey, r.componentKey, values) },
        install,
      ],
    };
  }
  if (r.kind === "declarative") {
    const name = pascal(def.name);
    return {
      files: [
        { filename: `${name}.tsx`, language: "tsx", code: declarativeToReact(def, values) },
        { filename: "Example.tsx", language: "tsx", code: usage(name, name, values) },
        install,
      ],
    };
  }
  if (r.kind === "sandbox" && r.runtime === "react") {
    const name = pascal(def.name);
    return {
      files: [
        { filename: `${name}.tsx`, language: "tsx", code: r.js },
        ...(r.css ? [{ filename: `${name}.css`, language: "css" as const, code: r.css }] : []),
        { filename: "Example.tsx", language: "tsx", code: usage(name, name, values) },
      ],
      notes: ["Exported from the original imported source. Review before use in production."],
    };
  }
  throw new Error("React export is not supported for this component");
}

/* ------------------------------- HTML / CSS ------------------------------ */

export async function exportHtml(def: ComponentDefinition, values: PropValues): Promise<ExportResult> {
  const r = def.render;
  const bg = def.preview.background;
  if (r.kind === "declarative") {
    const { body, css } = declarativeToHtml(def, values);
    const doc = htmlDocument(def.name, `<div class="fa-stage">\n${body}\n</div>`, css, "", bg);
    return { files: [{ filename: "index.html", language: "html", code: doc }] };
  }
  if (r.kind === "registered") {
    const key = r.componentKey;
    if (HTML_TEMPLATES[key]) {
      const p = HTML_TEMPLATES[key](values as Record<string, unknown>);
      const body = p.fill ? p.body : `<div class="fa-stage">\n  ${p.body}\n</div>`;
      const doc = htmlDocument(def.name, body, p.css ?? "", p.js ?? "", bg);
      return {
        files: [
          { filename: "index.html", language: "html", code: doc },
          ...(p.css ? [{ filename: "styles.css", language: "css" as const, code: p.css }] : []),
          ...(p.js ? [{ filename: "script.js", language: "js" as const, code: p.js }] : []),
        ],
      };
    }
    if (STATIC_MARKUP_COMPONENTS.has(key)) {
      const [{ renderToStaticMarkup }, mod, React] = await Promise.all([
        import("react-dom/server"),
        STATIC_LOADERS[key](),
        import("react"),
      ]);
      const markup = renderToStaticMarkup(React.createElement(mod.default, values));
      const body = FILL_STATIC.has(key) ? `<div style="position:fixed;inset:0">${markup}</div>` : `<div class="fa-stage">${markup}</div>`;
      return { files: [{ filename: "index.html", language: "html", code: htmlDocument(def.name, body, "", "", bg) }] };
    }
  }
  if (r.kind === "sandbox" && r.runtime === "html") {
    return {
      files: [
        { filename: "index.html", language: "html", code: htmlDocument(def.name, r.html, r.css, r.js, bg) },
        ...(r.css ? [{ filename: "styles.css", language: "css" as const, code: r.css }] : []),
        ...(r.js ? [{ filename: "script.js", language: "js" as const, code: r.js }] : []),
      ],
      notes: ["Exported from the original imported source. Props are exposed as CSS variables (e.g. --primary-color)."],
    };
  }
  throw new Error("HTML export is not supported for this component");
}

/* -------------------------------- Tailwind -------------------------------- */

export function exportTailwind(def: ComponentDefinition, values: PropValues): ExportResult {
  if (def.render.kind !== "declarative") throw new Error("Tailwind export is only available for declarative components");
  const { jsx, html } = declarativeToTailwind(def, values);
  const name = pascal(def.name);
  return {
    files: [
      { filename: `${name}.tailwind.tsx`, language: "tsx", code: jsx },
      { filename: `${name}.tailwind.html`, language: "html", code: html },
    ],
    notes: ["Uses Tailwind arbitrary values — works with Tailwind CSS v3.3+ and v4 without config."],
  };
}

/* ---------------------------------- ZIP ---------------------------------- */

export async function exportZip(def: ComponentDefinition, values: PropValues): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const formats = availableFormats(def);
  const root = zip.folder(def.id)!;
  root.file("component.json", exportJson(def, values));
  if (formats.includes("react")) exportReact(def, values).files.forEach((f) => root.file(`react/${f.filename}`, f.code));
  if (formats.includes("html")) (await exportHtml(def, values)).files.forEach((f) => root.file(`html/${f.filename}`, f.code));
  if (formats.includes("tailwind")) exportTailwind(def, values).files.forEach((f) => root.file(`tailwind/${f.filename}`, f.code));
  def.originalSource?.forEach((s, i) => root.file(`source/${s.filename ?? `original-${i}.${s.language}`}`, s.code));
  root.file(
    "README.md",
    `# ${def.name}

${def.description}

- Category: ${def.category}
- Source: ${def.source.platform} (${def.source.type})
- Version: ${def.version}
- Exported from Figma Assets (figmassets.com) on ${new Date().toISOString()}

## Contents
- \`component.json\` — Universal Component Schema v${SCHEMA_VERSION} with your current configuration. Re-import it on figmassets.com/import to restore this exact setup.
${formats.includes("react") ? "- `react/` — React implementation + usage example\n" : ""}${formats.includes("html") ? "- `html/` — Self-contained HTML/CSS(/JS)\n" : ""}${formats.includes("tailwind") ? "- `tailwind/` — Tailwind markup (JSX + HTML)\n" : ""}${def.originalSource?.length ? "- `source/` — Original imported source, preserved unmodified\n" : ""}
## Dependencies
${def.dependencies.map((d) => `- ${d.name}@${d.version}`).join("\n") || "- none"}
`,
  );
  return zip.generateAsync({ type: "blob" });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadText(text: string, filename: string, type = "text/plain") {
  downloadBlob(new Blob([text], { type }), filename);
}
