/**
 * Code generators for declarative components: React (TSX), static HTML/CSS
 * and Tailwind. All three walk the same trusted primitive tree.
 */
import type { ComponentDefinition, DeclarativeNode, PropControl, PropValues } from "../schema";
import { evalWhen, interpolate, listItems, resolveStyle, safeSrc, TAGS } from "../declarative/interpolate";
import { escHtml, kebab, pascal, styleToCss } from "./util";

const TOKEN = /\{\{\s*([a-zA-Z_]\w*)(?:\.([a-zA-Z_]\w*))?\s*\}\}/g;

/* ------------------------------- React ------------------------------- */

function tsType(c: PropControl): string {
  switch (c.type) {
    case "slider":
    case "number":
      return "number";
    case "toggle":
      return "boolean";
    case "spacing":
      return "Spacing";
    case "typography":
      return "Typography";
    case "select":
    case "segmented":
      return c.options.map((o) => JSON.stringify(o.value)).join(" | ");
    default:
      return "string";
  }
}

/** Convert "{{width}}px solid {{c}}" into a JS template literal expression. */
function toExpr(raw: string | number | undefined, props: ComponentDefinition["props"]): string {
  if (raw === undefined) return '""';
  if (typeof raw === "number") return String(raw);
  const whole = raw.match(/^\{\{\s*([a-zA-Z_]\w*)(?:\.([a-zA-Z_]\w*))?\s*\}\}$/);
  if (whole) {
    const [, head, tail] = whole;
    if (tail) return `${head}.${tail}`;
    if (props[head]?.type === "spacing") return `sp(${head})`;
    return head;
  }
  if (!raw.includes("{{")) return JSON.stringify(raw);
  const body = raw.replace(/`/g, "\\`").replace(TOKEN, (_, head: string, tail?: string) => {
    if (tail) return `\${${head}.${tail}}`;
    if (props[head]?.type === "spacing") return `\${sp(${head})}`;
    return `\${${head}}`;
  });
  return "`" + body + "`";
}

function styleExpr(style: DeclarativeNode["style"], props: ComponentDefinition["props"]) {
  if (!style) return "{}";
  return `{ ${Object.entries(style)
    .map(([k, v]) => `${/^[a-zA-Z]+$/.test(k) ? k : JSON.stringify(k)}: ${toExpr(v, props)}`)
    .join(", ")} }`;
}

function whenExpr(when: string): string {
  const neg = when.trim().startsWith("!");
  const m = when.match(/\{\{\s*([\w.]+)\s*\}\}/);
  return `${neg ? "!" : ""}${m ? m[1] : "true"}`;
}

function jsxNode(node: DeclarativeNode, props: ComponentDefinition["props"], depth: number): string {
  const pad = "  ".repeat(depth);
  const tag = TAGS[node.type];
  const style = styleExpr(node.style, props);
  let el: string;
  if (node.type === "list") {
    el = `${pad}<ul style={${style}}>
${pad}  {${toExpr(node.items, props)}.split("\\n").filter(Boolean).map((item, i) => (
${pad}    <li key={i} style={${styleExpr(node.itemStyle, props)}}>${node.marker ? `<span style={${styleExpr(node.markerStyle, props)}}>${node.marker}</span>` : ""}{item}</li>
${pad}  ))}
${pad}</ul>`;
  } else if (node.type === "image") {
    el = `${pad}<img src={${toExpr(node.src, props)}} alt={${toExpr(node.alt, props)}} style={${style}} />`;
  } else if (node.type === "input") {
    el = `${pad}<input placeholder={${toExpr(node.placeholder, props)}} style={${style}} />`;
  } else if (node.type === "divider") {
    el = `${pad}<hr style={${style}} />`;
  } else {
    const useHover = Boolean(node.hoverStyle);
    const open = useHover
      ? `<Hover as="${tag}" style={${style}} hoverStyle={${styleExpr(node.hoverStyle, props)}}${node.type === "button" ? ' type="button"' : ""}>`
      : `<${tag} style={${style}}${node.type === "button" ? ' type="button"' : ""}>`;
    const close = useHover ? "</Hover>" : `</${tag}>`;
    const inner: string[] = [];
    if (node.text !== undefined) inner.push(`${pad}  {${toExpr(node.text, props)}}`);
    node.children?.forEach((c) => inner.push(jsxNode(c, props, depth + 1)));
    el = `${pad}${open}\n${inner.join("\n")}\n${pad}${close}`;
  }
  if (node.when) return `${pad}{${whenExpr(node.when)} && (\n${el.replace(/^/gm, "  ")}\n${pad})}`;
  return el;
}

function treeUses(node: DeclarativeNode, pred: (n: DeclarativeNode) => boolean): boolean {
  return pred(node) || Boolean(node.children?.some((c) => treeUses(c, pred)));
}

