/**
 * Import & conversion layer.
 *
 * Maps components from external sources (Claude Code, Figma Make, React,
 * HTML/CSS, JSON) into the Universal Component Schema. Nothing here executes
 * imported code — parsing is purely static. Code-backed imports are rendered
 * later inside the sandbox iframe only.
 */
import {
  ComponentDefinition,
  DeclarativeNodeSchema,
  formatZodError,
  SCHEMA_VERSION,
  type CategoryId,
  type DeclarativeNode,
  type PropControl,
  type PropValues,
  type SourcePlatform,
  getStoredValues,
} from "../schema";

export type ImportSource = "claude-code" | "figma-make" | "react" | "html" | "json" | "custom";
export type CodeKind = "json" | "react" | "html";
export type Check = { level: "ok" | "warn" | "block"; title: string; detail?: string };

export type ParsedImport = {
  kind: CodeKind;
  /** Fully formed definition when importing UCS JSON */
  definition?: ComponentDefinition;
  values?: PropValues;
  componentName?: string;
  props: Record<string, PropControl>;
  html?: string;
  css?: string;
  js?: string;
  tailwind?: boolean;
  dependencies: { name: string; version: string }[];
  assets: { ref: string; status: "ok" | "blocked" | "unresolved" }[];
  checks: Check[];
  warnings: string[];
};

export const MAX_SOURCE_BYTES = 400_000;

/* --------------------------------- Detect -------------------------------- */

export function detectKind(code: string): CodeKind {
  const t = code.trim();
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      JSON.parse(t);
      return "json";
    } catch {
      /* fallthrough */
    }
  }
  if (/^\s*</.test(t) && !/\bimport\s|\bexport\s/.test(t.slice(0, 400))) return "html";
  if (/\bexport\s+(default|function|const)|\bimport\s+.*from\s+['"]|return\s*\(?\s*</.test(t)) return "react";
  return /<\w+[\s>]/.test(t) ? "html" : "react";
}

/* ---------------------------------- JSON --------------------------------- */

const TYPE_ALIASES: Record<string, PropControl["type"]> = {
  range: "slider",
  slider: "slider",
  number: "number",
  int: "number",
  float: "number",
  color: "color",
  colour: "color",
  boolean: "toggle",
  bool: "toggle",
  toggle: "toggle",
  switch: "toggle",
  select: "select",
  enum: "select",
  dropdown: "select",
  segmented: "segmented",
  radio: "segmented",
  text: "text",
  string: "text",
  textarea: "textarea",
  multiline: "textarea",
  spacing: "spacing",
  typography: "typography",
};

function titleCase(s: string) {
  return s.replace(/([A-Z])/g, " $1").replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase()).trim();
}

/** Loosely normalise an external control definition into a PropControl. */
function normaliseControl(key: string, raw: Record<string, unknown>): PropControl | null {
  const t = TYPE_ALIASES[String(raw.type ?? "").toLowerCase()];
  const def = raw.default ?? raw.value;
  const label = typeof raw.label === "string" ? raw.label : titleCase(key);
  const options = Array.isArray(raw.options)
    ? raw.options.map((o) => (typeof o === "object" && o ? { label: String((o as { label?: unknown }).label ?? (o as { value?: unknown }).value), value: String((o as { value?: unknown }).value) } : { label: String(o), value: String(o) }))
    : [];
  const type: PropControl["type"] | undefined =
    t ?? (typeof def === "number" ? "slider" : typeof def === "boolean" ? "toggle" : typeof def === "string" && isColor(def) ? "color" : typeof def === "string" ? "text" : undefined);
  if (!type) return null;
  const base = { label, group: typeof raw.group === "string" ? raw.group : undefined, description: typeof raw.description === "string" ? raw.description.slice(0, 240) : undefined };
  switch (type) {
    case "slider": {
      const d = Number(def ?? 0);
      return { type, ...base, min: Number(raw.min ?? 0), max: Number(raw.max ?? Math.max(100, d * 2)), step: Number(raw.step ?? 1) || 1, unit: typeof raw.unit === "string" ? raw.unit : undefined, default: d, value: typeof raw.value === "number" ? raw.value : undefined };
    }
    case "number":
      return { type, ...base, min: raw.min as number | undefined, max: raw.max as number | undefined, default: Number(def ?? 0), value: typeof raw.value === "number" ? raw.value : undefined };
    case "toggle":
      return { type, ...base, default: Boolean(def), value: typeof raw.value === "boolean" ? raw.value : undefined };
    case "select":
    case "segmented": {
      const opts = options.length ? options : [{ label: String(def ?? "default"), value: String(def ?? "default") }];
      return { type: opts.length > 6 ? "select" : type, ...base, options: opts, default: String(def ?? opts[0].value), value: typeof raw.value === "string" ? raw.value : undefined };
    }
    case "color":
      return { type, ...base, default: String(def ?? "#ffffff"), value: typeof raw.value === "string" ? raw.value : undefined };
    case "textarea":
    case "text":
      return { type, ...base, default: String(def ?? ""), value: typeof raw.value === "string" ? raw.value : undefined };
    case "spacing":
    case "typography":
      return { type, ...base, default: def, value: raw.value } as PropControl;
  }
}

