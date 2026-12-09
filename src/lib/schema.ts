/**
 * Universal Component Schema (UCS) — version 1.0
 *
 * Every component on Figma Assets, regardless of where it came from
 * (registered React implementation, declarative JSON, or sandboxed import),
 * is described by a `ComponentDefinition`. The schema is the contract used by
 * the playground, the control engine, the exporters and the importers.
 */
import { z } from "zod";

export const SCHEMA_VERSION = "1.0" as const;

/* ----------------------------- Taxonomy ----------------------------- */

export const CATEGORIES = [
  { id: "text", label: "Text & Typography" },
  { id: "backgrounds", label: "Backgrounds & Effects" },
  { id: "cards", label: "Cards & Containers" },
  { id: "navigation", label: "Navigation" },
  { id: "buttons", label: "Buttons & Interactions" },
  { id: "layouts", label: "Layouts" },
  { id: "forms", label: "Forms & Inputs" },
  { id: "3d", label: "3D & Advanced" },
] as const;

export const CategoryId = z.enum(["text", "backgrounds", "cards", "navigation", "buttons", "layouts", "forms", "3d"]);
export type CategoryId = z.infer<typeof CategoryId>;

export const SourcePlatform = z.enum(["figmassets", "claude-code", "figma-make", "react", "html", "json", "custom"]);
export type SourcePlatform = z.infer<typeof SourcePlatform>;

export const SOURCE_LABELS: Record<SourcePlatform, string> = {
  figmassets: "Figma Assets",
  "claude-code": "Claude Code",
  "figma-make": "Figma Make",
  react: "React",
  html: "HTML/CSS",
  json: "JSON",
  custom: "Custom",
};

export const ExportFormat = z.enum(["json", "react", "html", "tailwind", "zip"]);
export type ExportFormat = z.infer<typeof ExportFormat>;

/* ------------------------------ Controls ---------------------------- */

const base = {
  label: z.string().min(1).max(60).optional(),
  description: z.string().max(240).optional(),
  group: z.string().max(40).optional(),
};

export const SpacingValue = z.object({
  top: z.number(),
  right: z.number(),
  bottom: z.number(),
  left: z.number(),
});
export type SpacingValue = z.infer<typeof SpacingValue>;

export const TypographyValue = z.object({
  family: z.string(),
  size: z.number(),
  weight: z.number(),
  tracking: z.number(),
  lineHeight: z.number(),
});
export type TypographyValue = z.infer<typeof TypographyValue>;

const Option = z.object({ label: z.string(), value: z.string() });

export const SliderControl = z.object({
  type: z.literal("slider"),
  ...base,
  min: z.number(),
  max: z.number(),
  step: z.number().positive().optional(),
  unit: z.string().max(8).optional(),
  default: z.number(),
  value: z.number().optional(),
});
export const NumberControl = z.object({
  type: z.literal("number"),
  ...base,
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().positive().optional(),
  unit: z.string().max(8).optional(),
  default: z.number(),
  value: z.number().optional(),
});
export const ColorControl = z.object({
  type: z.literal("color"),
  ...base,
  default: z.string().max(64),
  value: z.string().max(64).optional(),
});
export const ToggleControl = z.object({
  type: z.literal("toggle"),
  ...base,
  default: z.boolean(),
  value: z.boolean().optional(),
});
export const SelectControl = z.object({
  type: z.literal("select"),
  ...base,
  options: z.array(Option).min(1),
  default: z.string(),
  value: z.string().optional(),
});
export const SegmentedControl = z.object({
  type: z.literal("segmented"),
  ...base,
  options: z.array(Option).min(1).max(6),
  default: z.string(),
  value: z.string().optional(),
});
export const TextControl = z.object({
  type: z.literal("text"),
  ...base,
  maxLength: z.number().int().positive().optional(),
  default: z.string(),
  value: z.string().optional(),
});
export const TextareaControl = z.object({
  type: z.literal("textarea"),
  ...base,
  rows: z.number().int().positive().optional(),
  default: z.string(),
  value: z.string().optional(),
});
export const SpacingControl = z.object({
  type: z.literal("spacing"),
  ...base,
  max: z.number().optional(),
  default: SpacingValue,
  value: SpacingValue.optional(),
});
export const TypographyControl = z.object({
  type: z.literal("typography"),
  ...base,
  default: TypographyValue,
  value: TypographyValue.optional(),
});

