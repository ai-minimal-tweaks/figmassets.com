"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { LayoutGrid, Search, SearchX, X } from "lucide-react";
import { useComponents } from "@/lib/registry";
import { CATEGORIES, SOURCE_LABELS, type SourcePlatform } from "@/lib/schema";
import { ComponentCard } from "./ComponentCard";
import { Button, cn, EmptyState, Input, Select } from "../ui";

type Sort = "popular" | "newest" | "name";

export function Library() {
  const params = useSearchParams();
  const router = useRouter();
  const all = useComponents();
  const [q, setQ] = useState(params.get("q") ?? "");
  const category = params.get("category") ?? "all";
  const source = (params.get("source") ?? "all") as SourcePlatform | "all";
  const kind = params.get("kind") ?? "all";
  const [sort, setSort] = useState<Sort>((params.get("sort") as Sort) ?? "popular");

  const setParam = (key: string, value: string) => {
    const p = new URLSearchParams(params.toString());
    if (value === "all" || !value) p.delete(key);
    else p.set(key, value);
    router.replace(`/components${p.toString() ? `?${p}` : ""}`, { scroll: false });
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: all.length };
    all.forEach((d) => (c[d.category] = (c[d.category] ?? 0) + 1));
    return c;
  }, [all]);

  const results = useMemo(() => {
    const s = q.toLowerCase().trim();
    const terms = s.split(/\s+/).filter(Boolean);
    return all
      .filter((d) => category === "all" || d.category === category)
      .filter((d) => source === "all" || d.source.platform === source)
      .filter((d) => kind === "all" || d.render.kind === kind)
      .filter((d) => {
        if (!terms.length) return true;
        const hay = [d.name, d.description, d.category, d.subcategory ?? "", d.source.platform, ...d.tags].join(" ").toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .sort((a, b) =>
        sort === "popular" ? b.popularity - a.popularity : sort === "newest" ? (b.createdAt ?? "").localeCompare(a.createdAt ?? "") : a.name.localeCompare(b.name),
      );
  }, [all, q, category, source, kind, sort]);

  const filtersActive = q || category !== "all" || source !== "all" || kind !== "all";

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 md:px-6 md:py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Components</h1>
          <p className="mt-2 text-sm text-muted">{all.length} live, configurable components. Every one is exportable.</p>
        </div>
      </div>
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <p className="mb-2 hidden text-[11px] font-semibold uppercase tracking-[.14em] text-subtle lg:block">Categories</p>
          <nav className="-mx-1 flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible" aria-label="Categories">
            {[{ id: "all", label: "All components" }, ...CATEGORIES].map((c) => (
              <button
                key={c.id}
                onClick={() => setParam("category", c.id)}
                aria-current={category === c.id}
                className={cn(
                  "flex shrink-0 items-center justify-between gap-3 whitespace-nowrap rounded-lg px-3 py-1.5 text-left text-[13px] transition",
                  category === c.id ? "bg-white/[.07] text-fg" : "text-muted hover:bg-white/[.03] hover:text-fg",
                )}
              >
                {c.label}
                <span className="font-mono text-[11px] text-subtle">{counts[c.id] ?? 0}</span>
              </button>
            ))}
          </nav>
        </aside>
        <div className="min-w-0">
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by name, tag or effect…"
                aria-label="Search components"
                className="h-10 pl-9"
              />
              {q && (
                <button aria-label="Clear search" onClick={() => setQ("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-subtle hover:text-fg">
                  <X size={14} />
                </button>
              )}
            </div>
            <Select
              ariaLabel="Source platform"
              className="h-10 w-auto"
              value={source}
              onChange={(v) => setParam("source", v)}
              options={[{ label: "All sources", value: "all" }, ...Object.entries(SOURCE_LABELS).map(([value, label]) => ({ label, value }))]}
            />
            <Select
              ariaLabel="Component type"
              className="h-10 w-auto"
              value={kind}
              onChange={(v) => setParam("kind", v)}
              options={[
                { label: "All types", value: "all" },
                { label: "Code-backed", value: "registered" },
                { label: "Declarative", value: "declarative" },
                { label: "Sandboxed", value: "sandbox" },
              ]}
            />
            <Select
              ariaLabel="Sort"
              className="h-10 w-auto"
              value={sort}
              onChange={(v) => setSort(v as Sort)}
              options={[
                { label: "Most popular", value: "popular" },
                { label: "Newest", value: "newest" },
                { label: "A → Z", value: "name" },
              ]}
            />
          </div>
          <div className="mb-4 flex items-center justify-between text-xs text-subtle">
            <span>
              <LayoutGrid size={12} className="mr-1.5 inline" />
              {results.length} result{results.length === 1 ? "" : "s"}
            </span>
            {filtersActive && (
              <button
                onClick={() => {
                  setQ("");
                  router.replace("/components", { scroll: false });
                }}
                className="text-muted hover:text-fg"
              >
                Clear filters
              </button>
            )}
          </div>
          {results.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((d, i) => (
                <ComponentCard key={d.id} def={d} index={i} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<SearchX size={20} />}
              title="No components match"
              description="Try a different search term or clear your filters. You can also import your own component."
              action={
                <Button
                  onClick={() => {
                    setQ("");
                    router.replace("/components", { scroll: false });
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
