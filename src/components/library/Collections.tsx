"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Braces, FileArchive, FolderOpen, FolderPlus, GripVertical, Pencil, Play, Plus, Trash2, Upload } from "lucide-react";
import { actions, toast, useHydrated, useStore, type Collection } from "@/lib/store";
import { useComponents } from "@/lib/registry";
import { sanitizeValues } from "@/lib/schema";
import { collectionToJson, collectionToZip, parseCollection } from "@/lib/collections";
import { downloadBlob, downloadText } from "@/lib/export";
import { LiveThumbnail } from "./ComponentCard";
import { GridSkeleton } from "./Skeletons";
import { Button, Dialog, EmptyState, Field, Input, Textarea, cn } from "../ui";
import { copyText } from "../ui/Code";

const SWATCHES = ["#a259ff", "#1abcfe", "#0acf83", "#ff7262", "#f24e1e", "#ffc83d"];

export function CollectionForm({ initial, onSubmit, submitLabel }: { initial?: Partial<Collection>; onSubmit: (v: { name: string; description: string; color: string }) => void; submitLabel: string }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [color, setColor] = useState(initial?.color ?? SWATCHES[0]);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSubmit({ name: name.trim(), description: description.trim(), color });
      }}
    >
      <Field label="Name">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. SaaS Dashboard UI" maxLength={60} required />
      </Field>
      <Field label="Description">
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="What is this collection for?" maxLength={200} />
      </Field>
      <Field label="Colour">
        <div className="flex gap-2">
          {SWATCHES.map((s) => (
            <button type="button" key={s} aria-label={`Colour ${s}`} aria-pressed={color === s} onClick={() => setColor(s)} className={cn("h-7 w-7 rounded-lg border-2 transition", color === s ? "border-white" : "border-transparent")} style={{ background: s }} />
          ))}
        </div>
      </Field>
      <Button type="submit" variant="primary" className="w-full" disabled={!name.trim()}>
        {submitLabel}
      </Button>
    </form>
  );
}

