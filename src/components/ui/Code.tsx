"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "@/lib/store";
import { cn } from ".";

const CodeMirror = dynamic(() => import("@uiw/react-codemirror"), {
  ssr: false,
  loading: () => <div className="h-full min-h-24 animate-pulse bg-white/[.02]" />,
});

export type Lang = "tsx" | "json" | "html" | "css" | "js" | "bash" | "md" | "jsx" | "text";

function useExtensions(lang: Lang) {
  const [ext, setExt] = useState<unknown[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let e: unknown[] = [];
      if (lang === "json") e = [(await import("@codemirror/lang-json")).json()];
      else if (lang === "html") e = [(await import("@codemirror/lang-html")).html()];
      else if (lang === "css") e = [(await import("@codemirror/lang-css")).css()];
      else if (lang === "tsx" || lang === "jsx" || lang === "js") e = [(await import("@codemirror/lang-javascript")).javascript({ jsx: true, typescript: lang === "tsx" })];
      const { EditorView } = await import("@codemirror/view");
      e.push(EditorView.lineWrapping);
      if (!cancelled) setExt(e);
    })();
    return () => {
      cancelled = true;
    };
  }, [lang]);
  return ext;
}

export async function copyText(text: string, label = "Copied to clipboard") {
  try {
    await navigator.clipboard.writeText(text);
    toast(label, { tone: "success" });
  } catch {
    toast("Clipboard unavailable", { tone: "error", description: "Select the code and copy it manually." });
  }
}

export function CopyButton({ text, label = "Copy", toastLabel, className }: { text: string; label?: string; toastLabel?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={async () => {
        await copyText(text, toastLabel);
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
      className={cn("inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-panel-2 px-2 text-xs text-muted transition hover:text-fg", className)}
    >
      {done ? <Check size={13} className="text-success" /> : <Copy size={13} />}
      {label}
    </button>
  );
}

export function CodeBlock({ code, lang, filename, maxHeight = 420, className }: { code: string; lang: Lang; filename?: string; maxHeight?: number; className?: string }) {
  const ext = useExtensions(lang);
  return (
    <div className={cn("fa-code overflow-hidden rounded-xl border border-line bg-[#0a0a0e]", className)}>
      <div className="flex items-center justify-between border-b border-line px-3 py-2">
        <span className="truncate font-mono text-xs text-muted">{filename ?? lang}</span>
        <CopyButton text={code} toastLabel={`${filename ?? "Code"} copied`} />
      </div>
      <div style={{ maxHeight }} className="overflow-auto">
        <CodeMirror value={code} theme="dark" extensions={ext as never} editable={false} basicSetup={{ lineNumbers: true, foldGutter: false, highlightActiveLine: false, highlightActiveLineGutter: false }} />
      </div>
    </div>
  );
}

export function CodeEditor({ value, onChange, lang, height = 320, placeholder, ariaLabel }: { value: string; onChange: (v: string) => void; lang: Lang; height?: number; placeholder?: string; ariaLabel?: string }) {
  const ext = useExtensions(lang);
  return (
    <div className="fa-code overflow-hidden rounded-xl border border-line bg-[#0a0a0e] focus-within:border-accent/50" aria-label={ariaLabel}>
      <CodeMirror value={value} onChange={onChange} theme="dark" height={`${height}px`} placeholder={placeholder} extensions={ext as never} basicSetup={{ lineNumbers: true, foldGutter: true }} />
    </div>
  );
}