export function declarativeToReact(def: ComponentDefinition, values: PropValues): string {
  if (def.render.kind !== "declarative") throw new Error("Not a declarative component");
  const tree = def.render.tree;
  const name = pascal(def.name);
  const entries = Object.entries(def.props);
  const usesSpacing = entries.some(([, c]) => c.type === "spacing");
  const usesTypo = entries.some(([, c]) => c.type === "typography");
  const usesHover = treeUses(tree, (n) => Boolean(n.hoverStyle));
  const lines: string[] = [];
  lines.push(`"use client";`);
  lines.push(usesHover ? `import { useState, type CSSProperties, type ElementType, type ReactNode } from "react";` : `import type { CSSProperties } from "react";`);
  lines.push("");
  if (usesSpacing) lines.push(`type Spacing = { top: number; right: number; bottom: number; left: number };`);
  if (usesTypo) lines.push(`type Typography = { family: string; size: number; weight: number; tracking: number; lineHeight: number };`);
  lines.push("");
  lines.push(`export type ${name}Props = {`);
  for (const [k, c] of entries) lines.push(`  ${k}?: ${tsType(c)};`);
  lines.push(`};`);
  lines.push("");
  if (usesSpacing) {
    lines.push(`const sp = (s: Spacing) => \`\${s.top}px \${s.right}px \${s.bottom}px \${s.left}px\`;`);
    lines.push("");
  }
  if (usesHover) {
    lines.push(`function Hover({ as: Tag, style, hoverStyle, children, ...rest }: { as: ElementType; style: CSSProperties; hoverStyle: CSSProperties; children?: ReactNode; type?: string }) {
  const [hover, setHover] = useState(false);
  return (
    <Tag {...rest} style={hover ? { ...style, ...hoverStyle } : style} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      {children}
    </Tag>
  );
}
`);
  }
  lines.push(`/** ${def.description} */`);
  lines.push(`export default function ${name}({`);
  for (const [k] of entries) lines.push(`  ${k} = ${JSON.stringify(values[k])},`);
  lines.push(`}: ${name}Props) {`);
  lines.push(`  return (`);
  lines.push(jsxNode(tree, def.props, 2));
  lines.push(`  );`);
  lines.push(`}`);
  // CSSProperties import is used only when hover helper exists; keep TS happy otherwise
  let out = lines.join("\n") + "\n";
  if (!usesHover) out = out.replace(`import type { CSSProperties } from "react";\n`, "");
  return out;
}

/* -------------------------------- HTML -------------------------------- */

export function declarativeToHtml(def: ComponentDefinition, values: PropValues): { body: string; css: string } {
  if (def.render.kind !== "declarative") throw new Error("Not a declarative component");
  const rules: string[] = [];
  let counter = 0;
  const walk = (node: DeclarativeNode, depth: number): string => {
    if (!evalWhen(node.when, values)) return "";
    const pad = "  ".repeat(depth);
    const style = styleToCss(resolveStyle(node.style, values));
    let cls = "";
    if (node.hoverStyle) {
      cls = `fa-h${counter++}`;
      const hs = resolveStyle(node.hoverStyle, values);
      rules.push(`.${cls}:hover{${Object.entries(hs).map(([k, v]) => `${kebab(k)}:${v} !important`).join(";")}}`);
    }
    const attrs = `${cls ? ` class="${cls}"` : ""}${style ? ` style="${escHtml(style)}"` : ""}`;
    const tag = TAGS[node.type];
    switch (node.type) {
      case "image": {
        const src = safeSrc(interpolate(node.src, values)) ?? "";
        return `${pad}<img src="${escHtml(src)}" alt="${escHtml(interpolate(node.alt, values))}"${attrs} />`;
      }
      case "input":
        return `${pad}<input placeholder="${escHtml(interpolate(node.placeholder, values))}"${attrs} />`;
      case "divider":
        return `${pad}<hr${attrs} />`;
      case "list": {
        const is = styleToCss(resolveStyle(node.itemStyle, values));
        const ms = styleToCss(resolveStyle(node.markerStyle, values));
        const items = listItems(node.items, values)
          .map((i) => `${pad}  <li style="${escHtml(is)}">${node.marker ? `<span style="${escHtml(ms)}">${escHtml(node.marker)}</span>` : ""}${escHtml(i)}</li>`)
          .join("\n");
        return `${pad}<ul${attrs}>\n${items}\n${pad}</ul>`;
      }
      default: {
        const text = node.text !== undefined ? `${pad}  ${escHtml(interpolate(node.text, values))}\n` : "";
        const kids = (node.children ?? []).map((c) => walk(c, depth + 1)).filter(Boolean).join("\n");
        return `${pad}<${tag}${node.type === "button" ? ' type="button"' : ""}${attrs}>\n${text}${kids ? kids + "\n" : ""}${pad}</${tag}>`;
      }
    }
  };
  const body = walk(def.render.tree, 1);
  return { body, css: rules.join("\n") };
}

/* ------------------------------ Tailwind ------------------------------ */

const twEsc = (v: string) => v.trim().replace(/_/g, "\\_").replace(/\s+/g, "_");

