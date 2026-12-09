"use client";
import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, Clock, Flame, Sparkles } from "lucide-react";
import { useComponents } from "@/lib/registry";
import { useStore } from "@/lib/store";
import { CATEGORIES, SOURCE_LABELS, getDefaults } from "@/lib/schema";
import { ComponentCard, LiveThumbnail } from "./ComponentCard";
import { SectionHeader } from "../ui";

export function ExplorePage() {
  const all = useComponents();
  const recent = useStore((s) => s.recent);
  const trending = useMemo(() => [...all].sort((a, b) => b.popularity - a.popularity).slice(0, 6), [all]);
  const newest = useMemo(() => [...all].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, 3), [all]);
  const recentDefs = useMemo(() => recent.slice(0, 3).map((r) => all.find((d) => d.id === r.id)).filter((d) => d !== undefined), [recent, all]);
  const byCategory = useMemo(
    () =>
      CATEGORIES.map((c) => {
        const items = all.filter((d) => d.category === c.id).sort((a, b) => b.popularity - a.popularity);
        return { ...c, items, hero: items[0] };
      }).filter((c) => c.items.length),
    [all],
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-20 px-4 py-10 md:px-6">
      <header className="relative overflow-hidden rounded-3xl border border-line bg-panel px-6 py-12 md:px-12">
        <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-accent/25 blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-accent-2/20 blur-[100px]" />
        <p className="relative text-xs font-medium uppercase tracking-[.16em] text-accent">Explore</p>
        <h1 className="relative mt-3 max-w-2xl text-4xl font-semibold tracking-tight md:text-5xl">Find the motion your interface is missing.</h1>
        <p className="relative mt-4 max-w-xl text-muted">Curated picks, the newest drops and every category — each with a live playground and one-click export.</p>
        <div className="relative mt-6 flex flex-wrap gap-2">
          {Object.entries(SOURCE_LABELS).map(([k, v]) => (
            <Link key={k} href={`/components?source=${k}`} className="rounded-full border border-line bg-white/[.03] px-3 py-1 text-xs text-muted transition hover:border-line-strong hover:text-fg">
              {v}
            </Link>
          ))}
        </div>
      </header>

      {recentDefs.length > 0 && (
        <section>
          <SectionHeader eyebrow="Pick up where you left off" title="Recently viewed" action={<Link href="/saved#recent" className="text-sm text-muted hover:text-fg">History <ArrowRight size={13} className="inline" /></Link>} />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {recentDefs.map((d, i) => <ComponentCard key={d.id} def={d} index={i} />)}
          </div>
        </section>
      )}

      <section>
        <SectionHeader eyebrow="Trending" title={<><Flame size={22} className="mr-2 inline text-brand-orange" />Most loved this month</>} action={<Link href="/components?sort=popular" className="text-sm text-muted hover:text-fg">View all <ArrowRight size={13} className="inline" /></Link>} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {trending.map((d, i) => <ComponentCard key={d.id} def={d} index={i} />)}
        </div>
      </section>

      <section>
        <SectionHeader eyebrow="Fresh" title="New this week" description="The latest additions to the library." />
        <div className="grid gap-4 lg:grid-cols-3">
          {newest.map((d, i) => (
            <Link key={d.id} href={`/components/${d.id}`} className="group relative overflow-hidden rounded-2xl border border-line">
              <LiveThumbnail def={d} values={getDefaults(d)} className="aspect-[4/3] w-full" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-5">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur"><Sparkles size={10} /> New</span>
                <h3 className="mt-2 text-lg font-semibold">{d.name}</h3>
                <p className="line-clamp-1 text-sm text-white/70">{d.description}</p>
              </div>
              <span className="absolute right-4 top-4 text-[11px] text-white/60"><Clock size={11} className="mr-1 inline" />{d.createdAt}</span>
              <span className="sr-only">Open {d.name}</span>
              <span className="absolute inset-0 transition group-hover:bg-white/[.02]" style={{ animationDelay: `${i * 80}ms` }} />
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionHeader eyebrow="Browse" title="Categories" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {byCategory.map((c) => (
            <Link key={c.id} href={`/components?category=${c.id}`} className="group overflow-hidden rounded-2xl border border-line bg-panel transition hover:-translate-y-0.5 hover:border-line-strong">
              {c.hero && <LiveThumbnail def={c.hero} className="aspect-[16/10] w-full" />}
              <div className="flex items-center justify-between p-4">
                <div>
                  <h3 className="font-semibold tracking-tight">{c.label}</h3>
                  <p className="text-xs text-subtle">{c.items.length} components</p>
                </div>
                <ArrowRight size={15} className="text-subtle transition group-hover:translate-x-0.5 group-hover:text-fg" />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
