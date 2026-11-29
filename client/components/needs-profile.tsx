import Link from "next/link";
import { Waveform } from "@/components/waveform";
import { btnPrimary, btnSecondary, card } from "@/lib/ui";

/** Empty state for pages that need a built profile. */
export function NeedsProfile({ title = "Build a profile first." }: { title?: string }) {
  return (
    <div className={`${card} flex flex-col items-start gap-4 p-8 sm:p-10`}>
      <Waveform bars={28} className="h-10 w-44" />
      <p className="text-[22px] font-semibold tracking-[-0.01em] text-ink">{title}</p>
      <p className="max-w-md text-muted">Answer a question or more in the voice interview, or add three or more things you wrote, and Timbre builds your profile in about a minute.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Link href="/interview" className={btnPrimary}>Start the interview</Link>
        <Link href="/samples" className={btnSecondary}>Add writing samples</Link>
      </div>
    </div>
  );
}
