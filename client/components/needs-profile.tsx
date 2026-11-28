import Link from "next/link";
import { Waveform } from "@/components/waveform";
import { btnPrimary, card } from "@/lib/ui";

/** Empty state for pages that need a built profile. */
export function NeedsProfile({ title = "Build a profile first." }: { title?: string }) {
  return (
    <div className={`${card} flex flex-col items-start gap-4 p-8 sm:p-10`}>
      <Waveform bars={28} className="h-10 w-44" />
      <p className="text-[22px] font-semibold tracking-[-0.01em] text-ink">{title}</p>
      <p className="max-w-md text-muted">Add three or more things you wrote and Timbre builds your profile in about a minute.</p>
      <Link href="/samples" className={`${btnPrimary} mt-2`}>Add writing samples</Link>
    </div>
  );
}
