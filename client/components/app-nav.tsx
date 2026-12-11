"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const LINKS = [
  ["/onboarding", "Steps"],
  ["/interview", "Interview"],
  ["/samples", "Samples"],
  ["/review", "Review"],
  ["/playground", "Playground"],
  ["/export", "Export"],
  ["/connect", "Connect"],
  ["/settings", "Settings"],
] as const;

export function AppNav() {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);

  // On narrow screens the links scroll sideways; keep the current one in view.
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [path]);

  return (
    <nav
      ref={nav}
      aria-label="Main"
      className="flex min-w-0 flex-1 gap-1 overflow-x-auto [mask-image:linear-gradient(90deg,transparent,#000_16px,#000_calc(100%-24px),transparent)] [scrollbar-width:none] lg:justify-center lg:[mask-image:none]"
    >
      {LINKS.map(([href, label]) => {
        // /building is part of the samples step.
        const current = path === href || (href === "/samples" && path === "/building");
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${current ? "bg-ink text-white" : "text-muted hover:bg-chip hover:text-ink"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
