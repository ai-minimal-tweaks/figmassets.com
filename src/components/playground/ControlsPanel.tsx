"use client";
import { useState } from "react";
import { ChevronDown, RotateCcw, SlidersHorizontal } from "lucide-react";
import type { ComponentDefinition, PropValue, PropValues } from "@/lib/schema";
import { ControlField } from "./ControlField";
import { Button, cn } from "../ui";

/** Generic, schema-driven control engine: every component gets its UI from its props schema. */
export function ControlsPanel({ def, values, onChange, onReset }: { def: ComponentDefinition; values: PropValues; onChange: (key: string, v: PropValue) => void; onReset: () => void }) {
  const groups = new Map<string, [string, ComponentDefinition["props"][string]][]>();
  for (const entry of Object.entries(def.props)) {
    const g = entry[1].group ?? "Properties";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push(entry);
  }
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const modifiedCount = Object.entries(def.props).filter(([k, c]) => JSON.stringify(values[k]) !== JSON.stringify(c.default)).length;

  if (!Object.keys(def.props).length)
    return (
      <div className="p-6 text-center text-sm text-muted">
        <SlidersHorizontal className="mx-auto mb-2 text-subtle" size={18} />
        This component has no configurable properties.
      </div>
    );

  return (
    <div>
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-panel/95 px-4 py-2.5 backdrop-blur">
        <span className="text-xs text-subtle">
          {Object.keys(def.props).length} properties{modifiedCount ? ` · ${modifiedCount} modified` : ""}
        </span>
        <Button size="sm" variant="ghost" onClick={onReset} disabled={!modifiedCount} className="h-7 px-2 text-xs">
          <RotateCcw size={12} /> Reset
        </Button>
      </div>
      {[...groups.entries()].map(([group, entries]) => (
        <section key={group} className="border-b border-line">
          <button
            onClick={() => setCollapsed((c) => ({ ...c, [group]: !c[group] }))}
            aria-expanded={!collapsed[group]}
            className="flex w-full items-center justify-between px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[.12em] text-subtle hover:text-muted"
          >
            {group}
            <ChevronDown size={13} className={cn("transition-transform", collapsed[group] && "-rotate-90")} />
          </button>
          {!collapsed[group] && (
            <div className="space-y-4 px-4 pb-4">
              {entries.map(([key, control]) => (
                <ControlField
                  key={key}
                  name={key}
                  control={control}
                  value={values[key] ?? (control.default as PropValue)}
                  modified={JSON.stringify(values[key]) !== JSON.stringify(control.default)}
                  onChange={(v) => onChange(key, v)}
                  onReset={() => onChange(key, structuredClone(control.default) as PropValue)}
                />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
