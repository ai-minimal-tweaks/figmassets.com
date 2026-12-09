"use client";
import { useState } from "react";
import { Check, FolderPlus, Plus } from "lucide-react";
import type { PropValues } from "@/lib/schema";
import { actions, toast, useStore } from "@/lib/store";
import { Button, Dialog, Input } from "../ui";

export function AddToCollectionButton({ componentId, values, size = "sm", className }: { componentId: string; values: PropValues; size?: "sm" | "md"; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size={size} onClick={() => setOpen(true)} className={className}>
        <FolderPlus size={14} /> Collect
      </Button>
      <AddToCollectionDialog open={open} onClose={() => setOpen(false)} componentId={componentId} values={values} />
    </>
  );
}

export function AddToCollectionDialog({ open, onClose, componentId, values }: { open: boolean; onClose: () => void; componentId: string; values: PropValues }) {
  const collections = useStore((s) => s.collections);
  const [name, setName] = useState("");
  return (
    <Dialog open={open} onClose={onClose} title="Save to collection">
      <p className="mb-3 text-xs text-muted">Your current configuration is saved with the component, so it reopens exactly as it looks now.</p>
      <ul className="max-h-64 space-y-1 overflow-y-auto">
        {collections.map((c) => {
          const count = c.items.filter((i) => i.componentId === componentId).length;
          return (
            <li key={c.id}>
              <button
                onClick={() => {
                  actions.addToCollection(c.id, componentId, values);
                  toast(`Added to “${c.name}”`, { tone: "success" });
                  onClose();
                }}
                className="flex w-full items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-left text-sm hover:border-line-strong hover:bg-white/[.03]"
              >
                <span className="h-3 w-3 rounded-sm" style={{ background: c.color }} />
                <span className="flex-1 truncate">{c.name}</span>
                <span className="text-xs text-subtle">{c.items.length} items</span>
                {count > 0 && <Check size={14} className="text-success" />}
              </button>
            </li>
          );
        })}
        {!collections.length && <li className="py-4 text-center text-sm text-muted">No collections yet — create your first below.</li>}
      </ul>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const id = actions.createCollection(name.trim());
          actions.addToCollection(id, componentId, values);
          toast(`Created “${name.trim()}”`, { tone: "success", description: "Component added with its configuration." });
          setName("");
          onClose();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New collection name" aria-label="New collection name" />
        <Button type="submit" variant="primary" disabled={!name.trim()}>
          <Plus size={14} /> Create
        </Button>
      </form>
    </Dialog>
  );
}
