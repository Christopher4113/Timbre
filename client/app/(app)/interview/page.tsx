import { InterviewSession } from "@/components/interview/interview-session";
import { PageHeader } from "@/components/page-header";
import { requireConsentedUser } from "@/lib/session";

export default async function InterviewPage() {
  await requireConsentedUser();
  return (
    <div className="space-y-10">
      <PageHeader tag="step 1 of 6" title="Voice interview">
        About ten minutes. Your voice is transcribed live and the recording is never stored. Only the text transcript is saved to your account and sent to our AI model provider to build your profile.
      </PageHeader>
      <InterviewSession />
    </div>
  );
}
