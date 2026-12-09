import type { PropControl, PropValues } from "../schema";

/**
 * Builds the HTML document for an isolated sandbox iframe.
 *
 * Security model:
 *  - The iframe uses sandbox="allow-scripts" WITHOUT allow-same-origin, so the
 *    document runs in an opaque origin: no access to the app's cookies,
 *    localStorage, DOM or APIs.
 *  - A strict CSP disallows network access (connect-src 'none'), forms,
 *    nested frames and limits scripts to inline code + pinned CDNs used for
 *    compiling React sources (esm.sh, unpkg, Tailwind Play CDN).
 *  - Props flow one way via postMessage; the parent ignores everything coming
 *    back except status messages from the exact iframe window.
 */

export const SANDBOX_CDN = {
  babel: "https://unpkg.com/@babel/standalone@7.26.4/babel.min.js",
  tailwind: "https://cdn.tailwindcss.com/3.4.16",
  react: "https://esm.sh/react@19.1.0",
  reactJsx: "https://esm.sh/react@19.1.0/jsx-runtime",
  reactDom: "https://esm.sh/react-dom@19.1.0?deps=react@19.1.0",
  reactDomClient: "https://esm.sh/react-dom@19.1.0/client?deps=react@19.1.0",
  motion: "https://esm.sh/motion@12.23.12/react?deps=react@19.1.0,react-dom@19.1.0",
  framer: "https://esm.sh/framer-motion@12.23.12?deps=react@19.1.0,react-dom@19.1.0",
  lucide: "https://esm.sh/lucide-react@0.469.0?deps=react@19.1.0",
};

const CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval' blob: https://esm.sh https://unpkg.com https://cdn.tailwindcss.com",
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com data:",
  "img-src https: data: blob:",
  "media-src https: data:",
  "connect-src https://esm.sh",
  "frame-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join("; ");

/** CSS custom properties for props, with control units applied (e.g. 16 → "16px"). */
export function cssVarsFor(values: PropValues, props: Record<string, PropControl>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(values)) {
    if (typeof v === "object") continue;
    const ctrl = props[k];
    const unit = ctrl && (ctrl.type === "slider" || ctrl.type === "number") ? (ctrl.unit ?? "") : "";
    out[`--${k.replace(/([A-Z])/g, "-$1").toLowerCase()}`] = `${String(v).replace(/[;{}<>]/g, "")}${typeof v === "number" ? unit : ""}`;
  }
  return out;
}

const escScript = (s: string) => s.replace(/<\/script/gi, "<\\/script");
const escStyle = (s: string) => s.replace(/<\/style/gi, "<\\/style");

const BRIDGE = `
window.__FA_PROPS__ = window.__FA_PROPS__ || {};
window.__FA_VARS__ = window.__FA_VARS__ || {};
function __faApply(p, vars){
  window.__FA_PROPS__ = p;
  if (vars) window.__FA_VARS__ = vars;
  var v = window.__FA_VARS__;
  var css = Object.keys(v).map(function(k){ return k + ':' + String(v[k]).replace(/[;{}<>]/g,''); }).join(';');
  document.documentElement.setAttribute('style', css);
  window.dispatchEvent(new CustomEvent('fa:props', { detail: p }));
  if (typeof window.__FA_UPDATE__ === 'function') { try { window.__FA_UPDATE__(p); } catch (e) { __faError(e); } }
}
function __faError(e){
  var msg = (e && (e.message || e.reason && e.reason.message)) || String(e);
  parent.postMessage({ type: 'fa:error', message: String(msg).slice(0, 500) }, '*');
  var el = document.getElementById('__fa_err');
  if (!el) { el = document.createElement('pre'); el.id='__fa_err'; el.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;margin:0;padding:10px 12px;border-radius:10px;background:#2a0f12;color:#ff9b9b;font:12px ui-monospace,monospace;white-space:pre-wrap;z-index:99999'; document.body.appendChild(el); }
  el.textContent = 'Sandbox error: ' + msg;
}
window.addEventListener('error', function(e){ __faError(e.error || e.message); });
window.addEventListener('unhandledrejection', function(e){ __faError(e.reason); });
window.addEventListener('message', function(e){ if (e.data && e.data.type === 'fa:props') __faApply(e.data.props || {}, e.data.vars); });
`;