const KEYWORDS: Record<string, Record<string, string>> = {
  display: { flex: "flex", grid: "grid", block: "block", "inline-flex": "inline-flex", "inline-block": "inline-block", none: "hidden" },
  flexDirection: { column: "flex-col", row: "flex-row" },
  alignItems: { center: "items-center", "flex-start": "items-start", start: "items-start", "flex-end": "items-end", end: "items-end", baseline: "items-baseline", stretch: "items-stretch" },
  justifyContent: { center: "justify-center", "space-between": "justify-between", "flex-start": "justify-start", start: "justify-start", "flex-end": "justify-end", end: "justify-end" },
  textAlign: { center: "text-center", left: "text-left", start: "text-start", right: "text-right" },
  flexWrap: { wrap: "flex-wrap", nowrap: "flex-nowrap" },
  textTransform: { uppercase: "uppercase", lowercase: "lowercase", capitalize: "capitalize" },
  boxSizing: { "border-box": "box-border" },
  objectFit: { cover: "object-cover", contain: "object-contain" },
  listStyle: { none: "list-none" },
  cursor: { pointer: "cursor-pointer" },
  alignSelf: { "flex-start": "self-start", center: "self-center", "flex-end": "self-end" },
};

const PREFIX: Record<string, string> = {
  width: "w",
  height: "h",
  maxWidth: "max-w",
  minWidth: "min-w",
  minHeight: "min-h",
  padding: "p",
  paddingLeft: "pl",
  paddingTop: "pt",
  margin: "m",
  marginTop: "mt",
  marginRight: "mr",
  marginBottom: "mb",
  gap: "gap",
  borderRadius: "rounded",
  fontWeight: "font",
  lineHeight: "leading",
  letterSpacing: "tracking",
  opacity: "opacity",
  flex: "flex",
};

function styleToTw(style: Record<string, string | number>, variant = ""): string[] {
  const out: string[] = [];
  for (const [k, raw] of Object.entries(style)) {
    const v = String(raw);
    const kw = KEYWORDS[k]?.[v];
    if (kw) {
      out.push(variant + kw);
      continue;
    }
    if (k === "color" && !v.includes(" ")) out.push(`${variant}text-[${twEsc(v)}]`);
    else if (k === "fontSize") out.push(`${variant}text-[length:${twEsc(v)}]`);
    else if (k === "background" && /^#[0-9a-f]{3,8}$/i.test(v)) out.push(`${variant}bg-[${v}]`);
    else if (PREFIX[k]) out.push(`${variant}${PREFIX[k]}-[${twEsc(v)}]`);
    else out.push(`${variant}[${kebab(k)}:${twEsc(v)}]`);
  }
  return out;
}

export function declarativeToTailwind(def: ComponentDefinition, values: PropValues): { jsx: string; html: string } {
  if (def.render.kind !== "declarative") throw new Error("Not a declarative component");
  const name = pascal(def.name);
  const walk = (node: DeclarativeNode, depth: number, mode: "jsx" | "html"): string => {
    if (!evalWhen(node.when, values)) return "";
    const pad = "  ".repeat(depth);
    const attr = mode === "jsx" ? "className" : "class";
    const classes = [
      ...styleToTw(resolveStyle(node.style, values)),
      ...(node.hoverStyle ? styleToTw(resolveStyle(node.hoverStyle, values), "hover:") : []),
    ].join(" ");
    const tag = TAGS[node.type];
    const c = classes ? ` ${attr}="${escHtml(classes)}"` : "";
    const self = mode === "jsx" ? " />" : " />";
    switch (node.type) {
      case "image":
        return `${pad}<img src="${escHtml(safeSrc(interpolate(node.src, values)) ?? "")}" alt="${escHtml(interpolate(node.alt, values))}"${c}${self}`;
      case "input":
        return `${pad}<input placeholder="${escHtml(interpolate(node.placeholder, values))}"${c}${self}`;
      case "divider":
        return `${pad}<hr${c}${self}`;
      case "list": {
        const ic = styleToTw(resolveStyle(node.itemStyle, values)).join(" ");
        const mc = styleToTw(resolveStyle(node.markerStyle, values)).join(" ");
        return `${pad}<ul${c}>\n${listItems(node.items, values)
          .map((i) => `${pad}  <li ${attr}="${escHtml(ic)}">${node.marker ? `<span ${attr}="${escHtml(mc)}">${escHtml(node.marker)}</span>` : ""}${escHtml(i)}</li>`)
          .join("\n")}\n${pad}</ul>`;
      }
      default: {
        const text = node.text !== undefined ? `${pad}  ${escHtml(interpolate(node.text, values))}\n` : "";
        const kids = (node.children ?? []).map((ch) => walk(ch, depth + 1, mode)).filter(Boolean).join("\n");
        return `${pad}<${tag}${node.type === "button" ? ' type="button"' : ""}${c}>\n${text}${kids ? kids + "\n" : ""}${pad}</${tag}>`;
      }
    }
  };
  const jsx = `export default function ${name}() {\n  return (\n${walk(def.render.tree, 2, "jsx")}\n  );\n}\n`;
  const html = walk(def.render.tree, 0, "html") + "\n";
  return { jsx, html };
}
