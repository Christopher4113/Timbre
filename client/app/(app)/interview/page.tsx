import { InterviewSession } from "@/components/interview/interview-session";
import { PageHeader } from "@/components/page-header";
import { getLatestProfile, listInterviews } from "@/lib/db/queries";
import { answeredFor } from "@/lib/build-profile";
import { requireConsentedUser } from "@/lib/session";
import { getStarter } from "@/lib/starters";
import { activeVoice } from "@/lib/voices";

export default async function InterviewPage() {
  const user = await requireConsentedUser();
  const voice = await activeVoice(user.id);
  const [sessions, profile] = await Promise.all([listInterviews(voice), getLatestProfile(voice)]);
  const starter = getStarter(voice.starter);
  return (
    <div className="space-y-10">
      <PageHeader tag={`${voice.name} · step 1 of 5`} title="Voice interview">
        Up to five short questions, about two minutes each. Your voice is transcribed live and the recording is never stored. Only the text transcript is saved to your account and sent to our AI model provider to build your profile.
      </PageHeader>
      <InterviewSession key={voice.id} voiceId={voice.id} starter={{ questions: starter.questions, topic: starter.topic }} initialAnswered={answeredFor(voice, sessions)} hasProfile={!!profile} />
    </div>
  );
}
