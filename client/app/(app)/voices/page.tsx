import { PageHeader } from "@/components/page-header";
import { NewVoiceForm } from "@/components/voices/new-voice-form";
import { VoiceCard } from "@/components/voices/voice-card";
import { listVoiceSummaries } from "@/lib/db/queries";
import { requireConsentedUser } from "@/lib/session";
import { getStarter, STARTERS } from "@/lib/starters";
import { tray } from "@/lib/ui";
import { activeVoice, MAX_VOICES } from "@/lib/voices";

export default async function VoicesPage() {
  const user = await requireConsentedUser();
  const [active, voices] = await Promise.all([activeVoice(user.id), listVoiceSummaries(user.id)]);
  const full = voices.length >= MAX_VOICES;

  return (
    <div className="space-y-12">
      <PageHeader tag="voices" title="One you, many voices.">
        You don&rsquo;t text your friends the way you email your manager. Make a voice for each, from a starter with questions aimed at that setting, or from blank. Each voice has its own interview, samples, rules and export.
      </PageHeader>

      <section aria-labelledby="yours-h" className={tray}>
        <div className="flex items-baseline justify-between px-3 pb-3 pt-2">
          <h2 id="yours-h" className="text-lg font-semibold text-ink">Your voices</h2>
          <span className="font-mono text-[13px] text-muted">{voices.length} / {MAX_VOICES}</span>
        </div>
        <ul className="grid gap-3 md:grid-cols-2">
          {voices.map((v) => (
            <VoiceCard
              key={v.id}
              voice={{ id: v.id, name: v.name, starter: getStarter(v.starter).name, version: v.version, samples: v.samples }}
              active={v.id === active.id}
              canDuplicate={!full}
            />
          ))}
        </ul>
      </section>

      <NewVoiceForm
        starters={STARTERS.map((s) => ({ id: s.id, name: s.name, tagline: s.tagline, questions: s.questions.map((q) => q.label) }))}
        disabled={full}
      />
    </div>
  );
}