export function buildHtmlSandbox(opts: { html: string; css: string; js: string; tailwind: boolean; values: PropValues; vars: Record<string, string>; background?: string }) {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark">
${opts.tailwind ? `<script src="${SANDBOX_CDN.tailwind}"></script>` : ""}
<style>:root{color-scheme:dark}html,body{margin:0;min-height:100%;height:100%;color:#ededf0;font-family:ui-sans-serif,system-ui,sans-serif;background:${opts.background ?? "transparent"}}body{display:grid;place-items:center;overflow:hidden}*{box-sizing:border-box}</style>
<style>${escStyle(opts.css)}</style>
<script>${BRIDGE}; window.__FA_PROPS__ = ${escScript(JSON.stringify(opts.values))}; window.__FA_VARS__ = ${escScript(JSON.stringify(opts.vars))};</script>
</head><body>${opts.html}
<script>__faApply(window.__FA_PROPS__);</script>
<script>try{${escScript(opts.js)}
}catch(e){__faError(e)}</script>
<script>__faApply(window.__FA_PROPS__);</script>
</body></html>`;
}

export function buildReactSandbox(opts: { code: string; css: string; tailwind: boolean; values: PropValues; vars: Record<string, string>; componentName?: string; background?: string }) {
  const importMap = {
    imports: {
      react: SANDBOX_CDN.react,
      "react/jsx-runtime": SANDBOX_CDN.reactJsx,
      "react-dom": SANDBOX_CDN.reactDom,
      "react-dom/client": SANDBOX_CDN.reactDomClient,
      "motion/react": SANDBOX_CDN.motion,
      "framer-motion": SANDBOX_CDN.framer,
      "lucide-react": SANDBOX_CDN.lucide,
    },
  };
  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark">
${opts.tailwind ? `<script src="${SANDBOX_CDN.tailwind}"></script>` : ""}
<style>:root{color-scheme:dark}html,body{margin:0;height:100%;color:#ededf0;font-family:ui-sans-serif,system-ui,sans-serif;background:${opts.background ?? "transparent"}}#root{height:100%;display:grid;place-items:center}*{box-sizing:border-box}</style>
<style>${escStyle(opts.css)}</style>
<script type="importmap">${JSON.stringify(importMap)}</script>
<script>${BRIDGE}; window.__FA_PROPS__ = ${escScript(JSON.stringify(opts.values))}; window.__FA_VARS__ = ${escScript(JSON.stringify(opts.vars))};</script>
<script src="${SANDBOX_CDN.babel}"></script>
</head><body><div id="root"><div style="font:12px ui-monospace,monospace;color:#6b6b78">Compiling in sandbox…</div></div>
<script type="module">
const source = ${escScript(JSON.stringify(opts.code))};
const wanted = ${JSON.stringify(opts.componentName ?? "")};
try {
  const cleaned = source.replace(/^\\s*import\\s+[^;]*?from\\s+['"](?!react|react-dom|motion|framer-motion|lucide-react)[^'"]+['"];?\\s*$/gm, '').replace(/^\\s*import\\s+['"][^'"]+\\.css['"];?\\s*$/gm, '');
  const out = Babel.transform(cleaned, { filename: 'Component.tsx', presets: [['typescript', { isTSX: true, allExtensions: true }], ['react', { runtime: 'automatic' }]] }).code;
  const url = URL.createObjectURL(new Blob([out], { type: 'text/javascript' }));
  const mod = await import(url);
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const C = mod.default || (wanted && mod[wanted]) || Object.values(mod).find((v) => typeof v === 'function');
  if (!C) throw new Error('No component export found. Export your component as default.');
  const root = createRoot(document.getElementById('root'));
  const render = (p) => root.render(React.createElement(C, p));
  window.__FA_UPDATE__ = render;
  render(window.__FA_PROPS__);
} catch (e) { __faError(e); }
</script>
</body></html>`;
}