/** Builds a best-effort declarative preview for JSON definitions without a render tree. */
export function inferDeclarativeTree(props: Record<string, PropControl>): DeclarativeNode {
  const has = (k: string) => k in props;
  const pick = (...names: string[]) => names.find(has);
  const style: Record<string, string> = {
    boxSizing: "border-box",
    padding: "28px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    color: "#ffffff",
    border: "1px solid rgba(255,255,255,.18)",
  };
  const bg = pick("background", "backgroundColor", "bg", "color", "primaryColor");
  const op = pick("opacity", "alpha");
  if (bg) style.background = op ? `color-mix(in srgb, {{${bg}}} {{${op}}}%, transparent)` : `{{${bg}}}`;
  else style.background = "rgba(255,255,255,.08)";
  const blur = pick("blur", "backdropBlur");
  if (blur) {
    style.backdropFilter = `blur({{${blur}}}px)`;
    style.WebkitBackdropFilter = `blur({{${blur}}}px)`;
  }
  const radius = pick("borderRadius", "radius", "rounded");
  style.borderRadius = radius ? `{{${radius}}}px` : "16px";
  const w = pick("width", "w");
  style.width = w ? `{{${w}}}px` : "320px";
  const h = pick("height", "h");
  if (h) style.minHeight = `{{${h}}}px`;
  const pad = pick("padding");
  if (pad) style.padding = props[pad].type === "spacing" ? `{{${pad}}}` : `{{${pad}}}px`;
  const tc = pick("textColor", "foreground", "fg");
  if (tc) style.color = `{{${tc}}}`;
  const title = pick("title", "heading", "label", "text", "name");
  const body = pick("body", "description", "subtitle", "content");
  const children: DeclarativeNode[] = [
    { type: "heading", text: title ? `{{${title}}}` : "Imported component", style: { margin: "0", fontSize: "22px", fontWeight: "650" } },
    { type: "text", text: body ? `{{${body}}}` : "Converted from JSON configuration.", style: { margin: "0", fontSize: "14px", opacity: "0.75", lineHeight: "1.5" } },
  ];
  return { type: "box", style, children };
}

