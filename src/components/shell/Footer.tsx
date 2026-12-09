import Link from "next/link";
import { Logo } from "./Logo";

const GROUPS = [
  {
    title: "Library",
    links: [
      ["/explore", "Explore"],
      ["/components", "All components"],
      ["/saved", "Saved"],
    ],
  },
  {
    title: "Resources",
    links: [
      ["/docs", "Documentation"],
      ["/docs#export", "Export formats"],
      ["/docs#schema", "Component schema"],
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-bg-elev">
      <div className="mx-auto grid w-full max-w-[1440px] gap-10 px-4 py-12 md:grid-cols-[2fr_1fr_1fr] md:px-6">
        <div>
          <Logo />
          <p className="mt-3 max-w-sm text-sm leading-6 text-muted">Animated components for websites, videos and presentations, ready to tweak and export.</p>
          <p className="mt-6 text-xs text-subtle">figmassets.com is not affiliated with Figma, Inc.</p>
        </div>
        {GROUPS.map((col) => (
          <div key={col.title}>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[.14em] text-subtle">{col.title}</p>
            <ul className="space-y-2">
              {col.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-muted transition-colors hover:text-fg">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  );
}
