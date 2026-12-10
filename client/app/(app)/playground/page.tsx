import { NeedsProfile } from "@/components/needs-profile";
import { PageHeader } from "@/components/page-header";
import { Playground } from "@/components/playground/playground";
import { countComparisons, getLatestProfile } from "@/lib/db/queries";
import { requireConsentedUser } from "@/lib/session";
import { activeVoice } from "@/lib/voices";

export default async function PlaygroundPage() {
  const user = await requireConsentedUser();
  const voice = await activeVoice(user.id);
  const [profile, counts] = await Promise.all([getLatestProfile(voice), countComparisons(user.id)]);

  return (
    <div className="space-y-10">
      <PageHeader tag={`${voice.name} · ${counts.picked} ${counts.picked === 1 ? "task" : "tasks"} done`} title="Playground">
        Give it something you actually need to write. You&rsquo;ll get two drafts in random order: one uses your profile, one doesn&rsquo;t. Same model, same settings. Pick the one that sounds more like you. Try at least three tasks.
      </PageHeader>
      {profile ? <Playground /> : <NeedsProfile />}
    </div>
  );
}
