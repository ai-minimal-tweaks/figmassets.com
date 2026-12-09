"use client";
import { createElement, useState, type CSSProperties } from "react";
import type { DeclarativeNode, PropValues } from "../schema";
import { evalWhen, interpolate, listItems, resolveStyle, safeSrc, TAGS } from "./interpolate";

/**
 * Renders a declarative component tree using a fixed, trusted set of primitives.
 * No user-provided code is executed: text is rendered as text, styles are
 * whitelisted and URL sources are validated.
 */
export function DeclarativeRenderer({ tree, values }: { tree: DeclarativeNode; values: PropValues }) {
  return <Node node={tree} values={values} />;
}

function Node({ node, values }: { node: DeclarativeNode; values: PropValues }) {
  const [hover, setHover] = useState(false);
  if (!evalWhen(node.when, values)) return null;
  const base = resolveStyle(node.style, values);
  const style = (hover && node.hoverStyle ? { ...base, ...resolveStyle(node.hoverStyle, values) } : base) as CSSProperties;
  const hoverProps = node.hoverStyle
    ? { onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false) }
    : {};
  const tag = TAGS[node.type];

  switch (node.type) {
    case "image": {
      const src = safeSrc(interpolate(node.src, values));
      if (!src) return <div style={{ ...style, display: "grid", placeItems: "center", color: "#6b6b78", fontSize: 11 }}>img</div>;
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={src} alt={interpolate(node.alt, values)} style={style} referrerPolicy="no-referrer" {...hoverProps} />;
    }
    case "input":
      return <input placeholder={interpolate(node.placeholder, values)} style={style} aria-label={interpolate(node.placeholder, values) || "input"} {...hoverProps} />;
    case "divider":
      return <hr style={style} />;
    case "list": {
      const itemStyle = resolveStyle(node.itemStyle, values) as CSSProperties;
      const markerStyle = resolveStyle(node.markerStyle, values) as CSSProperties;
      return (
        <ul style={style} {...hoverProps}>
          {listItems(node.items, values).map((item, i) => (
            <li key={i} style={itemStyle}>
              {node.marker && <span style={markerStyle}>{node.marker}</span>}
              {item}
            </li>
          ))}
        </ul>
      );
    }
    default:
      return createElement(
        tag,
        { style, ...(node.type === "button" ? { type: "button" } : {}), ...hoverProps },
        node.text !== undefined ? interpolate(node.text, values) : null,
        node.children?.map((child, i) => <Node key={i} node={child} values={values} />),
      );
  }
}
