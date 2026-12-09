import { SCHEMA_VERSION, sanitizeValues, type ComponentDefinition, CollectionExport, formatZodError } from "./schema";
import type { Collection } from "./store";
import { isBuiltin } from "./registry";
import { exportJson, exportZip } from "./export";

export function collectionToJson(c: Collection, all: ComponentDefinition[]): string {
  const custom = c.items
    .map((i) => all.find((d) => d.id === i.componentId))
    .filter((d): d is ComponentDefinition => Boolean(d) && !isBuiltin(d!.id));
  return JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      kind: "collection",
      name: c.name,
      description: c.description,
      items: c.items.map((i) => ({ componentId: i.componentId, values: i.values })),
      components: [...new Map(custom.map((d) => [d.id, d])).values()],
    },
    null,
    2,
  );
}

export async function collectionToZip(c: Collection, all: ComponentDefinition[]): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const root = zip.folder(c.name.replace(/[^\w-]+/g, "-").toLowerCase() || "collection")!;
  root.file("collection.json", collectionToJson(c, all));
  let n = 0;
  for (const item of c.items) {
    const def = all.find((d) => d.id === item.componentId);
    if (!def) continue;
    const values = sanitizeValues(def, item.values);
    const inner = await JSZip.loadAsync(await exportZip(def, values));
    const prefix = `${String(++n).padStart(2, "0")}-${def.id}/`;
    await Promise.all(
      Object.values(inner.files)
        .filter((f) => !f.dir)
        .map(async (f) => root.file(prefix + f.name.split("/").slice(1).join("/"), await f.async("uint8array"))),
    );
    root.file(`${prefix}component.json`, exportJson(def, values));
  }
  return zip.generateAsync({ type: "blob" });
}

export function parseCollection(text: string) {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false as const, errors: [(e as Error).message] };
  }
  const r = CollectionExport.safeParse(raw);
  if (!r.success) return { ok: false as const, errors: formatZodError(r.error) };
  return { ok: true as const, data: r.data };
}