export function parseJson(text: string, platform: SourcePlatform): ParsedImport {
  const result: ParsedImport = { kind: "json", props: {}, dependencies: [], assets: [], checks: [], warnings: [] };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    result.checks.push({ level: "block", title: "Invalid JSON", detail: (e as Error).message });
    return result;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    result.checks.push({ level: "block", title: "Expected a JSON object describing one component" });
    return result;
  }
  const obj = { ...(raw as Record<string, unknown>) };

  // 1) Strict path: valid UCS document.
  const strict = ComponentDefinition.safeParse(obj);
  if (strict.success) {
    result.definition = strict.data;
    result.props = strict.data.props;
    result.values = getStoredValues(strict.data);
    result.dependencies = strict.data.dependencies;
    result.checks.push({ level: "ok", title: `Valid Universal Component Schema v${SCHEMA_VERSION}` });
    if (strict.data.render.kind === "registered")
      result.checks.push({ level: "ok", title: "Uses a trusted registered implementation", detail: strict.data.render.componentKey });
    if (strict.data.render.kind === "sandbox") result.checks.push({ level: "warn", title: "Contains executable code that will run in the isolated sandbox only" });
    return result;
  }

  // 2) Conversion path: normalise a loosely-shaped definition.
  result.warnings.push("Not a strict UCS document, so it was converted with best-effort mapping.");
  const props: Record<string, PropControl> = {};
  const rawProps = (obj.props ?? obj.properties ?? obj.controls ?? {}) as Record<string, unknown>;
  for (const [k, v] of Object.entries(rawProps)) {
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(k)) {
      result.warnings.push(`Skipped prop "${k}" (not a valid identifier).`);
      continue;
    }
    const c = v && typeof v === "object" ? normaliseControl(k, v as Record<string, unknown>) : normaliseControl(k, { default: v });
    if (c) props[k] = c;
    else result.warnings.push(`Skipped prop "${k}" (unknown control type).`);
  }
  let render = obj.render as unknown;
  const tree = DeclarativeNodeSchema.safeParse((obj.render as { tree?: unknown } | undefined)?.tree ?? obj.tree);
  if (tree.success) render = { kind: "declarative", tree: tree.data };
  else if (!render || typeof render !== "object") {
    render = { kind: "declarative", tree: inferDeclarativeTree(props) };
    result.warnings.push("No render tree found — generated a declarative preview from the prop names.");
  }
  const src = (obj.source ?? {}) as Record<string, unknown>;
  const candidate = {
    schemaVersion: SCHEMA_VERSION,
    id: slugify(String(obj.id ?? obj.name ?? "imported-component")),
    name: String(obj.name ?? "Imported Component").slice(0, 80),
    version: /^\d+\.\d+\.\d+$/.test(String(obj.version)) ? String(obj.version) : "1.0.0",
    category: normaliseCategory(String(obj.category ?? "cards")),
    description: String(obj.description ?? "").slice(0, 400),
    tags: Array.isArray(obj.tags) ? obj.tags.map(String).slice(0, 16) : [],
    source: { type: (render as { kind: string }).kind, platform, author: typeof src.author === "string" ? src.author : undefined },
    preview: obj.preview,
    props,
    dependencies: Array.isArray(obj.dependencies) ? obj.dependencies : [],
    export: { formats: ["json", "react", "html", "tailwind", "zip"] },
    render,
  };
  const loose = ComponentDefinition.safeParse(candidate);
  if (!loose.success) {
    result.checks.push({ level: "block", title: "Could not convert to the component schema", detail: formatZodError(loose.error).join("\n") });
    return result;
  }
  result.definition = loose.data;
  result.props = loose.data.props;
  result.values = getStoredValues(loose.data);
  result.checks.push({ level: "ok", title: "Converted to Universal Component Schema", detail: `${Object.keys(props).length} props mapped` });
  return result;
}

const CATEGORY_ALIASES: Record<string, CategoryId> = {
  text: "text", typography: "text", backgrounds: "backgrounds", background: "backgrounds", effects: "backgrounds",
  cards: "cards", card: "cards", containers: "cards", navigation: "navigation", nav: "navigation",
  buttons: "buttons", button: "buttons", interactions: "buttons", layouts: "layouts", layout: "layouts", sections: "layouts",
  forms: "forms", inputs: "forms", form: "forms", "3d": "3d", webgl: "3d",
};
export function normaliseCategory(c: string): CategoryId {
  return CATEGORY_ALIASES[c.toLowerCase()] ?? "cards";
}

export function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "component"
  );
}

/* ---------------------------------- React --------------------------------- */

