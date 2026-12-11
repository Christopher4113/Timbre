import { NeedsProfile } from "@/components/needs-profile";
import { PageHeader } from "@/components/page-header";
import { ReviewEditor } from "@/components/review/review-editor";
import Link from "next/link";
import { getLatestProfile, listPendingSuggestions } from "@/lib/db/queries";
import { VoiceProfile } from "@/lib/schema";
import { requireConsentedUser } from "@/lib/session";
import { activeVoice } from "@/lib/voices";

export default async function ReviewPage() {
  const user = await requireConsentedUser();
  const voice = await activeVoice(user.id);
  const [row, suggestions] = await Promise.all([getLatestProfile(voice), listPendingSuggestions(user.id)]);
  const forVoice = suggestions.filter((s) => s.voiceId === voice.id).length;

  return (
    <div className="space-y-10">
      <PageHeader tag={`${voice.name} · step 3 of 5`} title="Review your voice">
        Each rule shows the words it came from. Keep the ones that sound like you, rewrite the ones that are close, and delete the rest. Saving creates a new version; old versions are never overwritten.
      </PageHeader>
      {forVoice > 0 && (
        <Link href="/suggestions" className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-ember-500/30 bg-ember-50 px-5 py-4 text-ember-800 hover:border-ember-500">
          <span className="font-medium">A connected app suggested {forVoice === 1 ? "a change" : `${forVoice} changes`} to this voice.</span>
          <span className="text-sm font-semibold underline underline-offset-4">Review</span>
        </Link>
      )}
      {row ? <ReviewEditor key={voice.id} initial={VoiceProfile.parse(row.data)} version={row.version} /> : <NeedsProfile title="You don't have a profile yet." />}
    </div>
  );
}
