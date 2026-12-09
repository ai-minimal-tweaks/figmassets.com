"use client";
/**
 * Local-first persistence for saved components, recents,
 * user-created/imported components and per-component configurations.
 * Everything lives in localStorage; the store is designed so a remote
 * backend can replace `persist()`/`load()` later without touching the UI.
 */
import { useSyncExternalStore } from "react";
import { ComponentDefinition, type PropValues } from "./schema";

export type Profile = { name: string; handle: string; hue: number };

export type State = {
  saved: string[];
  recent: { id: string; at: string }[];
  userComponents: ComponentDefinition[];
  configs: Record<string, PropValues>;
  profile: Profile;
};

const KEY = "figmassets:v1";

const EMPTY: State = {
  saved: [],
  recent: [],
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
      state = EMPTY;
      return;
    }
    const parsed = JSON.parse(raw) as Partial<State> & { collections?: unknown };
    delete parsed.collections; // collections were removed; drop legacy data
    // Re-validate persisted user components; drop anything that no longer parses.
    const userComponents = (parsed.userComponents ?? []).flatMap((c) => {
      const r = ComponentDefinition.safeParse(c);
      return r.success ? [r.data] : [];
    });
    state = { ...EMPTY, ...parsed, userComponents };
  } catch {
    state = EMPTY;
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
    set(() => EMPTY);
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
