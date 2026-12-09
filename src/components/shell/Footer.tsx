import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-12 md:grid-cols-[1.5fr_1fr_1fr_1fr] md:px-6">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">World-class animated components for websites, videos, presentations and your own design systems.</p>
          <p className="mt-6 text-xs text-subtle">figmassets.com · Not affiliated with Figma, Inc.</p>
        </div>
        {[
          { title: "Library", links: [["/explore", "Explore"], ["/components", "All components"], ["/collections", "Collections"], ["/saved", "Saved"]] },
          { title: "Build", links: [["/create", "Create workspace"], ["/import", "Import wizard"], ["/docs#schema", "Component schema"]] },
          { title: "Resources", links: [["/docs", "Documentation"], ["/docs#export", "Export formats"], ["/docs#security", "Security model"]] },
        ].map((col) => (
          <div key={col.title}>
            <p className="mb-3 text-xs font-medium uppercase tracking-[.14em] text-subtle">{col.title}</p>
            <ul className="space-y-2">
              {col.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-muted hover:text-fg">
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
