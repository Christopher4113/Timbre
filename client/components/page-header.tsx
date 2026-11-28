import type { ReactNode } from "react";
import { chip, h1, lede } from "@/lib/ui";

/** Tag chip, display headline and lede shared by every signed-in page. */
export function PageHeader({ tag, title, children }: { tag: string; title: string; children?: ReactNode }) {
  return (
    <header className="animate-fade-up space-y-4">
      <span className={chip}>{`// ${tag} //`}</span>
      <h1 className={h1}>{title}</h1>
      {children && <div className={lede}>{children}</div>}
    </header>
  );
}
