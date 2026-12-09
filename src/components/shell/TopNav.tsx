"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bookmark, Clock, Menu, Search, Settings2, Trash2, User, X } from "lucide-react";
import { Logo } from "./Logo";
import { actions, toast, useStore } from "@/lib/store";
import { cn, Kbd } from "../ui";
import { NAV, openCommandPalette } from "./nav";

export function Avatar({ size = 28 }: { size?: number }) {
  const profile = useStore((s) => s.profile);
  return (
    <span
      className="grid place-items-center rounded-full text-[11px] font-semibold text-white"
      style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${profile.hue},85%,62%), hsl(${profile.hue + 60},85%,55%))` }}
      aria-hidden
    >
      {profile.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const profile = useStore((s) => s.profile);
  const savedCount = useStore((s) => s.saved.length);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button aria-label="Profile menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="rounded-full ring-1 ring-line transition hover:ring-line-strong">
        <Avatar />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-11 z-50 w-60 overflow-hidden rounded-xl border border-line-strong bg-panel p-1.5 shadow-2xl"
          >
            <div className="flex items-center gap-2.5 px-2.5 py-2">
              <Avatar size={32} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{profile.name}</p>
                <p className="truncate text-xs text-subtle">@{profile.handle}</p>
              </div>
            </div>
            <div className="my-1 h-px bg-line" />
            {[
              { href: "/profile", icon: User, label: "Profile" },
              { href: "/saved", icon: Bookmark, label: `Saved components${savedCount ? ` (${savedCount})` : ""}` },
              { href: "/saved#recent", icon: Clock, label: "Recently viewed" },
              { href: "/profile#settings", icon: Settings2, label: "Settings" },
            ].map((i) => (
              <Link key={i.href} href={i.href} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-muted hover:bg-white/5 hover:text-fg">
                <i.icon size={15} /> {i.label}
              </Link>
            ))}
            <div className="my-1 h-px bg-line" />
            <button
              onClick={() => {
                actions.clearRecent();
                toast("Recently viewed cleared");
                setOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-muted hover:bg-white/5 hover:text-fg"
            >
              <Trash2 size={15} /> Clear history
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TopNav() {
  const pathname = usePathname();
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const savedCount = useStore((s) => s.saved.length);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobile(false);
  }
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <header className={cn("sticky top-0 z-40 w-full border-b transition-colors duration-300", scrolled || pathname !== "/" ? "border-line bg-bg/80 backdrop-blur-xl" : "border-transparent bg-transparent")}>
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-6 px-4 md:px-6">
        <Logo />
        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={cn("relative rounded-lg px-3 py-1.5 text-[13.5px] transition-colors", isActive(n.href) ? "text-fg" : "text-muted hover:text-fg")}>
              {isActive(n.href) && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-lg bg-white/[.07]" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
              <span className="relative">{n.label}</span>
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={openCommandPalette} className="hidden h-9 w-56 items-center gap-2 rounded-lg border border-line bg-white/[.03] px-3 text-[13px] text-subtle transition hover:border-line-strong hover:text-muted md:flex">
            <Search size={14} />
            <span className="flex-1 text-left">Search components…</span>
            <Kbd>⌘K</Kbd>
          </button>
          <button onClick={openCommandPalette} aria-label="Search" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-fg md:hidden">
            <Search size={17} />
          </button>
          <Link href="/saved" aria-label="Saved components" className="relative grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-fg">
            <Bookmark size={17} />
            {savedCount > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[9.5px] font-semibold text-white">{savedCount}</span>}
          </Link>
          <ProfileMenu />
          <button aria-label="Open menu" onClick={() => setMobile(true)} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-fg lg:hidden">
            <Menu size={18} />
          </button>
        </div>
      </div>
      <AnimatePresence>
        {mobile && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm lg:hidden" onClick={() => setMobile(false)}>
            <motion.nav
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 400, damping: 40 }}
              className="absolute right-0 top-0 flex h-full w-72 flex-col border-l border-line bg-panel p-4"
              onClick={(e) => e.stopPropagation()}
              aria-label="Mobile"
            >
              <div className="mb-6 flex items-center justify-between">
                <Logo />
                <button aria-label="Close menu" onClick={() => setMobile(false)} className="rounded-lg p-2 text-muted hover:bg-white/5">
                  <X size={18} />
                </button>
              </div>
              {[...NAV, { href: "/saved", label: "Saved" }, { href: "/profile", label: "Profile" }].map((n) => (
                <Link key={n.href} href={n.href} className={cn("rounded-lg px-3 py-2.5 text-[15px]", isActive(n.href) ? "bg-white/[.07] text-fg" : "text-muted")}>
                  {n.label}
                </Link>
              ))}
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
