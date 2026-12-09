"use client";
/**
 * Local-first persistence for saved components, recents, collections,
 * user-created/imported components and per-component configurations.
 * Everything lives in localStorage; the store is designed so a remote
 * backend can replace `persist()`/`load()` later without touching the UI.
 */
import { useSyncExternalStore } from "react";
import { ComponentDefinition, type PropValues } from "./schema";

export type CollectionItem = { uid: string; componentId: string; values: PropValues; addedAt: string };
export type Collection = {
  id: string;
  name: string;
  description: string;
  color: string;
  items: CollectionItem[];
  createdAt: string;
};
export type Profile = { name: string; handle: string; hue: number };

export type State = {
  saved: string[];
  recent: { id: string; at: string }[];
  collections: Collection[];
  userComponents: ComponentDefinition[];
  configs: Record<string, PropValues>;
  profile: Profile;
};

const KEY = "figmassets:v1";

const SEED_COLLECTIONS: Collection[] = [
  {
    id: "landing-page-kit",
    name: "Landing Page Components",
    description: "Hero, backgrounds and CTAs for a high-converting landing page.",
    color: "#a259ff",
    createdAt: "2026-12-01T00:00:00.000Z",
    items: ["hero-section", "aurora", "shimmer-button", "pricing-card"].map((componentId, i) => ({
      uid: `seed-${i}`,
      componentId,
      values: {},
      addedAt: "2026-12-01T00:00:00.000Z",
    })),
  },
  {
    id: "glassmorphism",
    name: "Glassmorphism Design System",
    description: "Frosted surfaces and soft light.",
    color: "#1abcfe",
    createdAt: "2026-12-02T00:00:00.000Z",
    items: ["glass-card", "mesh-gradient", "dock"].map((componentId, i) => ({
      uid: `seed-g-${i}`,
      componentId,
      values: {},
      addedAt: "2026-12-02T00:00:00.000Z",
    })),
  },
];

const EMPTY: State = {
  saved: [],
  recent: [],
  collections: [],
  userComponents: [],
  configs: {},
  profile: { name: "Guest Designer", handle: "guest", hue: 270 },
};

let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      state = { ...EMPTY, collections: SEED_COLLECTIONS };
      return;
    }
    const parsed = JSON.parse(raw) as Partial<State>;
    // Re-validate persisted user components; drop anything that no longer parses.
    const userComponents = (parsed.userComponents ?? []).flatMap((c) => {
      const r = ComponentDefinition.safeParse(c);
      return r.success ? [r.data] : [];
    });
    state = { ...EMPTY, ...parsed, userComponents };
  } catch {
    state = { ...EMPTY, collections: SEED_COLLECTIONS };
  }
}

function persist() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked — state still lives in memory */
  }
}

function set(updater: (s: State) => State) {
  load();
  state = updater(state);
  persist();
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  load();
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false;
      load();
      listeners.forEach((l) => l());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  load();
  return state;
}

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(getSnapshot()),
    () => selector(EMPTY),
  );
}

/** True once client state has been read (avoids empty-state flashes). */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

const uid = () => Math.random().toString(36).slice(2, 10);

export const actions = {
  toggleSaved(id: string) {
    let nowSaved = false;
    set((s) => {
      nowSaved = !s.saved.includes(id);
      return { ...s, saved: nowSaved ? [id, ...s.saved] : s.saved.filter((x) => x !== id) };
    });
    return nowSaved;
  },
  visit(id: string) {
    set((s) => ({ ...s, recent: [{ id, at: new Date().toISOString() }, ...s.recent.filter((r) => r.id !== id)].slice(0, 24) }));
  },
  clearRecent() {
    set((s) => ({ ...s, recent: [] }));
  },
  saveConfig(id: string, values: PropValues) {
    set((s) => ({ ...s, configs: { ...s.configs, [id]: values } }));
  },
  clearConfig(id: string) {
    set((s) => {
      const configs = { ...s.configs };
      delete configs[id];
      return { ...s, configs };
    });
  },
  createCollection(name: string, description = "", color = "#a259ff") {
    const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "collection"}-${uid()}`;
    set((s) => ({
      ...s,
      collections: [{ id, name, description, color, items: [], createdAt: new Date().toISOString() }, ...s.collections],
    }));
    return id;
  },
  updateCollection(id: string, patch: Partial<Pick<Collection, "name" | "description" | "color">>) {
    set((s) => ({ ...s, collections: s.collections.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  },
  deleteCollection(id: string) {
    set((s) => ({ ...s, collections: s.collections.filter((c) => c.id !== id) }));
  },
  addToCollection(collectionId: string, componentId: string, values: PropValues) {
    set((s) => ({
      ...s,
      collections: s.collections.map((c) =>
        c.id === collectionId
          ? { ...c, items: [...c.items, { uid: uid(), componentId, values: structuredClone(values), addedAt: new Date().toISOString() }] }
          : c,
      ),
    }));
  },
  removeFromCollection(collectionId: string, itemUid: string) {
    set((s) => ({
      ...s,
      collections: s.collections.map((c) => (c.id === collectionId ? { ...c, items: c.items.filter((i) => i.uid !== itemUid) } : c)),
    }));
  },
  moveInCollection(collectionId: string, from: number, to: number) {
    set((s) => ({
      ...s,
      collections: s.collections.map((c) => {
        if (c.id !== collectionId || to < 0 || to >= c.items.length) return c;
        const items = [...c.items];
        const [m] = items.splice(from, 1);
        items.splice(to, 0, m);
        return { ...c, items };
      }),
    }));
  },
  upsertUserComponent(def: ComponentDefinition) {
    set((s) => ({ ...s, userComponents: [def, ...s.userComponents.filter((c) => c.id !== def.id)] }));
  },
  deleteUserComponent(id: string) {
    set((s) => ({
      ...s,
      userComponents: s.userComponents.filter((c) => c.id !== id),
      saved: s.saved.filter((x) => x !== id),
      recent: s.recent.filter((r) => r.id !== id),
    }));
  },
  updateProfile(patch: Partial<Profile>) {
    set((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
  },
  resetAll() {
    set(() => ({ ...EMPTY, collections: SEED_COLLECTIONS }));
  },
};

/* ------------------------------- Toasts ------------------------------- */

export type Toast = { id: string; title: string; description?: string; tone: "default" | "success" | "error" };
let toasts: Toast[] = [];
const toastListeners = new Set<() => void>();
const emitToasts = () => toastListeners.forEach((l) => l());

export function toast(title: string, opts: { description?: string; tone?: Toast["tone"] } = {}) {
  const t: Toast = { id: uid(), title, description: opts.description, tone: opts.tone ?? "default" };
  toasts = [...toasts, t].slice(-4);
  emitToasts();
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    emitToasts();
  }, 3200);
}

const NO_TOASTS: Toast[] = [];
export function useToasts() {
  return useSyncExternalStore(
    (cb) => {
      toastListeners.add(cb);
      return () => toastListeners.delete(cb);
    },
    () => toasts,
    () => NO_TOASTS,
  );
}