export const PropControl = z.discriminatedUnion("type", [
  SliderControl,
  NumberControl,
  ColorControl,
  ToggleControl,
  SelectControl,
  SegmentedControl,
  TextControl,
  TextareaControl,
  SpacingControl,
  TypographyControl,
]);
export type PropControl = z.infer<typeof PropControl>;
export type ControlType = PropControl["type"];
export type PropValue = number | string | boolean | SpacingValue | TypographyValue;
export type PropValues = Record<string, PropValue>;

/* --------------------------- Declarative tree ------------------------ */

export type DeclarativeNode = {
  type: "box" | "stack" | "text" | "heading" | "button" | "image" | "list" | "badge" | "input" | "divider";
  style?: Record<string, string | number>;
  hoverStyle?: Record<string, string | number>;
  text?: string;
  src?: string;
  alt?: string;
  placeholder?: string;
  items?: string;
  itemStyle?: Record<string, string | number>;
  marker?: string;
  markerStyle?: Record<string, string | number>;
  /** Render only when the referenced toggle prop is truthy, e.g. "{{showBadge}}" ("!{{x}}" negates) */
  when?: string;
  children?: DeclarativeNode[];
};

export const DeclarativeNodeSchema: z.ZodType<DeclarativeNode> = z.lazy(() =>
  z.object({
    type: z.enum(["box", "stack", "text", "heading", "button", "image", "list", "badge", "input", "divider"]),
    style: z.record(z.string(), z.union([z.string().max(400), z.number()])).optional(),
    hoverStyle: z.record(z.string(), z.union([z.string().max(400), z.number()])).optional(),
    text: z.string().max(2000).optional(),
    src: z.string().max(2000).optional(),
    alt: z.string().max(200).optional(),
    placeholder: z.string().max(200).optional(),
    items: z.string().max(4000).optional(),
    itemStyle: z.record(z.string(), z.union([z.string().max(400), z.number()])).optional(),
    marker: z.string().max(8).optional(),
    markerStyle: z.record(z.string(), z.union([z.string().max(400), z.number()])).optional(),
    when: z.string().max(80).optional(),
    children: z.array(DeclarativeNodeSchema).max(64).optional(),
  }),
);

/* ------------------------------ Render ------------------------------ */

export const RegisteredRender = z.object({
  kind: z.literal("registered"),
  /** Key into the trusted implementation registry */
  componentKey: z.string(),
});
export const DeclarativeRender = z.object({
  kind: z.literal("declarative"),
  tree: DeclarativeNodeSchema,
});
export const SandboxRender = z.object({
  kind: z.literal("sandbox"),
  /** "html" bundles run as-is; "react" sources are compiled inside the sandbox */
  runtime: z.enum(["html", "react"]),
  html: z.string().max(200_000).default(""),
  css: z.string().max(200_000).default(""),
  js: z.string().max(400_000).default(""),
  tailwind: z.boolean().default(false),
});
export const Render = z.discriminatedUnion("kind", [RegisteredRender, DeclarativeRender, SandboxRender]);
export type Render = z.infer<typeof Render>;

/* ---------------------------- Definition ---------------------------- */

export const Dependency = z.object({
  name: z.string().max(120),
  version: z.string().max(40).default("latest"),
});

export const OriginalSource = z.object({
  language: z.enum(["tsx", "jsx", "html", "css", "js", "json", "text"]),
  filename: z.string().max(200).optional(),
  code: z.string().max(400_000),
});

