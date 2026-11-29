import { InterviewSession } from "@/components/interview/interview-session";
import { PageHeader } from "@/components/page-header";
import { getLatestProfile, listInterviews } from "@/lib/db/queries";
import { answeredScenarios } from "@/lib/interview";
import { requireConsentedUser } from "@/lib/session";

export default async function InterviewPage() {
  const user = await requireConsentedUser();
  const [sessions, profile] = await Promise.all([listInterviews(user.id), getLatestProfile(user.id)]);
  return (
    <div className="space-y-10">
      <PageHeader tag="step 1 of 5" title="Voice interview">
        Up to five short questions, about two minutes each. Your voice is transcribed live and the recording is never stored. Only the text transcript is saved to your account and sent to our AI model provider to build your profile.
      </PageHeader>
      <InterviewSession initialAnswered={answeredScenarios(sessions.map((s) => s.scenarioSegments))} hasProfile={!!profile} />
    </div>
  );
}
