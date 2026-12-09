"use client";
import { useState } from "react";

export type SearchBarProps = {
  placeholder?: string;
  suggestions?: string;
  width?: number;
  expandedWidth?: number;
  accent?: string;
  background?: string;
  radius?: number;
  showShortcut?: boolean;
};

export default function SearchBar({
  placeholder = "Search components…",
  suggestions = "Aurora background\nBlur text\nMagnetic button\nGlass card",
  width = 280,
  expandedWidth = 420,
  accent = "#a259ff",
  background = "#111118",
  radius = 14,
  showShortcut = true,
}: SearchBarProps) {
  const [focused, setFocused] = useState(false);
  const [q, setQ] = useState("");
  const list = suggestions.split("\n").map((s) => s.trim()).filter(Boolean).filter((s) => s.toLowerCase().includes(q.toLowerCase()));
  return (
    <div style={{ position: "relative", width: focused ? expandedWidth : width, transition: "width .35s cubic-bezier(.2,.8,.2,1)", maxWidth: "100%" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "12px 14px",
          borderRadius: radius,
          background,
          border: `1px solid ${focused ? accent : "rgba(255,255,255,.1)"}`,
          boxShadow: focused ? `0 0 0 4px ${accent}33` : "none",
          transition: "border-color .2s, box-shadow .2s",
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9a9aa6" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 120)}
          placeholder={placeholder}
          aria-label={placeholder}
          style={{ flex: 1, background: "transparent", border: 0, outline: "none", color: "#ededf0", fontSize: 14 }}
        />
        {showShortcut && <kbd style={{ fontSize: 11, color: "#9a9aa6", border: "1px solid rgba(255,255,255,.12)", borderRadius: 6, padding: "2px 6px" }}>⌘K</kbd>}
      </div>
      {focused && list.length > 0 && (
        <ul style={{ position: "absolute", top: "calc(100% + 8px)", left: 0, right: 0, margin: 0, padding: 6, listStyle: "none", background, border: "1px solid rgba(255,255,255,.1)", borderRadius: radius, zIndex: 5 }}>
          {list.map((s) => (
            <li key={s}>
              <button onMouseDown={() => setQ(s)} style={{ width: "100%", textAlign: "left", padding: "8px 10px", borderRadius: radius - 6, background: "transparent", border: 0, color: "#ededf0", fontSize: 13, cursor: "pointer" }}>
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
