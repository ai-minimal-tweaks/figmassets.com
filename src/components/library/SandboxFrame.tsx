"use client";
import { useEffect, useRef, useState } from "react";
import type { PropControl, PropValues } from "@/lib/schema";
import { buildHtmlSandbox, buildReactSandbox, cssVarsFor } from "@/lib/sandbox/srcdoc";

type Props = {
  runtime: "html" | "react";
  html?: string;
  css?: string;
  js?: string;
  tailwind?: boolean;
  componentName?: string;
  values: PropValues;
  controls: Record<string, PropControl>;
  background?: string;
  onError?: (message: string) => void;
  title?: string;
};

/**
 * Renders untrusted imported code in an isolated iframe:
 * sandbox="allow-scripts" (no same-origin), strict CSP, no permissions.
 */
export function SandboxFrame({ runtime, html = "", css = "", js = "", tailwind = false, componentName, values, controls, background, onError, title = "Sandboxed component preview" }: Props) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const build = () =>
    runtime === "react"
      ? buildReactSandbox({ code: js, css, tailwind, values, vars: cssVarsFor(values, controls), componentName, background })
      : buildHtmlSandbox({ html, css, js, tailwind, values, vars: cssVarsFor(values, controls), background });

  // The document is rebuilt only when the code changes; prop changes stream in via postMessage.
  const codeKey = JSON.stringify([runtime, html, css, js, tailwind, componentName, background]);
  const [doc, setDoc] = useState(() => ({ key: codeKey, srcDoc: build() }));
  if (doc.key !== codeKey) {
    setDoc({ key: codeKey, srcDoc: build() });
    setReady(false);
  }
  const srcDoc = doc.srcDoc;

  useEffect(() => {
    if (!ready) return;
    ref.current?.contentWindow?.postMessage({ type: "fa:props", props: values, vars: cssVarsFor(values, controls) }, "*");
  }, [values, controls, ready]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      if (e.data?.type === "fa:error" && typeof e.data.message === "string") onError?.(e.data.message.slice(0, 500));
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [onError]);

  return (
    <iframe
      ref={ref}
      title={title}
      srcDoc={srcDoc}
      sandbox="allow-scripts"
      allow=""
      referrerPolicy="no-referrer"
      loading="lazy"
      onLoad={() => setReady(true)}
      className="h-full w-full border-0"
      style={{ colorScheme: "dark" }}
    />
  );
}
