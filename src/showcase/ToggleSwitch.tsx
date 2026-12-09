"use client";
import { useState } from "react";

export type ToggleSwitchProps = {
  label?: string;
  width?: number;
  onColor?: string;
  offColor?: string;
  knobColor?: string;
  bounce?: boolean;
  defaultOn?: boolean;
};

export default function ToggleSwitch({
  label = "Enable motion",
  width = 64,
  onColor = "#0acf83",
  offColor = "#2a2a33",
  knobColor = "#ffffff",
  bounce = true,
  defaultOn = true,
}: ToggleSwitchProps) {
  const [on, setOn] = useState(defaultOn);
  const height = width * 0.56;
  const knob = height - 8;
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 14, color: "#ededf0", fontSize: 15, cursor: "pointer", userSelect: "none" }}>
      <button
        role="switch"
        aria-checked={on}
        onClick={() => setOn(!on)}
        style={{ position: "relative", width, height, borderRadius: height, background: on ? onColor : offColor, border: 0, cursor: "pointer", transition: "background .3s", padding: 0 }}
      >
        <span
          style={{
            position: "absolute",
            top: 4,
            left: on ? width - knob - 4 : 4,
            width: knob,
            height: knob,
            borderRadius: "50%",
            background: knobColor,
            boxShadow: "0 2px 8px rgba(0,0,0,.35)",
            transition: `left .35s ${bounce ? "cubic-bezier(.5,1.8,.4,.8)" : "ease"}`,
          }}
        />
      </button>
      {label}
    </label>
  );
}
