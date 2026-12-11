import { redirect } from "next/navigation";
import { ConfirmButton } from "@/components/settings/confirm-button";
import { Wordmark } from "@/components/wordmark";
import { deleteAccountAction } from "@/app/(app)/settings/actions";
import { getLatestConsent, recordConsent } from "@/lib/db/queries";
import { CONSENT_VERSION, requireUser } from "@/lib/session";
import { btnPrimary, card, h1, tray } from "@/lib/ui";

const SCOPES = {
  recording: "Timbre records a voice interview of about 10 minutes. Audio is used only for live transcription and is never stored.",
  transcription: "Your answers are transcribed and the transcript is saved to your account.",
  modelProviders: "Your transcript and writing samples are sent to an AI model provider (Anthropic or OpenAI) to build your profile and to write playground drafts.",
  connectedApps: "If you connect an AI app such as Claude or Codex, that app can read your voices' rules and the quotes they came from, and suggest changes. Suggestions change nothing until you approve them in Timbre. You can disconnect an app at any time from settings.",
  retention: "Transcripts, samples and profiles stay until you delete them. You can delete each one, or your whole account, from settings.",
} as const;

const TITLES: Record<keyof typeof SCOPES, string> = {
  recording: "Recording",
  transcription: "Transcription",
  modelProviders: "Model providers",
  connectedApps: "Connected AI apps",
  retention: "Retention",
};

async function accept() {
  "use server";
  const user = await requireUser();
  await recordConsent(user.id, CONSENT_VERSION, Object.fromEntries(Object.keys(SCOPES).map((k) => [k, true])));
  redirect("/onboarding");
}

export default async function ConsentPage() {
  const user = await requireUser();
  if ((await getLatestConsent(user.id))?.version === CONSENT_VERSION) redirect("/onboarding");

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8">
      <Wordmark />
      <div className="animate-fade-up mt-14 space-y-4">
        <h1 className={h1}>Before we start</h1>
        <p className="text-[17px] text-muted">Here is exactly what Timbre does with your data.</p>
      </div>
      <ul className={`${tray} mt-10 grid gap-3 sm:grid-cols-2`}>
        {(Object.keys(SCOPES) as (keyof typeof SCOPES)[]).map((key) => (
          <li key={key} className={`${card} p-6`}>
            <p className="font-semibold text-ink">{TITLES[key]}</p>
            <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{SCOPES[key]}</p>
          </li>
        ))}
      </ul>
      <form action={accept} className="mt-8 flex flex-wrap items-center justify-between gap-5">
        <label className="flex items-start gap-3 text-ink">
          <input type="checkbox" name="agree" required className="mt-1 size-5 accent-[var(--color-ember-700)]" />
          <span>I understand and agree to the above.</span>
        </label>
        <button type="submit" className={btnPrimary}>Continue</button>
      </form>
      <div className="mt-14 border-t border-line pt-6">
        <p className="mb-3 text-sm text-muted">Don&rsquo;t agree? You can delete your account and anything stored with it instead.</p>
        <ConfirmButton action={deleteAccountAction} label="Delete my account" confirm="Yes, delete everything" />
      </div>
    </div>
  );
}
