import type { DeclarativeNode, PropValues, PropValue } from "../schema";

const TOKEN = /\{\{\s*([a-zA-Z_][\w]*(?:\.[a-zA-Z_]\w*)?)\s*\}\}/g;

export function resolvePath(values: PropValues, path: string): unknown {
  const [head, tail] = path.split(".");
  const v = values[head] as unknown;
  if (tail === undefined) return v;
  if (v && typeof v === "object") return (v as Record<string, unknown>)[tail];
  return undefined;
}

export function formatValue(v: unknown): string {
  if (v === undefined || v === null) return "";
  if (typeof v === "object") {
    const o = v as Record<string, number | string>;
    if ("top" in o && "left" in o) return `${o.top}px ${o.right}px ${o.bottom}px ${o.left}px`;
    if ("family" in o && "size" in o) return `${o.weight} ${o.size}px/${o.lineHeight} ${o.family}`;
    return "";
  }
  return String(v);
}

export function interpolate(input: string | number | undefined, values: PropValues): string {
  if (input === undefined) return "";
  if (typeof input === "number") return String(input);
  return input.replace(TOKEN, (_, path: string) => formatValue(resolvePath(values, path)));
}

/** Evaluate a `when` expression such as "{{showBadge}}" or "!{{showBadge}}". */
export function evalWhen(when: string | undefined, values: PropValues): boolean {
  if (!when) return true;
  const negate = when.trim().startsWith("!");
  const m = when.match(/\{\{\s*([\w.]+)\s*\}\}/);
  const v = m ? resolvePath(values, m[1]) : when;
  const truthy = Boolean(v) && v !== "false" && v !== "0";
  return negate ? !truthy : truthy;
}

const FORBIDDEN_VALUE = /(url\s*\(|expression\s*\(|javascript:|@import|<|>|behavior\s*:)/i;
const PROP_NAME = /^(Webkit|Moz|ms)?[a-zA-Z]+$/;

/** Interpolate & sanitise a declarative style object. */
export function resolveStyle(style: DeclarativeNode["style"], values: PropValues): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (!style) return out;
  for (const [k, raw] of Object.entries(style)) {
    if (!PROP_NAME.test(k)) continue;
    const v = typeof raw === "number" ? raw : interpolate(raw, values);
    if (typeof v === "string" && FORBIDDEN_VALUE.test(v)) continue;
    out[k] = v;
  }
  return out;
}

/** Only https URLs and inline raster/svg images are allowed as asset sources. */
export function safeSrc(src: string): string | undefined {
  const s = src.trim();
  if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s;
  if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,[a-z0-9+/=]+$/i.test(s)) return s;
  return undefined;
}

export function listItems(raw: string | undefined, values: PropValues): string[] {
  return interpolate(raw ?? "", values)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

export const TAGS: Record<DeclarativeNode["type"], string> = {
  box: "div",
  stack: "div",
  text: "p",
  heading: "h3",
  button: "button",
  image: "img",
  list: "ul",
  badge: "span",
  input: "input",
  divider: "hr",
};

export type { PropValue };
