"use client";
import Link from "next/link";
import { Bookmark, Clock, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { actions, useHydrated, useStore } from "@/lib/store";
import { useComponents } from "@/lib/registry";
import { ComponentCard } from "./ComponentCard";
import { GridSkeleton } from "./Skeletons";
import { Button, EmptyState } from "../ui";

export function SavedPage() {
  const saved = useStore((s) => s.saved);
  const recent = useStore((s) => s.recent);
  const hydrated = useHydrated();
  const all = useComponents();
  const savedDefs = useMemo(() => saved.map((id) => all.find((d) => d.id === id)).filter((d) => d !== undefined), [saved, all]);
  const recentDefs = useMemo(() => recent.map((r) => all.find((d) => d.id === r.id)).filter((d) => d !== undefined), [recent, all]);
  if (!hydrated) return <GridSkeleton />;
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-16 px-4 py-10 md:px-6">
      <section>
        <div className="mb-6">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Saved components</h1>
          <p className="mt-2 text-sm text-muted">Bookmarked components live here. Your playground configuration is remembered for each one.</p>
        </div>
        {savedDefs.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {savedDefs.map((d, i) => (
              <ComponentCard key={d.id} def={d} index={i} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<Bookmark size={20} />} title="Nothing saved yet" description="Tap the bookmark on any component card or playground to save it here." action={<Link href="/components"><Button variant="primary">Browse components</Button></Link>} />
        )}
      </section>
      <section id="recent" className="scroll-mt-24">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Recently viewed</h2>
            <p className="mt-1 text-sm text-muted">The last {recent.length || "few"} playgrounds you opened.</p>
          </div>
          {recentDefs.length > 0 && (
            <Button size="sm" variant="ghost" onClick={actions.clearRecent}>
              <Trash2 size={13} /> Clear
            </Button>
          )}
        </div>
        {recentDefs.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {recentDefs.map((d, i) => (
              <ComponentCard key={d.id} def={d} index={i} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<Clock size={20} />} title="No history" description="Components you open in the playground will appear here." />
        )}
      </section>
    </div>
  );
}
