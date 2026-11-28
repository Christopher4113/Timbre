"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/onboarding", "Steps"],
  ["/interview", "Interview"],
  ["/samples", "Samples"],
  ["/review", "Review"],
  ["/playground", "Playground"],
  ["/export", "Export"],
  ["/settings", "Settings"],
] as const;

export function AppNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {LINKS.map(([href, label]) => {
        // /building is part of the samples step.
        const current = path === href || (href === "/samples" && path === "/building");
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={`py-1 underline-offset-[6px] ${current ? "font-medium text-ink underline decoration-ink decoration-1" : "text-muted hover:text-ink"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
