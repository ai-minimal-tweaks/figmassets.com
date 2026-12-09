"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, CornerDownLeft, FileText, Layers, Search } from "lucide-react";
import { useComponents } from "@/lib/registry";
import { categoryLabel } from "@/lib/schema";
import { NAV, OPEN_COMMAND_EVENT as EVENT } from "./nav";
import { Kbd } from "../ui";


export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const router = useRouter();
  const all = useComponents();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !/input|textarea|select/i.test((e.target as HTMLElement)?.tagName) && !(e.target as HTMLElement)?.isContentEditable) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(EVENT, onOpen);
    };
  }, []);

  // Reset the query each time the palette opens (render-phase state sync).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQ("");
      setActive(0);
    }
  }

  const results = useMemo(() => {
    const s = q.toLowerCase().trim();
    const comps = all
      .filter((c) => !s || [c.name, c.description, c.category, c.subcategory ?? "", ...c.tags].join(" ").toLowerCase().includes(s))
      .slice(0, 8)
      .map((c) => ({ kind: "component" as const, label: c.name, sub: categoryLabel(c.category), href: `/components/${c.id}` }));
    const pages = NAV.filter((n) => !s || n.label.toLowerCase().includes(s)).map((n) => ({ kind: "page" as const, label: n.label, sub: "Page", href: n.href }));
    return [...comps, ...pages];
  }, [q, all]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="fixed inset-0 z-[90] flex items-start justify-center bg-black/60 p-4 pt-[14vh] backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <motion.div
            role="dialog"
            aria-label="Search"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-line-strong bg-panel shadow-[0_40px_120px_-20px_rgba(0,0,0,.8)]"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search size={17} className="text-subtle" />
              <input
                ref={inputRef}
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setOpen(false);
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActive((a) => Math.min(a + 1, results.length - 1));
                  }
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActive((a) => Math.max(a - 1, 0));
                  }
                  if (e.key === "Enter" && results[active]) go(results[active].href);
                }}
                placeholder="Search components, pages…"
                aria-label="Search components and pages"
                className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-subtle"
              />
              <Kbd>ESC</Kbd>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
              {results.length === 0 && <li className="px-3 py-10 text-center text-sm text-muted">No results for “{q}”</li>}
              {results.map((r, i) => (
                <li key={r.href} role="option" aria-selected={i === active}>
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(r.href)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${i === active ? "bg-white/[.07] text-fg" : "text-muted"}`}
                  >
                    {r.kind === "component" ? <Layers size={15} /> : <FileText size={15} />}
                    <span className="flex-1 truncate">{r.label}</span>
                    <span className="text-xs text-subtle">{r.sub}</span>
                    {i === active ? <CornerDownLeft size={13} /> : <ArrowRight size={13} className="opacity-0" />}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
