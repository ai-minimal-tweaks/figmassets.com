"use client";
import { Plus, Trash2 } from "lucide-react";
import type { ControlType, PropControl } from "@/lib/schema";
import { Button, Input, Select } from "../ui";
import { ColorField, Toggle } from "../playground/ControlField";

const TYPES: { label: string; value: ControlType }[] = [
  { label: "Slider", value: "slider" },
  { label: "Number", value: "number" },
  { label: "Colour", value: "color" },
  { label: "Toggle", value: "toggle" },
  { label: "Select", value: "select" },
  { label: "Segmented", value: "segmented" },
  { label: "Text", value: "text" },
  { label: "Textarea", value: "textarea" },
  { label: "Spacing", value: "spacing" },
  { label: "Typography", value: "typography" },
];

export function convertControl(c: PropControl, type: ControlType): PropControl {
  const base = { label: c.label, group: c.group, description: c.description };
  const asNum = typeof c.default === "number" ? c.default : Number(c.default) || 0;
  const asStr = typeof c.default === "string" ? c.default : typeof c.default === "object" ? "" : String(c.default);
  switch (type) {
    case "slider":
      return { type, ...base, min: 0, max: Math.max(100, asNum * 2), step: 1, default: asNum };
    case "number":
      return { type, ...base, default: asNum };
    case "color":
      return { type, ...base, default: /^#|rgb|hsl/.test(asStr) ? asStr : "#a259ff" };
    case "toggle":
      return { type, ...base, default: Boolean(c.default) };
    case "select":
    case "segmented": {
      const options = "options" in c && c.options ? c.options : [{ label: asStr || "Option A", value: asStr || "a" }, { label: "Option B", value: "b" }];
      return { type, ...base, options, default: options[0].value };
    }
    case "text":
      return { type, ...base, default: asStr };
    case "textarea":
      return { type, ...base, default: asStr, rows: 4 };
    case "spacing":
      return { type, ...base, default: { top: 16, right: 16, bottom: 16, left: 16 }, max: 120 };
    case "typography":
      return { type, ...base, default: { family: "inherit", size: 16, weight: 500, tracking: 0, lineHeight: 1.4 } };
  }
}

function DefaultEditor({ control, onChange }: { control: PropControl; onChange: (c: PropControl) => void }) {
  switch (control.type) {
    case "slider":
    case "number":
      return <Input type="number" aria-label="Default value" value={control.default} onChange={(e) => onChange({ ...control, default: Number(e.target.value) })} className="h-8 font-mono text-xs" />;
    case "color":
      return <ColorField label="Default colour" value={control.default} onChange={(v) => onChange({ ...control, default: v })} />;
    case "toggle":
      return <Toggle label="Default" checked={control.default} onChange={(v) => onChange({ ...control, default: v })} />;
    case "select":
    case "segmented":
      return <Select ariaLabel="Default option" value={control.default} onChange={(v) => onChange({ ...control, default: v })} options={control.options} className="h-8 text-xs" />;
    case "text":
    case "textarea":
      return <Input aria-label="Default value" value={control.default} onChange={(e) => onChange({ ...control, default: e.target.value })} className="h-8 text-xs" />;
    default:
      return <span className="text-xs text-subtle">Structured default</span>;
  }
}

/** Editable table for mapping/defining component properties and their controls. */
export function PropEditor({ props, onChange }: { props: Record<string, PropControl>; onChange: (p: Record<string, PropControl>) => void }) {
  const entries = Object.entries(props);
  const set = (key: string, c: PropControl) => onChange({ ...props, [key]: c });
  const rename = (oldKey: string, newKey: string) => {
    if (!/^[a-zA-Z_]\w*$/.test(newKey) || (newKey !== oldKey && props[newKey])) return;
    onChange(Object.fromEntries(entries.map(([k, v]) => (k === oldKey ? [newKey, v] : [k, v]))));
  };
  const remove = (key: string) => onChange(Object.fromEntries(entries.filter(([k]) => k !== key)));
  const add = () => {
    let i = entries.length + 1;
    while (props[`prop${i}`]) i++;
    onChange({ ...props, [`prop${i}`]: { type: "text", label: `Prop ${i}`, default: "" } });
  };
  return (
    <div className="space-y-2">
      {entries.length === 0 && <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">No properties yet. Add one to make this component configurable.</p>}
      {entries.map(([key, c]) => (
        <div key={key} className="rounded-xl border border-line bg-bg-elev p-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_130px_auto]">
            <Input aria-label="Prop name" defaultValue={key} onBlur={(e) => rename(key, e.target.value.trim())} className="h-8 font-mono text-xs" />
            <Input aria-label="Label" value={c.label ?? ""} onChange={(e) => set(key, { ...c, label: e.target.value })} placeholder="Label" className="h-8 text-xs" />
            <Select ariaLabel="Control type" value={c.type} onChange={(t) => set(key, convertControl(c, t as ControlType))} options={TYPES} className="h-8 text-xs" />
            <button aria-label={`Remove ${key}`} onClick={() => remove(key)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger">
              <Trash2 size={14} />
            </button>
          </div>
          <div className="mt-2 grid items-center gap-2 sm:grid-cols-[1fr_1fr]">
            <div className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-[11px] text-subtle">Default</span>
              <div className="min-w-0 flex-1">
                <DefaultEditor control={c} onChange={(n) => set(key, n)} />
              </div>
            </div>
            {c.type === "slider" ? (
              <div className="grid grid-cols-4 gap-1.5">
                {(["min", "max", "step"] as const).map((f) => (
                  <Input key={f} type="number" aria-label={f} title={f} value={c[f] ?? ""} placeholder={f} onChange={(e) => set(key, { ...c, [f]: Number(e.target.value) })} className="h-8 font-mono text-xs" />
                ))}
                <Input aria-label="unit" placeholder="unit" value={c.unit ?? ""} onChange={(e) => set(key, { ...c, unit: e.target.value || undefined })} className="h-8 text-xs" />
              </div>
            ) : c.type === "select" || c.type === "segmented" ? (
              <Input
                aria-label="Options"
                defaultValue={c.options.map((o) => o.value).join(", ")}
                onBlur={(e) => {
                  const values = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
                  if (!values.length) return;
                  set(key, { ...c, options: values.map((v) => ({ label: v.charAt(0).toUpperCase() + v.slice(1), value: v })), default: values.includes(c.default) ? c.default : values[0] });
                }}
                placeholder="Options, comma separated"
                className="h-8 text-xs"
              />
            ) : (
              <Input aria-label="Group" value={c.group ?? ""} onChange={(e) => set(key, { ...c, group: e.target.value || undefined })} placeholder="Group (optional)" className="h-8 text-xs" />
            )}
          </div>
        </div>
      ))}
      <Button size="sm" onClick={add}>
        <Plus size={14} /> Add property
      </Button>
    </div>
  );
}