export function CollectionsIndex() {
  const collections = useStore((s) => s.collections);
  const hydrated = useHydrated();
  const all = useComponents();
  const [creating, setCreating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const importCollection = async (file: File) => {
    const parsed = parseCollection(await file.text());
    if (!parsed.ok) return toast("Couldn't import collection", { tone: "error", description: parsed.errors[0] });
    parsed.data.components?.forEach((c) => actions.upsertUserComponent(c));
    const id = actions.createCollection(parsed.data.name, parsed.data.description ?? "");
    const known = new Set([...all.map((c) => c.id), ...(parsed.data.components ?? []).map((c) => c.id)]);
    let skipped = 0;
    parsed.data.items.forEach((i) => (known.has(i.componentId) ? actions.addToCollection(id, i.componentId, i.values as never) : skipped++));
    toast(`Imported “${parsed.data.name}”`, { tone: "success", description: skipped ? `${skipped} unknown component(s) skipped` : undefined });
    router.push(`/collections/${id}`);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-10 md:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Collections</h1>
          <p className="mt-2 text-sm text-muted">Group components — with their exact configurations — into kits you can export together.</p>
        </div>
        <div className="flex gap-2">
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && importCollection(e.target.files[0])} />
          <Button onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> Import
          </Button>
          <Button variant="primary" onClick={() => setCreating(true)}>
            <FolderPlus size={14} /> New collection
          </Button>
        </div>
      </div>
      {!hydrated ? (
        <GridSkeleton count={3} />
      ) : collections.length === 0 ? (
        <EmptyState
          icon={<FolderOpen size={20} />}
          title="No collections yet"
          description="Create a collection like “Landing Page Components” or “AI Interface Components”, then add components from any playground."
          action={
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus size={14} /> Create collection
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {collections.map((c) => {
            const defs = c.items.map((i) => ({ item: i, def: all.find((d) => d.id === i.componentId) })).filter((x) => x.def);
            return (
              <Link key={c.id} href={`/collections/${c.id}`} className="group overflow-hidden rounded-2xl border border-line bg-panel transition hover:-translate-y-0.5 hover:border-line-strong">
                <div className="grid aspect-[16/9] grid-cols-2 grid-rows-2 gap-px bg-line">
                  {[0, 1, 2, 3].map((i) =>
                    defs[i] ? (
                      <LiveThumbnail key={i} def={defs[i].def!} values={sanitizeValues(defs[i].def!, defs[i].item.values)} className="h-full w-full" />
                    ) : (
                      <div key={i} className="bg-bg-elev" />
                    ),
                  )}
                </div>
                <div className="flex items-start gap-3 p-4">
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: c.color }} />
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold tracking-tight">{c.name}</h3>
                    <p className="mt-0.5 line-clamp-1 text-[13px] text-muted">{c.description || "No description"}</p>
                    <p className="mt-2 text-xs text-subtle">{c.items.length} component{c.items.length === 1 ? "" : "s"}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      <Dialog open={creating} onClose={() => setCreating(false)} title="New collection">
        <CollectionForm
          submitLabel="Create collection"
          onSubmit={(v) => {
            const id = actions.createCollection(v.name, v.description, v.color);
            setCreating(false);
            toast(`Created “${v.name}”`, { tone: "success" });
            router.push(`/collections/${id}`);
          }}
        />
      </Dialog>
    </div>
  );
}

export function CollectionDetail({ id }: { id: string }) {
  const collection = useStore((s) => s.collections.find((c) => c.id === id));
  const hydrated = useHydrated();
  const all = useComponents();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  if (!hydrated) return <GridSkeleton count={3} />;
  if (!collection)
    return (
      <div className="mx-auto max-w-xl px-4 py-24">
        <EmptyState icon={<FolderOpen size={20} />} title="Collection not found" description="It may have been deleted." action={<Link href="/collections"><Button variant="primary">All collections</Button></Link>} />
      </div>
    );

  const openItem = (componentId: string, values: Record<string, unknown>) => {
    const def = all.find((d) => d.id === componentId);
    if (!def) return;
    actions.saveConfig(componentId, sanitizeValues(def, values));
    router.push(`/components/${componentId}`);
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-10 md:px-6">
      <title>{`${collection.name} · Collections · Figma Assets`}</title>
      <Link href="/collections" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft size={14} /> Collections
      </Link>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-2.5 h-3 w-3 rounded" style={{ background: collection.color }} />
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{collection.name}</h1>
            <p className="mt-1.5 max-w-xl text-sm text-muted">{collection.description || "No description"}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setEditing(true)}>
            <Pencil size={13} /> Edit
          </Button>
          <Button size="sm" onClick={() => copyText(collectionToJson(collection, all), "Collection JSON copied")}>
            <Braces size={13} /> Copy JSON
          </Button>
          <Button
            size="sm"
            onClick={() => {
              downloadText(collectionToJson(collection, all), `${collection.id}.collection.json`, "application/json");
              toast("Collection JSON downloaded", { tone: "success" });
            }}
          >
            <Braces size={13} /> Download JSON
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={!collection.items.length}
            onClick={async () => {
              try {
                downloadBlob(await collectionToZip(collection, all), `${collection.id}.zip`);
                toast("Collection exported", { tone: "success", description: "ZIP with every component's code and config" });
              } catch (e) {
                toast("Export failed", { tone: "error", description: (e as Error).message });
              }
            }}
          >
            <FileArchive size={13} /> Export ZIP
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              if (!confirm(`Delete collection “${collection.name}”? Components stay in the library.`)) return;
              actions.deleteCollection(collection.id);
              toast("Collection deleted");
              router.push("/collections");
            }}
          >
            <Trash2 size={13} />
          </Button>
        </div>
      </div>

      {collection.items.length === 0 ? (
        <EmptyState
          icon={<Plus size={20} />}
          title="This collection is empty"
          description="Open any component's playground and click “Collect” to add it with its current configuration."
          action={<Link href="/components"><Button variant="primary">Browse components</Button></Link>}
        />
      ) : (
        <ol className="space-y-3">
          {collection.items.map((item, idx) => {
            const def = all.find((d) => d.id === item.componentId);
            return (
              <li
                key={item.uid}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverIdx(idx);
                }}
                onDragEnd={() => {
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                onDrop={() => {
                  if (dragIdx !== null && dragIdx !== idx) actions.moveInCollection(collection.id, dragIdx, idx);
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                className={cn(
                  "flex items-center gap-4 rounded-2xl border bg-panel p-3 transition",
                  overIdx === idx && dragIdx !== idx ? "border-accent/60" : "border-line",
                  dragIdx === idx && "opacity-50",
                )}
              >
                <GripVertical size={16} className="hidden shrink-0 cursor-grab text-subtle sm:block" aria-hidden />
                <span className="w-5 shrink-0 text-center font-mono text-xs text-subtle">{idx + 1}</span>
                {def ? (
                  <LiveThumbnail def={def} values={sanitizeValues(def, item.values)} className="aspect-[16/10] w-32 shrink-0 rounded-lg border border-line sm:w-44" />
                ) : (
                  <div className="grid aspect-[16/10] w-32 shrink-0 place-items-center rounded-lg border border-dashed border-line text-xs text-subtle sm:w-44">missing</div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{def?.name ?? item.componentId}</p>
                  <p className="text-xs text-subtle">
                    {Object.keys(item.values).length ? "Custom configuration" : "Default configuration"} · added {new Date(item.addedAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button aria-label="Move up" disabled={idx === 0} onClick={() => actions.moveInCollection(collection.id, idx, idx - 1)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-fg disabled:opacity-30">
                    <ArrowUp size={14} />
                  </button>
                  <button aria-label="Move down" disabled={idx === collection.items.length - 1} onClick={() => actions.moveInCollection(collection.id, idx, idx + 1)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-fg disabled:opacity-30">
                    <ArrowDown size={14} />
                  </button>
                  {def && (
                    <Button size="sm" onClick={() => openItem(item.componentId, item.values)} className="ml-1">
                      <Play size={12} /> <span className="hidden sm:inline">Open</span>
                    </Button>
                  )}
                  <button
                    aria-label="Remove from collection"
                    onClick={() => {
                      actions.removeFromCollection(collection.id, item.uid);
                      toast("Removed from collection");
                    }}
                    className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <Dialog open={editing} onClose={() => setEditing(false)} title="Edit collection">
        <CollectionForm
          initial={collection}
          submitLabel="Save changes"
          onSubmit={(v) => {
            actions.updateCollection(collection.id, v);
            setEditing(false);
            toast("Collection updated", { tone: "success" });
          }}
        />
      </Dialog>
    </div>
  );
}
