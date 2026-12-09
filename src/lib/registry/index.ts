"use client";
import { useMemo } from "react";
import type { ComponentDefinition } from "../schema";
import { useStore } from "../store";
import { BUILTIN_COMPONENTS } from "./definitions";

export { BUILTIN_COMPONENTS };

export function useComponents(): ComponentDefinition[] {
  const user = useStore((s) => s.userComponents);
  return useMemo(() => [...user, ...BUILTIN_COMPONENTS], [user]);
}

export function useComponent(id: string): ComponentDefinition | undefined {
  const all = useComponents();
  return useMemo(() => all.find((c) => c.id === id), [all, id]);
}

export function isBuiltin(id: string) {
  return BUILTIN_COMPONENTS.some((c) => c.id === id);
}
