"use client";
import Link from "next/link";
import { Bookmark, Download, FolderOpen, Layers, RotateCcw, Upload } from "lucide-react";
import { useRef } from "react";
import { actions, toast, useHydrated, useStore } from "@/lib/store";
import { useComponents } from "@/lib/registry";
import { downloadText } from "@/lib/export";
import { ComponentDefinition } from "@/lib/schema";
import { Avatar } from "../shell/TopNav";
import { ComponentCard } from "./ComponentCard";
import { Button, EmptyState, Field, Input } from "../ui";

export function ProfilePage() {
  const profile = useStore((s) => s.profile);
  const saved = useStore((s) => s.saved);
  const collections = useStore((s) => s.collections);
  const userComponents = useStore((s) => s.userComponents);
  const hydrated = useHydrated();
  const all = useComponents();
  const fileRef = useRef<HTMLInputElement>(null);
  if (!hydrated) return <div className="min-h-[60vh]" />;
  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-12 px-4 py-10 md:px-6">
      <section className="flex flex-wrap items-center gap-5">
        <Avatar size={72} />
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{profile.name}</h1>
          <p className="text-sm text-muted">@{profile.handle} · local workspace</p>
        </div>
        <div className="ml-auto grid grid-cols-3 gap-3">
          {[
            { icon: Bookmark, label: "Saved", value: saved.length, href: "/saved" },
            { icon: FolderOpen, label: "Collections", value: collections.length, href: "/collections" },
            { icon: Layers, label: "Created", value: userComponents.length, href: "#mine" },
          ].map((s) => (
            <Link key={s.label} href={s.href} className="rounded-xl border border-line bg-panel px-4 py-3 hover:border-line-strong">
              <s.icon size={14} className="text-subtle" />
              <p className="mt-1 text-xl font-semibold">{s.value}</p>
              <p className="text-xs text-muted">{s.label}</p>
            </Link>
          ))}
        </div>
      </section>

      <section id="mine" className="scroll-mt-24">
        <h2 className="mb-4 text-xl font-semibold tracking-tight">Your components</h2>
        {userComponents.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {userComponents.map((d, i) => (
              <ComponentCard key={d.id} def={all.find((x) => x.id === d.id) ?? d} index={i} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<Layers size={20} />} title="You haven't created any components" description="Build one visually in the Create workspace or bring one in with the Import wizard." action={<div className="flex gap-2"><Link href="/create"><Button variant="primary">Create</Button></Link><Link href="/import"><Button>Import</Button></Link></div>} />
        )}
      </section>

      <section id="settings" className="scroll-mt-24 rounded-2xl border border-line bg-panel p-6">
        <h2 className="mb-1 text-xl font-semibold tracking-tight">Settings</h2>
        <p className="mb-6 text-sm text-muted">Everything is stored locally in this browser. Back it up or move it with a workspace export.</p>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Display name">
            <Input value={profile.name} maxLength={40} onChange={(e) => actions.updateProfile({ name: e.target.value || "Guest" })} />
          </Field>
          <Field label="Handle">
            <Input value={profile.handle} maxLength={24} onChange={(e) => actions.updateProfile({ handle: e.target.value.replace(/[^\w-]/g, "").toLowerCase() })} />
          </Field>
          <Field label={`Avatar hue · ${profile.hue}°`}>
            <input type="range" className="fa-range mt-3 w-full" min={0} max={360} value={profile.hue} style={{ ["--fill" as string]: `${(profile.hue / 360) * 100}%` }} onChange={(e) => actions.updateProfile({ hue: Number(e.target.value) })} aria-label="Avatar hue" />
          </Field>
        </div>
        <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-6">
          <Button
            onClick={() => {
              downloadText(JSON.stringify({ kind: "figmassets-workspace", version: 1, userComponents, collections, saved }, null, 2), "figmassets-workspace.json", "application/json");
              toast("Workspace exported", { tone: "success" });
            }}
          >
            <Download size={14} /> Export workspace
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const data = JSON.parse(await f.text());
                if (data.kind !== "figmassets-workspace") throw new Error("Not a Figma Assets workspace file");
                let n = 0;
                for (const c of data.userComponents ?? []) {
                  const r = ComponentDefinition.safeParse(c);
                  if (r.success) {
                    actions.upsertUserComponent(r.data);
                    n++;
                  }
                }
                toast("Workspace imported", { tone: "success", description: `${n} components restored` });
              } catch (err) {
                toast("Import failed", { tone: "error", description: (err as Error).message });
              }
              e.target.value = "";
            }}
          />
          <Button onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> Import workspace
          </Button>
          <Button
            variant="danger"
            className="ml-auto"
            onClick={() => {
              if (!confirm("Reset all local data? Saved items, collections, configs and your components will be removed.")) return;
              actions.resetAll();
              toast("Local data reset");
            }}
          >
            <RotateCcw size={14} /> Reset local data
          </Button>
        </div>
      </section>
    </div>
  );
}
