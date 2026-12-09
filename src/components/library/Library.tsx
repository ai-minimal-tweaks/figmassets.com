"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Search, SearchX, X } from "lucide-react";
import { useComponents } from "@/lib/registry";
import { CATEGORIES, SOURCE_LABELS, type ComponentDefinition, type SourcePlatform } from "@/lib/schema";
import { ComponentCard, HUE } from "./ComponentCard";
import { Button, cn, EmptyState } from "../ui";

type Sort = "popular" | "newest" | "name";

const selectCls =
  "h-9 cursor-pointer rounded-md border border-fig-border bg-fig-panel px-2.5 text-[13px] text-fg outline-none transition-colors hover:border-white/30 focus:border-[#1ABCFE]";

/** A Figma-style section: a labelled region on the canvas grouping related frames. */
function CanvasSection({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="relative rounded-xl border border-fig-border bg-white/[.025] px-4 pb-8 pt-12 md:px-6">
      <div className="absolute left-0 top-0 flex -translate-y-1/2 items-center gap-2 rounded-md border border-fig-border bg-fig-panel px-2.5 py-1 text-[12px] font-medium text-fg">
        {title}
        <span className="font-mono text-[11px] text-subtle">{count}</span>
      </div>
      <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
    </section>
  );
}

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
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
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

  // With no search and every category shown, group frames into sections per category.
  const grouped = !q.trim() && category === "all";
  const sections = useMemo(() => {
    if (!grouped) return [];
    return CATEGORIES.map((c) => ({ ...c, items: results.filter((d) => d.category === c.id) })).filter((s) => s.items.length);
  }, [grouped, results]);

  const filtersActive = q || category !== "all" || source !== "all" || kind !== "all";
  const clear = () => {
    setQ("");
    router.replace("/components", { scroll: false });
  };
  const activeLabel = category === "all" ? "All components" : (CATEGORIES.find((c) => c.id === category)?.label ?? category);

  const renderCards = (items: ComponentDefinition[]) => items.map((d, i) => <ComponentCard key={d.id} def={d} index={i} />);

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Layers panel */}
      <aside className="hidden w-[248px] shrink-0 border-r border-fig-border bg-fig-panel lg:block">
        <div className="sticky top-14 max-h-[calc(100dvh-56px)] overflow-y-auto py-4">
          <p className="px-4 pb-2 text-[11px] font-semibold uppercase tracking-[.12em] text-subtle">Pages</p>
          <nav aria-label="Categories">
            {[{ id: "all", label: "All components" }, ...CATEGORIES].map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setParam("category", c.id)}
                  aria-current={active}
                  className={cn("flex w-full items-center gap-2.5 px-4 py-[7px] text-left text-[13px] transition-colors", active ? "text-white" : "text-muted hover:bg-white/[.05] hover:text-fg")}
                  style={active ? { background: `${HUE.select}33`, boxShadow: `inset 2px 0 0 ${HUE.select}` } : undefined}
                >
                  <span className="font-mono text-[13px] text-subtle" aria-hidden>
                    #
                  </span>
                  <span className="flex-1 truncate">{c.label}</span>
                  <span className="font-mono text-[11px] text-subtle">{counts[c.id] ?? 0}</span>
                </button>
              );
            })}
          </nav>
          <div className="mt-6 border-t border-fig-border px-4 pt-4 text-[12px] leading-5 text-subtle">
            <p className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rotate-45 rounded-[1px]" style={{ background: HUE.component }} />
              Component
            </p>
            <p className="mt-1.5 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-[2px] border-[1.5px]" style={{ borderColor: HUE.select }} />
              Selected on hover
            </p>
            <p className="mt-1.5 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: HUE.export }} />
              Export formats
            </p>
          </div>
        </div>
      </aside>

      {/* Canvas */}
      <div className="bg-figma-canvas min-w-0 flex-1">
        <div className="sticky top-14 z-30 border-b border-fig-border bg-fig-panel/95 backdrop-blur">
          <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 md:px-6">
            <div className="relative min-w-[200px] flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by name, tag or effect"
                aria-label="Search components"
                className="h-9 w-full rounded-md border border-fig-border bg-canvas pl-9 pr-8 text-[13px] text-fg outline-none placeholder:text-subtle focus:border-[#1ABCFE]"
              />
              {q && (
                <button aria-label="Clear search" onClick={() => setQ("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-subtle hover:text-fg">
                  <X size={14} />
                </button>
              )}
            </div>
            <select aria-label="Category" className={cn(selectCls, "lg:hidden")} value={category} onChange={(e) => setParam("category", e.target.value)}>
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} ({counts[c.id] ?? 0})
                </option>
              ))}
            </select>
            <select aria-label="Source platform" className={selectCls} value={source} onChange={(e) => setParam("source", e.target.value)}>
              <option value="all">All sources</option>
              {Object.entries(SOURCE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select aria-label="Component type" className={selectCls} value={kind} onChange={(e) => setParam("kind", e.target.value)}>
              <option value="all">All types</option>
              <option value="registered">Code-backed</option>
              <option value="declarative">Declarative</option>
              <option value="sandbox">Sandboxed</option>
            </select>
            <select aria-label="Sort" className={selectCls} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="popular">Most popular</option>
              <option value="newest">Newest</option>
              <option value="name">A to Z</option>
            </select>
          </div>
        </div>

        <div className="px-4 py-8 md:px-8 md:py-10">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">{activeLabel}</h1>
              <p className="mt-2 text-sm text-muted">
                {results.length} live component{results.length === 1 ? "" : "s"}. Hover a frame to play it, click to open the playground.
              </p>
            </div>
            {filtersActive && (
              <button onClick={clear} className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
                Clear filters
              </button>
            )}
          </div>

          {results.length === 0 ? (
            <EmptyState icon={<SearchX size={20} />} title="No components match" description="Try a different search term or clear your filters." action={<Button onClick={clear}>Clear filters</Button>} />
          ) : grouped ? (
            <div className="space-y-14">
              {sections.map((s) => (
                <CanvasSection key={s.id} title={s.label} count={s.items.length}>
                  {renderCards(s.items)}
                </CanvasSection>
              ))}
            </div>
          ) : (
            <CanvasSection title={q.trim() ? `Results for “${q.trim()}”` : activeLabel} count={results.length}>
              {renderCards(results)}
            </CanvasSection>
          )}
        </div>
      </div>
    </div>
  );
}
