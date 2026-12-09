"use client";
import { Component, type ReactNode } from "react";
import type { ComponentDefinition, PropValues } from "@/lib/schema";
import { DeclarativeRenderer } from "@/lib/declarative/DeclarativeRenderer";
import { FILL_COMPONENTS, IMPLEMENTATIONS } from "@/lib/registry/implementations";
import { SandboxFrame } from "./SandboxFrame";

class Boundary extends Component<{ children: ReactNode; resetKey: string }, { error: string | null; key: string }> {
  state = { error: null as string | null, key: this.props.resetKey };
  static getDerivedStateFromError(e: Error) {
    return { error: e.message };
  }
  static getDerivedStateFromProps(p: { resetKey: string }, s: { key: string }) {
    return p.resetKey !== s.key ? { error: null, key: p.resetKey } : null;
  }
  render() {
    if (this.state.error)
      return (
        <div className="grid h-full w-full place-items-center p-6 text-center">
          <div>
            <p className="text-sm font-medium text-danger">This component failed to render</p>
            <p className="mt-1 max-w-sm font-mono text-xs text-muted">{this.state.error}</p>
          </div>
        </div>
      );
    return this.props.children;
  }
}

export function isFill(def: ComponentDefinition) {
  return (def.render.kind === "registered" && FILL_COMPONENTS.has(def.render.componentKey)) || def.render.kind === "sandbox" || def.preview.padding === 0;
}

/** Renders any component definition — registered, declarative or sandboxed — with the given values. */
export function ComponentRenderer({ def, values, onSandboxError }: { def: ComponentDefinition; values: PropValues; onSandboxError?: (m: string) => void }) {
  const r = def.render;
  let content: ReactNode;
  if (r.kind === "registered") {
    const Impl = IMPLEMENTATIONS[r.componentKey];
    content = Impl ? <Impl {...values} /> : <p className="text-sm text-danger">Unknown implementation “{r.componentKey}”</p>;
  } else if (r.kind === "declarative") {
    content = <DeclarativeRenderer tree={r.tree} values={values} />;
  } else {
    content = (
      <SandboxFrame
        runtime={r.runtime}
        html={r.html}
        css={r.css}
        js={r.js}
        tailwind={r.tailwind}
        values={values}
        controls={def.props}
        componentName={def.originalSource?.[0]?.code.match(/export\s+default\s+function\s+([A-Z]\w*)/)?.[1]}
        onError={onSandboxError}
        title={`${def.name} (sandboxed)`}
      />
    );
  }
  const fill = isFill(def);
  return (
    <Boundary resetKey={def.id}>
      {fill ? (
        <div className="absolute inset-0">{content}</div>
      ) : (
        <div className="absolute inset-0 flex items-center-safe justify-center-safe overflow-auto" style={{ padding: def.preview.padding }}>
          {content}
        </div>
      )}
    </Boundary>
  );
}
