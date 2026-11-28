import { NeedsProfile } from "@/components/needs-profile";
import { PageHeader } from "@/components/page-header";
import { ReviewEditor } from "@/components/review/review-editor";
import { getLatestProfile } from "@/lib/db/queries";
import { VoiceProfile } from "@/lib/schema";
import { requireConsentedUser } from "@/lib/session";

export default async function ReviewPage() {
  const user = await requireConsentedUser();
  const row = await getLatestProfile(user.id);

  return (
    <div className="space-y-10">
      <PageHeader tag="step 4 of 6" title="Review your voice">
        Each rule shows the words it came from. Keep the ones that sound like you, rewrite the ones that are close, and delete the rest. Saving creates a new version; old versions are never overwritten.
      </PageHeader>
      {row ? <ReviewEditor initial={VoiceProfile.parse(row.data)} version={row.version} /> : <NeedsProfile title="You don't have a profile yet." />}
    </div>
  );
}
