import Link from "next/link";

/**
 * The Figma Assets mark: a riff on the familiar 2×3 design-tool grid.
 * The circle becomes a creative "sparkle", and the empty bottom-right slot is
 * finally filled — with a gem. The missing piece is the asset.
 */
export function LogoMark({ size = 28, animated = true, className = "" }: { size?: number; animated?: boolean; className?: string }) {
  return (
    <svg
      width={(size * 38) / 57}
      height={size}
      viewBox="-1 -1 40 59"
      className={`fa-logo ${animated ? "fa-logo-anim" : ""} ${className}`}
      aria-hidden
    >
      <path className="p1" d="M18.5 0H9.5a9.5 9.5 0 0 0 0 19h9z" fill="#F24E1E" />
      <path className="p2" d="M19.5 0h9a9.5 9.5 0 0 1 0 19h-9z" fill="#FF7262" />
      <path className="p3" d="M18.5 20H9.5a9 9 0 0 0 0 18h9z" fill="#A259FF" />
      <path
        className="p4"
        d="M28.5 19.5c.75 5.9 2.6 7.75 8.5 8.5-5.9.75-7.75 2.6-8.5 8.5-.75-5.9-2.6-7.75-8.5-8.5 5.9-.75 7.75-2.6 8.5-8.5z"
        fill="#1ABCFE"
      />
      <path className="p5" d="M18.5 39H9.5a9.25 9.25 0 1 0 9 9.25z" fill="#0ACF83" />
      <path className="p6" d="M27 41.9Q28.5 40.4 30 41.9L34.6 46.5Q36.1 48 34.6 49.5L30 54.1Q28.5 55.6 27 54.1L22.4 49.5Q20.9 48 22.4 46.5Z" fill="#FFC83D" />
      <style>{`
        .fa-logo path { transition: transform .45s cubic-bezier(.34,1.56,.64,1); transform-box: fill-box; transform-origin: center; }
        .fa-logo-anim:hover .p1 { transform: translate(-1.5px,-1.5px); }
        .fa-logo-anim:hover .p2 { transform: translate(1.5px,-1.5px); }
        .fa-logo-anim:hover .p3 { transform: translateX(-1.5px); }
        .fa-logo-anim:hover .p4 { transform: rotate(90deg) scale(1.15); }
        .fa-logo-anim:hover .p5 { transform: translate(-1.5px,1.5px); }
        .fa-logo-anim:hover .p6 { transform: rotate(90deg) scale(1.2); }
      `}</style>
    </svg>
  );
}

export function Logo({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="group flex items-center gap-2.5" aria-label="Figma Assets home">
      <LogoMark size={26} />
      {!compact && (
        <span className="text-[15px] font-semibold tracking-tight text-fg">
          Figma<span className="text-muted transition-colors group-hover:text-fg"> Assets</span>
        </span>
      )}
    </Link>
  );
}