export const ComponentDefinition = z.object({
  $schema: z.string().optional(),
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9][a-z0-9-]*$/, "id must be kebab-case (a-z, 0-9, -)"),
  name: z.string().min(1).max(80),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, "version must be semver, e.g. 1.0.0").default("1.0.0"),
  category: CategoryId,
  subcategory: z.string().max(60).optional(),
  description: z.string().max(400).default(""),
  tags: z.array(z.string().max(30)).max(16).default([]),
  source: z.object({
    type: z.enum(["registered", "declarative", "sandbox"]),
    platform: SourcePlatform,
    author: z.string().max(80).optional(),
    url: z.string().url().optional(),
  }),
  preview: z
    .object({
      width: z.number().min(120).max(2400).default(640),
      height: z.number().min(80).max(1600).default(400),
      background: z.string().max(400).default("#0b0b0f"),
      padding: z.number().min(0).max(200).default(24),
    })
    .default({ width: 640, height: 400, background: "#0b0b0f", padding: 24 }),
  props: z.record(z.string().regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, "prop names must be valid identifiers"), PropControl),
  dependencies: z.array(Dependency).default([]),
  export: z.object({ formats: z.array(ExportFormat).default(["json"]) }).default({ formats: ["json"] }),
  render: Render,
  originalSource: z.array(OriginalSource).max(20).optional(),
  createdAt: z.string().optional(),
  popularity: z.number().min(0).default(0),
  featured: z.boolean().optional(),
});
export type ComponentDefinition = z.infer<typeof ComponentDefinition>;
export type ComponentDefinitionInput = z.input<typeof ComponentDefinition>;

/** A component definition + a user's configuration, as produced by "Copy JSON". */
export const ExportedConfig = ComponentDefinition.extend({
  exportedAt: z.string().optional(),
});

export const CollectionExport = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  kind: z.literal("collection"),
  name: z.string(),
  description: z.string().optional(),
  items: z.array(z.object({ componentId: z.string(), values: z.record(z.string(), z.unknown()) })),
  components: z.array(ComponentDefinition).optional(),
});

/* ------------------------------ Helpers ----------------------------- */

export function defineComponent(input: ComponentDefinitionInput): ComponentDefinition {
  return ComponentDefinition.parse(input);
}

export function getDefaults(def: Pick<ComponentDefinition, "props">): PropValues {
  const out: PropValues = {};
  for (const [key, ctrl] of Object.entries(def.props)) out[key] = structuredClone(ctrl.default) as PropValue;
  return out;
}

/** Values stored in the definition (`value` fields) fall back to defaults. */
export function getStoredValues(def: Pick<ComponentDefinition, "props">): PropValues {
  const out: PropValues = {};
  for (const [key, ctrl] of Object.entries(def.props))
    out[key] = structuredClone((ctrl.value ?? ctrl.default) as PropValue) as PropValue;
  return out;
}

/** Clamp & coerce arbitrary values against the control definitions. */
export function sanitizeValues(def: Pick<ComponentDefinition, "props">, values: Record<string, unknown>): PropValues {
  const out = getDefaults(def);
  for (const [key, ctrl] of Object.entries(def.props)) {
    const v = values?.[key];
    if (v === undefined) continue;
    switch (ctrl.type) {
      case "slider":
      case "number": {
        const n = typeof v === "number" ? v : Number(v);
        if (Number.isFinite(n)) {
          const min = ctrl.min ?? -Infinity;
          const max = ctrl.max ?? Infinity;
          out[key] = Math.min(max, Math.max(min, n));
        }
        break;
      }
      case "toggle":
        out[key] = Boolean(v);
        break;
      case "select":
      case "segmented":
        if (typeof v === "string" && ctrl.options.some((o) => o.value === v)) out[key] = v;
        break;
      case "color":
      case "text":
      case "textarea":
        if (typeof v === "string") out[key] = v.slice(0, ctrl.type === "textarea" ? 4000 : 400);
        break;
      case "spacing": {
        const r = SpacingValue.safeParse(v);
        if (r.success) out[key] = r.data;
        break;
      }
      case "typography": {
        const r = TypographyValue.safeParse(v);
        if (r.success) out[key] = r.data;
        break;
      }
    }
  }
  return out;
}

/** Produce a definition whose `value` fields carry the given configuration. */
export function withValues(def: ComponentDefinition, values: PropValues): ComponentDefinition {
  const props: ComponentDefinition["props"] = {};
  for (const [key, ctrl] of Object.entries(def.props)) {
    props[key] = { ...ctrl, value: values[key] ?? ctrl.default } as PropControl;
  }
  return { ...def, props };
}

export function formatZodError(err: z.ZodError): string[] {
  return err.issues.slice(0, 12).map((i) => `${i.path.length ? i.path.join(".") : "(root)"}: ${i.message}`);
}

export function categoryLabel(id: string) {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}
