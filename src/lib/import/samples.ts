export const SAMPLES = {
  claudeReact: `import { motion } from "motion/react";

type GlowBadgeProps = {
  label?: string;
  color?: string;
  pulse?: boolean;
  size?: "sm" | "md" | "lg";
  speed?: number;
};

// Generated with Claude Code
export default function GlowBadge({
  label = "Shipping today",
  color = "#0acf83",
  pulse = true,
  size = "md",
  speed = 1.6,
}: GlowBadgeProps) {
  const pad = { sm: "4px 10px", md: "6px 14px", lg: "9px 18px" }[size];
  return (
    <motion.span
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      style={{
        display: "inline-flex", alignItems: "center", gap: 8, padding: pad, borderRadius: 999,
        border: \`1px solid \${color}55\`, background: \`\${color}14\`, color,
        fontSize: size === "lg" ? 16 : 13, fontWeight: 600, fontFamily: "system-ui",
      }}
    >
      <span style={{ position: "relative", width: 8, height: 8 }}>
        <span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: color }} />
        {pulse && (
          <motion.span
            animate={{ scale: [1, 2.6], opacity: [0.6, 0] }}
            transition={{ duration: speed, repeat: Infinity }}
            style={{ position: "absolute", inset: 0, borderRadius: "50%", background: color }}
          />
        )}
      </span>
      {label}
    </motion.span>
  );
}
`,
  figmaMake: `import imgAvatar from "figma:asset/3f2a9c81d.png";

interface StatCardProps {
  title?: string;
  value?: string;
  delta?: string;
  accent?: string;
  trendUp?: boolean;
  progress?: number;
}

export default function StatCard({
  title = "Monthly revenue",
  value = "$48.2k",
  delta = "+12.4%",
  accent = "#a259ff",
  trendUp = true,
  progress = 66,
}: StatCardProps) {
  return (
    <div className="w-72 rounded-2xl border border-white/10 bg-zinc-900 p-5 font-sans shadow-xl">
      <p className="text-sm text-zinc-400">{title}</p>
      <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
      <div className="mt-4 flex items-center gap-2">
        <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: accent + "22", color: accent }}>
          {trendUp ? "▲" : "▼"} {delta}
        </span>
        <span className="text-xs text-zinc-500">vs last month</span>
      </div>
      <div className="mt-4 h-1.5 rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all" style={{ width: progress + "%", background: accent }} />
      </div>
    </div>
  );
}
`,
  html: `<div class="ripple-btn"><button>Click for ripple</button></div>

<style>
  :root {
    --primary-color: #1abcfe;
    --text-color: #04121a;
    --radius: 14px;
    --label-size: 16px;
  }
  .ripple-btn button {
    position: relative; overflow: hidden; padding: 14px 28px; border: 0;
    border-radius: var(--radius); background: var(--primary-color); color: var(--text-color);
    font: 600 var(--label-size) system-ui; cursor: pointer;
  }
  .ripple-btn .r {
    position: absolute; border-radius: 50%; transform: scale(0);
    animation: rip .6s linear; background: rgba(255,255,255,.6);
  }
  @keyframes rip { to { transform: scale(4); opacity: 0; } }
</style>

<script>
  document.querySelector(".ripple-btn button").addEventListener("click", function (e) {
    const r = document.createElement("span");
    const d = Math.max(this.clientWidth, this.clientHeight);
    const b = this.getBoundingClientRect();
    r.className = "r";
    r.style.width = r.style.height = d + "px";
    r.style.left = e.clientX - b.left - d / 2 + "px";
    r.style.top = e.clientY - b.top - d / 2 + "px";
    this.appendChild(r);
    setTimeout(() => r.remove(), 600);
  });
</script>
`,
  json: `{
  "id": "glass-card-001",
  "name": "Glass Card",
  "version": "1.0.0",
  "category": "cards",
  "source": { "type": "custom", "platform": "platform" },
  "description": "A glassmorphism card component",
  "preview": { "width": 500, "height": 320, "background": "linear-gradient(135deg,#a259ff,#1abcfe)" },
  "props": {
    "title": { "type": "text", "default": "Hello glass" },
    "background": { "type": "color", "default": "#ffffff", "value": "#ffffff" },
    "blur": { "type": "slider", "min": 0, "max": 40, "step": 1, "default": 16, "value": 16 },
    "borderRadius": { "type": "slider", "min": 0, "max": 40, "default": 20, "value": 20 },
    "opacity": { "type": "slider", "min": 0, "max": 100, "default": 20, "value": 20 }
  },
  "export": { "formats": ["json", "react", "html", "css"] }
}
`,
};
