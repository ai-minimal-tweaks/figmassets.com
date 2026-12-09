export const escHtml = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const kebab = (s: string) => s.replace(/([A-Z])/g, "-$1").toLowerCase().replace(/^(webkit|moz|ms)-/, "-$1-");

const UNITLESS = new Set(["opacity", "zIndex", "fontWeight", "lineHeight", "flex", "flexGrow", "flexShrink", "order", "zoom"]);

export function styleToCss(style: Record<string, string | number>) {
  return Object.entries(style)
    .map(([k, v]) => `${kebab(k)}:${typeof v === "number" && !UNITLESS.has(k) ? `${v}px` : v}`)
    .join(";");
}

export const pascal = (s: string) =>
  s
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("") || "Component";

export function htmlDocument(title: string, body: string, css = "", js = "", bg = "#0b0b0f") {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escHtml(title)}</title>
<style>
  html, body { margin: 0; min-height: 100%; }
  body { min-height: 100vh; display: grid; place-items: center; background: ${bg}; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
  .fa-stage { width: 100%; min-height: 100vh; display: grid; place-items: center; }
${css}
</style>
</head>
<body>
${body}
${js ? `<script>\n${js}\n</script>` : ""}
</body>
</html>
`;
}
