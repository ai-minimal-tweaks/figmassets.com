import type { PropControl, SpacingValue, TypographyValue } from "../schema";

/** Terse builders for authoring component control schemas. */
export const ctl = {
  slider: (label: string, min: number, max: number, def: number, step = 1, unit?: string, group?: string): PropControl => ({
    type: "slider",
    label,
    min,
    max,
    step,
    unit,
    default: def,
    group,
  }),
  number: (label: string, def: number, min?: number, max?: number, group?: string): PropControl => ({
    type: "number",
    label,
    default: def,
    min,
    max,
    group,
  }),
  color: (label: string, def: string, group?: string): PropControl => ({ type: "color", label, default: def, group }),
  toggle: (label: string, def: boolean, group?: string): PropControl => ({ type: "toggle", label, default: def, group }),
  text: (label: string, def: string, group?: string): PropControl => ({ type: "text", label, default: def, group }),
  textarea: (label: string, def: string, rows = 4, group?: string): PropControl => ({ type: "textarea", label, default: def, rows, group }),
  select: (label: string, options: string[] | { label: string; value: string }[], def: string, group?: string): PropControl => ({
    type: "select",
    label,
    options: options.map((o) => (typeof o === "string" ? { label: cap(o), value: o } : o)),
    default: def,
    group,
  }),
  segmented: (label: string, options: string[], def: string, group?: string): PropControl => ({
    type: "segmented",
    label,
    options: options.map((o) => ({ label: cap(o), value: o })),
    default: def,
    group,
  }),
  spacing: (label: string, def: SpacingValue, max = 120, group?: string): PropControl => ({ type: "spacing", label, default: def, max, group }),
  typography: (label: string, def: TypographyValue, group?: string): PropControl => ({ type: "typography", label, default: def, group }),
};

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const DEPS = {
  react: { name: "react", version: "^19" },
  motion: { name: "motion", version: "^15" },
  three: { name: "three", version: "^0.187" },
  r3f: { name: "@react-three/fiber", version: "^9" },
  drei: { name: "@react-three/drei", version: "^10" },
};
