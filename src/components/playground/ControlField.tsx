"use client";
import { RotateCcw } from "lucide-react";
import type { PropControl, PropValue, SpacingValue, TypographyValue } from "@/lib/schema";
import { cn, Input, Segmented, Select, Textarea } from "../ui";

const FONT_FAMILIES = [
  { label: "Inherit", value: "inherit" },
  { label: "System Sans", value: "ui-sans-serif, system-ui, sans-serif" },
  { label: "Serif", value: "ui-serif, Georgia, serif" },
  { label: "Mono", value: "ui-monospace, SFMono-Regular, Menlo, monospace" },
  { label: "Geist", value: "var(--font-geist-sans)" },
];

/** Normalise any CSS colour string into something <input type=color> accepts. */
function toHex6(c: string): string {
  const s = c.trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) return s;
  if (/^#[0-9a-f]{8}$/i.test(s)) return s.slice(0, 7);
  if (/^#[0-9a-f]{3}$/i.test(s)) return "#" + s.slice(1).split("").map((x) => x + x).join("");
  const m = s.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (m) return "#" + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("");
  return "#000000";
}

export function Slider({ value, min, max, step = 1, onChange, unit, label }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; unit?: string; label: string }) {
  const pct = ((value - min) / (max - min || 1)) * 100;
  const decimals = (String(step).split(".")[1] ?? "").length;
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        aria-label={label}
        className="fa-range min-w-0 flex-1"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ["--fill" as string]: `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="relative w-[68px] shrink-0">
        <input
          type="number"
          aria-label={`${label} value`}
          value={Number(value.toFixed(decimals))}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
          }}
          className="h-7 w-full rounded-md border border-line bg-bg-elev pl-2 pr-6 text-right font-mono text-xs text-fg outline-none focus:border-accent/60 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
        {unit && <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-subtle">{unit}</span>}
      </div>
    </div>
  );
}

export function ColorField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const hex = toHex6(value);
  const alpha = /^#[0-9a-f]{8}$/i.test(value) ? value.slice(7) : "";
  return (
    <div className="flex items-center gap-2">
      <label className="relative h-7 w-7 shrink-0 cursor-pointer overflow-hidden rounded-md border border-line-strong" style={{ background: value }}>
        <input type="color" aria-label={label} value={hex} onChange={(e) => onChange(e.target.value + alpha)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label} hex`} className="h-7 font-mono text-xs" spellCheck={false} />
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", checked ? "bg-accent" : "bg-white/15")}
    >
      <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

function SpacingField({ value, onChange, max = 120 }: { value: SpacingValue; onChange: (v: SpacingValue) => void; max?: number }) {
  const sides: (keyof SpacingValue)[] = ["top", "right", "bottom", "left"];
  const linked = sides.every((s) => value[s] === value.top);
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-1.5">
        {sides.map((s) => (
          <label key={s} className="block">
            <span className="mb-0.5 block text-center text-[10px] uppercase tracking-wide text-subtle">{s[0]}</span>
            <input
              type="number"
              min={0}
              max={max}
              aria-label={`Padding ${s}`}
              value={value[s]}
              onChange={(e) => onChange({ ...value, [s]: Math.max(0, Math.min(max, Number(e.target.value) || 0)) })}
              className="h-7 w-full rounded-md border border-line bg-bg-elev text-center font-mono text-xs outline-none focus:border-accent/60 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
          </label>
        ))}
      </div>
      <Slider
        label="All sides"
        min={0}
        max={max}
        value={linked ? value.top : Math.round((value.top + value.right + value.bottom + value.left) / 4)}
        onChange={(n) => onChange({ top: n, right: n, bottom: n, left: n })}
        unit="px"
      />
    </div>
  );
}

function TypographyField({ value, onChange }: { value: TypographyValue; onChange: (v: TypographyValue) => void }) {
  return (
    <div className="space-y-2.5">
      <Select ariaLabel="Font family" value={FONT_FAMILIES.some((f) => f.value === value.family) ? value.family : "inherit"} onChange={(family) => onChange({ ...value, family })} options={FONT_FAMILIES} className="h-8 text-xs" />
      <Row label="Size">
        <Slider label="Font size" min={8} max={160} value={value.size} onChange={(size) => onChange({ ...value, size })} unit="px" />
      </Row>
      <Row label="Weight">
        <Slider label="Font weight" min={100} max={900} step={100} value={value.weight} onChange={(weight) => onChange({ ...value, weight })} />
      </Row>
      <Row label="Tracking">
        <Slider label="Letter spacing" min={-0.1} max={0.3} step={0.005} value={value.tracking} onChange={(tracking) => onChange({ ...value, tracking })} unit="em" />
      </Row>
      <Row label="Leading">
        <Slider label="Line height" min={0.8} max={2.4} step={0.05} value={value.lineHeight} onChange={(lineHeight) => onChange({ ...value, lineHeight })} />
      </Row>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[56px_1fr] items-center gap-2">
      <span className="text-[11px] text-subtle">{label}</span>
      {children}
    </div>
  );
}

export function ControlField({
  name,
  control,
  value,
  onChange,
  modified,
  onReset,
}: {
  name: string;
  control: PropControl;
  value: PropValue;
  onChange: (v: PropValue) => void;
  modified: boolean;
  onReset: () => void;
}) {
  const label = control.label ?? name;
  const inline = control.type === "toggle";
  let input: React.ReactNode;
  switch (control.type) {
    case "slider":
      input = <Slider label={label} value={Number(value)} min={control.min} max={control.max} step={control.step} unit={control.unit} onChange={onChange} />;
      break;
    case "number":
      input = (
        <Input
          type="number"
          aria-label={label}
          value={Number(value)}
          min={control.min}
          max={control.max}
          step={control.step}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-8 font-mono text-xs"
        />
      );
      break;
    case "color":
      input = <ColorField label={label} value={String(value)} onChange={onChange} />;
      break;
    case "toggle":
      input = <Toggle label={label} checked={Boolean(value)} onChange={onChange} />;
      break;
    case "select":
      input = <Select ariaLabel={label} value={String(value)} onChange={onChange} options={control.options} className="h-8 text-xs" />;
      break;
    case "segmented":
      input = <Segmented size="sm" className="flex w-full" value={String(value)} onChange={onChange} options={control.options} />;
      break;
    case "text":
      input = <Input aria-label={label} value={String(value)} maxLength={control.maxLength ?? 400} onChange={(e) => onChange(e.target.value)} className="h-8 text-xs" />;
      break;
    case "textarea":
      input = <Textarea aria-label={label} value={String(value)} rows={control.rows ?? 4} onChange={(e) => onChange(e.target.value)} className="text-xs leading-5" />;
      break;
    case "spacing":
      input = <SpacingField value={value as SpacingValue} max={control.max} onChange={onChange} />;
      break;
    case "typography":
      input = <TypographyField value={value as TypographyValue} onChange={onChange} />;
      break;
  }
  return (
    <div className={cn("group/field", inline && "flex items-center justify-between gap-3")}>
      <div className={cn("flex items-center gap-1.5", !inline && "mb-1.5")}>
        <span className="text-xs font-medium text-muted" title={control.description}>
          {label}
        </span>
        {modified && <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-label="modified" />}
        {modified && (
          <button onClick={onReset} aria-label={`Reset ${label}`} className="ml-auto text-subtle opacity-0 transition hover:text-fg group-hover/field:opacity-100 focus:opacity-100">
            <RotateCcw size={11} />
          </button>
        )}
      </div>
      {input}
    </div>
  );
}
