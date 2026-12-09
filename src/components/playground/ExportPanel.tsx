"use client";
import { useEffect, useMemo, useState } from "react";
import { Braces, Download, FileArchive, FileCode2 } from "lucide-react";
import type { ComponentDefinition, ExportFormat, PropValues } from "@/lib/schema";
import { availableFormats, downloadBlob, downloadText, exportHtml, exportJson, exportReact, exportTailwind, exportZip, FORMAT_LABEL, type ExportResult } from "@/lib/export";
import { toast } from "@/lib/store";
import { CodeBlock, copyText } from "../ui/Code";
import { Button, cn } from "../ui";

type Tab = Exclude<ExportFormat, "zip">;

export function useExport(def: ComponentDefinition, values: PropValues, format: Tab) {
  const [result, setResult] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        let r: ExportResult;
        if (format === "json") r = { files: [{ filename: `${def.id}.json`, language: "json", code: exportJson(def, values) }] };
        else if (format === "react") r = exportReact(def, values);
        else if (format === "html") r = await exportHtml(def, values);
        else r = exportTailwind(def, values);
        if (!cancelled) {
          setResult(r);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [def, values, format]);
  return { result, error, loading };
}

export function ExportPanel({ def, values }: { def: ComponentDefinition; values: PropValues }) {
  const formats = useMemo(() => availableFormats(def).filter((f): f is Tab => f !== "zip"), [def]);
  const [format, setFormat] = useState<Tab>(formats.includes("react") ? "react" : "json");
  const [fileIdx, setFileIdx] = useState(0);
  const { result, error, loading } = useExport(def, values, format);
  const files = result?.files ?? [];
  const file = files[Math.min(fileIdx, files.length - 1)];
  const canZip = availableFormats(def).includes("zip");

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="grid grid-cols-2 gap-2 border-b border-line p-3">
        <Button size="sm" variant="primary" onClick={() => copyText(exportJson(def, values), "Configuration JSON copied")}>
          <Braces size={14} /> Copy JSON
        </Button>
        <Button
          size="sm"
          disabled={!file}
          onClick={() => file && copyText(file.code, `${file.filename} copied`)}
        >
          <FileCode2 size={14} /> Copy code
        </Button>
        <Button
          size="sm"
          disabled={!file}
          onClick={() => {
            if (!file) return;
            downloadText(file.code, file.filename);
            toast(`Downloaded ${file.filename}`, { tone: "success" });
          }}
        >
          <Download size={14} /> File
        </Button>
        <Button
          size="sm"
          disabled={!canZip}
          onClick={async () => {
            try {
              const blob = await exportZip(def, values);
              downloadBlob(blob, `${def.id}.zip`);
              toast("ZIP package downloaded", { tone: "success", description: `${def.id}.zip` });
            } catch (e) {
              toast("ZIP export failed", { tone: "error", description: (e as Error).message });
            }
          }}
        >
          <FileArchive size={14} /> ZIP
        </Button>
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-line px-3 py-2" role="tablist" aria-label="Export format">
        {formats.map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={format === f}
            onClick={() => {
              setFormat(f);
              setFileIdx(0);
            }}
            className={cn("rounded-md px-2.5 py-1 text-xs font-medium transition", format === f ? "bg-white/[.09] text-fg" : "text-muted hover:text-fg")}
          >
            {FORMAT_LABEL[f]}
          </button>
        ))}
      </div>
      {files.length > 1 && (
        <div className="flex gap-1 overflow-x-auto px-3 pt-2">
          {files.map((f, i) => (
            <button key={f.filename} onClick={() => setFileIdx(i)} className={cn("whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[11px]", i === fileIdx ? "border-accent/40 bg-accent/10 text-fg" : "border-line text-muted hover:text-fg")}>
              {f.filename}
            </button>
          ))}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {error ? (
          <p className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs text-danger">{error}</p>
        ) : file ? (
          <div className={cn("transition-opacity", loading && "opacity-60")}>
            <CodeBlock code={file.code} lang={file.language === "md" ? "text" : file.language} filename={file.filename} maxHeight={2000} />
            {result?.notes?.map((n) => (
              <p key={n} className="mt-2 text-[11px] text-subtle">
                {n}
              </p>
            ))}
          </div>
        ) : (
          <div className="h-40 animate-pulse rounded-xl bg-white/[.03]" />
        )}
      </div>
    </div>
  );
}