const isColor = (s: string) => /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\()/i.test(s.trim());

const SANDBOX_PACKAGES = new Set(["react", "react-dom", "react-dom/client", "react/jsx-runtime", "motion/react", "framer-motion", "lucide-react"]);

function parseLiteral(raw: string): string | number | boolean | undefined {
  const s = raw.trim().replace(/,$/, "");
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (s === "true" || s === "false") return s === "true";
  const m = s.match(/^(['"`])([\s\S]*)\1$/);
  if (m) return m[2].replace(/\\n/g, "\n");
  return undefined;
}

function inferControl(key: string, def: unknown, tsType?: string): PropControl | null {
  const label = titleCase(key);
  const union = tsType?.match(/^\s*(['"][^'"]+['"]\s*\|\s*)+['"][^'"]+['"]\s*$/) ? [...tsType.matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]) : null;
  if (union) {
    const d = typeof def === "string" && union.includes(def) ? def : union[0];
    return { type: union.length <= 4 ? "segmented" : "select", label, options: union.map((u) => ({ label: titleCase(u), value: u })), default: d };
  }
  if (typeof def === "number" || tsType?.trim() === "number") {
    const d = typeof def === "number" ? def : 0;
    const isUnit = d > 0 && d <= 1 && !Number.isInteger(d);
    return { type: "slider", label, min: d < 0 ? d * 2 : 0, max: isUnit ? 1 : Math.max(10, Math.ceil(Math.abs(d) * 3)), step: isUnit || !Number.isInteger(d) ? 0.01 : 1, default: d };
  }
  if (typeof def === "boolean" || tsType?.trim() === "boolean") return { type: "toggle", label, default: Boolean(def) };
  if (typeof def === "string" && isColor(def)) return { type: "color", label, default: def };
  if (typeof def === "string" || tsType?.trim() === "string") {
    const d = typeof def === "string" ? def : "";
    if (/colou?r/i.test(key) && !d) return { type: "color", label, default: "#a259ff" };
    return d.includes("\n") || d.length > 60 ? { type: "textarea", label, default: d } : { type: "text", label, default: d };
  }
  return null;
}

function extractBraceBlock(src: string, start: number): string | null {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") {
      depth--;
      if (depth === 0) return src.slice(start + 1, i);
    }
  }
  return null;
}

function splitTopLevel(body: string): string[] {
  const parts: string[] = [];
  let depth = 0, cur = "", quote: string | null = null;
  for (const ch of body) {
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") quote = ch;
    if ("{[(".includes(ch)) depth++;
    if ("}])".includes(ch)) depth--;
    if ((ch === "," || ch === ";" || ch === "\n") && depth === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

export function parseReact(code: string, platform: SourcePlatform): ParsedImport {
  const result: ParsedImport = { kind: "react", props: {}, dependencies: [], assets: [], checks: [], warnings: [], js: code };
  // Component name
  const name =
    code.match(/export\s+default\s+function\s+([A-Z]\w*)/)?.[1] ??
    code.match(/export\s+default\s+([A-Z]\w*)\s*;?/)?.[1] ??
    code.match(/export\s+(?:function|const)\s+([A-Z]\w*)/)?.[1] ??
    code.match(/function\s+([A-Z]\w*)\s*\(/)?.[1] ??
    code.match(/const\s+([A-Z]\w*)\s*=\s*\(/)?.[1];
  result.componentName = name;
  if (!name) result.checks.push({ level: "warn", title: "No component name detected", detail: "Export the component as default for best results." });
  if (!/export\s+default/.test(code)) result.warnings.push("No default export found. The sandbox will use the first exported component.");

  // Prop types
  const types: Record<string, string> = {};
  const typeMatch = code.match(/(?:interface|type)\s+\w*Props\w*\s*=?\s*\{/);
  if (typeMatch?.index !== undefined) {
    const block = extractBraceBlock(code, code.indexOf("{", typeMatch.index));
    if (block)
      for (const line of splitTopLevel(block)) {
        const m = line.replace(/\/\/.*$/, "").match(/^(\w+)\??\s*:\s*([\s\S]+)$/);
        if (m) types[m[1]] = m[2].trim();
      }
  }
  // Destructured defaults
  const defaults: Record<string, unknown> = {};
  const sig = name ? code.search(new RegExp(`(function\\s+${name}\\s*\\(|const\\s+${name}\\s*=\\s*\\()`)) : -1;
  const braceStart = sig >= 0 ? code.indexOf("{", sig) : -1;
  const parenEnd = sig >= 0 ? code.indexOf(")", sig) : -1;
  if (braceStart > 0 && (parenEnd < 0 || braceStart < parenEnd + 1 || true)) {
    const block = extractBraceBlock(code, braceStart);
    if (block && block.length < 6000)
      for (const part of splitTopLevel(block)) {
        const m = part.match(/^(\w+)\s*(?:=\s*([\s\S]+))?$/);
        if (m) defaults[m[1]] = m[2] !== undefined ? parseLiteral(m[2]) : undefined;
      }
  }
  const keys = new Set([...Object.keys(types), ...Object.keys(defaults)]);
  for (const k of keys) {
    if (["children", "className", "style", "ref", "key"].includes(k) || /^on[A-Z]/.test(k)) continue;
    if (types[k] && /=>|Function|ReactNode|JSX\.|CSSProperties/.test(types[k])) continue;
    const c = inferControl(k, defaults[k], types[k]);
    if (c) result.props[k] = c;
  }
  if (Object.keys(result.props).length)
    result.checks.push({ level: "ok", title: `Detected ${Object.keys(result.props).length} configurable props` });
  else result.checks.push({ level: "warn", title: "No configurable props detected", detail: "Add props manually in the mapping step." });

  // Dependencies
  for (const m of code.matchAll(/import\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g)) {
    const spec = m[1];
    if (spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("@/")) {
      result.warnings.push(`Local import "${spec}" is stripped in the sandbox. Inline it for a complete preview.`);
      continue;
    }
    if (spec.startsWith("figma:asset/")) {
      result.assets.push({ ref: spec, status: "unresolved" });
      continue;
    }
    if (spec.endsWith(".css")) continue;
    const pkg = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
    if (!result.dependencies.some((d) => d.name === pkg)) result.dependencies.push({ name: pkg, version: "latest" });
    if (!SANDBOX_PACKAGES.has(spec) && !SANDBOX_PACKAGES.has(pkg))
      result.checks.push({ level: "warn", title: `Package "${spec}" is not available in the sandbox`, detail: "The preview may fail; exports keep the original import." });
  }
  result.tailwind = /className\s*=\s*["'`{][^"'`]*\b(flex|grid|p[xy]?-\d|m[xy]?-\d|text-(xs|sm|lg|xl|\w+-\d{3})|bg-|rounded|gap-\d|w-\d|h-\d)/.test(code);
  if (result.tailwind) result.checks.push({ level: "ok", title: "Tailwind classes detected, so the Tailwind runtime is enabled in sandbox" });
  if (platform === "figma-make" && result.assets.length)
    result.warnings.push(`${result.assets.length} Figma asset reference(s) can't be resolved outside Figma; replace with https image URLs.`);
  scanSecurity(code, result);
  scanAssets(code, result);
  return result;
}

/* ---------------------------------- HTML ---------------------------------- */

export function parseHtml(input: { html: string; css?: string; js?: string }, platform: SourcePlatform): ParsedImport {
  let html = input.html;
  let css = input.css ?? "";
  let js = input.js ?? "";
  const result: ParsedImport = { kind: "html", props: {}, dependencies: [], assets: [], checks: [], warnings: [] };
  // Extract inline <style> / <script> blocks into separate channels.
  html = html.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_, c) => ((css += `\n${c}`), ""));
  html = html.replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, (_, c) => ((js += `\n${c}`), ""));
  const external = [...html.matchAll(/<script[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*<\/script>/gi)].map((m) => m[1]);
  html = html.replace(/<script[^>]*\bsrc=["'][^"']+["'][^>]*>\s*<\/script>/gi, "");
  html = html.replace(/<link[^>]*>/gi, "");
  html = html.replace(/<\/?(html|head|body)[^>]*>/gi, "").replace(/<!doctype[^>]*>/gi, "").replace(/<meta[^>]*>/gi, "").replace(/<title>[\s\S]*?<\/title>/gi, "");
  result.html = html.trim();
  result.css = css.trim();
  result.js = js.trim();
  result.tailwind = external.some((s) => s.includes("tailwindcss")) || /class=["'][^"']*\b(flex|grid|p-\d|text-\w+-\d{3}|bg-\w+-\d{3}|rounded)/.test(html);
  for (const s of external.filter((s) => !s.includes("tailwindcss")))
    result.checks.push({ level: "warn", title: "External script removed", detail: `${s}: external scripts are not allowed in the sandbox.` });

  // CSS custom properties become props: `--primary-color: #fff` → primaryColor
  for (const m of css.matchAll(/--([a-z0-9-]+)\s*:\s*([^;}{]+)/gi)) {
    const key = m[1].replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
    if (!/^[a-zA-Z_]\w*$/.test(key) || result.props[key]) continue;
    const val = m[2].trim();
    const num = val.match(/^(-?\d*\.?\d+)(px|rem|em|s|ms|deg|%)?$/);
    if (isColor(val)) result.props[key] = { type: "color", label: titleCase(key), default: val };
    else if (num) {
      const d = Number(num[1]);
      result.props[key] = { type: "slider", label: titleCase(key), min: 0, max: Math.max(10, Math.ceil(Math.abs(d) * 3)), step: Number.isInteger(d) ? 1 : 0.01, unit: num[2], default: d };
    } else result.props[key] = { type: "text", label: titleCase(key), default: val.replace(/^['"]|['"]$/g, "") };
  }
  // Numeric CSS vars need their unit at runtime: rewrite `var(--x)` consumers is not
  // possible statically, so units are re-applied by the bridge via the control's unit.
  const n = Object.keys(result.props).length;
  result.checks.push(
    n
      ? { level: "ok", title: `Mapped ${n} CSS custom properties to controls` }
      : { level: "warn", title: "No CSS custom properties found", detail: "Declare variables like `:root { --primary-color: #a259ff }` to make them configurable." },
  );
  scanSecurity(`${html}\n${js}`, result);
  scanAssets(`${html}\n${css}`, result);
  if (platform === "figma-make") result.warnings.push("Figma Make HTML mapped via CSS variables; original files are preserved.");
  return result;
}

/* -------------------------------- Security -------------------------------- */

function scanSecurity(code: string, result: ParsedImport) {
  if (code.length > MAX_SOURCE_BYTES) result.checks.push({ level: "block", title: "Source too large", detail: `Limit is ${MAX_SOURCE_BYTES / 1000}KB.` });
  const rules: [RegExp, string, string][] = [
    [/\b(fetch|XMLHttpRequest|WebSocket|EventSource|navigator\.sendBeacon)\b/, "Network access", "Blocked by the sandbox Content-Security-Policy."],
    [/\b(eval|new\s+Function)\s*\(/, "Dynamic code evaluation", "Runs only inside the isolated sandbox."],
    [/\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/, "Storage access", "Storage APIs are unavailable in the sandbox's opaque origin."],
    [/\b(window\.(parent|top|opener)|parent\.postMessage)\b/, "Parent frame access", "Cross-frame access is blocked; only one-way prop messages are accepted."],
    [/<iframe|<object|<embed/i, "Nested frames/plugins", "Blocked by the sandbox policy."],
    [/\bon\w+\s*=\s*["']/i, "Inline event handlers", "Allowed inside the sandbox only."],
  ];
  let any = false;
  for (const [re, title, detail] of rules)
    if (re.test(code)) {
      any = true;
      result.checks.push({ level: "warn", title, detail });
    }
  if (!any) result.checks.push({ level: "ok", title: "No risky APIs detected" });
  result.checks.push({ level: "ok", title: "Executes in isolated sandbox", detail: "iframe sandbox=allow-scripts, opaque origin, strict CSP, no network." });
}

function scanAssets(code: string, result: ParsedImport) {
  for (const m of code.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']|url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
    const ref = (m[1] ?? m[2]).trim();
    if (!ref || ref.startsWith("#") || ref.startsWith("data:image/")) continue;
    if (result.assets.some((a) => a.ref === ref)) continue;
    if (ref.startsWith("figma:asset/")) result.assets.push({ ref, status: "unresolved" });
    else if (/^https:\/\//i.test(ref)) result.assets.push({ ref, status: "ok" });
    else result.assets.push({ ref, status: "blocked" });
  }
  const blocked = result.assets.filter((a) => a.status === "blocked").length;
  if (blocked) result.checks.push({ level: "warn", title: `${blocked} asset URL(s) are not https and will not load` });
}

/* --------------------------------- Builder --------------------------------- */

export type ImportMeta = {
  name: string;
  description: string;
  category: CategoryId;
  tags: string[];
  platform: SourcePlatform;
  previewBackground: string;
  previewWidth: number;
  previewHeight: number;
};

export function buildDefinition(parsed: ParsedImport, meta: ImportMeta, originalFiles: { filename: string; code: string }[]): ComponentDefinition {
  const id = `${slugify(meta.name)}-${Math.random().toString(36).slice(2, 6)}`;
  const common = {
    schemaVersion: SCHEMA_VERSION,
    id,
    name: meta.name,
    version: "1.0.0",
    category: meta.category,
    description: meta.description,
    tags: meta.tags,
    preview: { width: meta.previewWidth, height: meta.previewHeight, background: meta.previewBackground, padding: 24 },
    props: parsed.props,
    dependencies: parsed.dependencies,
    createdAt: new Date().toISOString(),
    popularity: 0,
    originalSource: originalFiles
      .filter((f) => f.code.trim())
      .map((f) => ({ filename: f.filename, code: f.code, language: langFor(f.filename) })),
  };
  if (parsed.kind === "json" && parsed.definition) {
    return ComponentDefinition.parse({
      ...parsed.definition,
      id: parsed.definition.id.startsWith("user-") ? parsed.definition.id : `${parsed.definition.id}-${id.slice(-4)}`,
      name: meta.name,
      description: meta.description,
      category: meta.category,
      tags: meta.tags,
      props: parsed.props,
      preview: common.preview,
      source: { ...parsed.definition.source, platform: meta.platform },
      createdAt: common.createdAt,
      originalSource: common.originalSource,
    });
  }
  if (parsed.kind === "react") {
    return ComponentDefinition.parse({
      ...common,
      source: { type: "sandbox", platform: meta.platform },
      export: { formats: ["json", "react", "zip"] },
      render: { kind: "sandbox", runtime: "react", html: "", css: parsed.css ?? "", js: parsed.js ?? "", tailwind: Boolean(parsed.tailwind) },
    });
  }
  return ComponentDefinition.parse({
    ...common,
    source: { type: "sandbox", platform: meta.platform },
    export: { formats: ["json", "html", "zip"] },
    render: { kind: "sandbox", runtime: "html", html: parsed.html ?? "", css: parsed.css ?? "", js: parsed.js ?? "", tailwind: Boolean(parsed.tailwind) },
  });
}

function langFor(filename: string): "tsx" | "jsx" | "html" | "css" | "js" | "json" | "text" {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext === "tsx" || ext === "ts") return "tsx";
  if (ext === "jsx") return "jsx";
  if (ext === "html" || ext === "htm") return "html";
  if (ext === "css") return "css";
  if (ext === "js" || ext === "mjs") return "js";
  if (ext === "json") return "json";
  return "text";
}
