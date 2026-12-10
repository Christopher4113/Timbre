import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { PublishButton } from "@/components/publish-button";
import { VoiceSwitcher } from "@/components/voice-switcher";
import { Wordmark } from "@/components/wordmark";
import { auth } from "@/lib/auth";
import { publishState } from "@/lib/build-profile";
import { listVoices } from "@/lib/db/queries";
import { requireConsentedUser } from "@/lib/session";
import { activeVoice } from "@/lib/voices";
import { btnInk } from "@/lib/ui";

async function signOut() {
  "use server";
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}

// Every page in (app) requires a signed-in user who accepted the current consent.
// Pages and route handlers that touch data still check again (lib/session.ts).
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireConsentedUser();
  const voice = await activeVoice(user.id);
  const [publish, voices] = await Promise.all([publishState(voice), listVoices(user.id)]);
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6 sm:pt-4">
        <div className="mx-auto flex max-w-[1200px] items-center gap-3 rounded-full border border-white/70 bg-white/80 py-1.5 pl-5 pr-1.5 shadow-soft backdrop-blur-xl">
          <Wordmark className="shrink-0" />
          <AppNav />
          <VoiceSwitcher voices={voices.map((v) => ({ id: v.id, name: v.name }))} activeId={voice.id} />
          {/* Before the first build there's nothing to publish; Samples and Interview handle that. */}
          {(publish.hasProfile || publish.jobId) && <PublishButton state={publish} />}
          <form action={signOut} className="shrink-0">
            <button type="submit" title={`Signed in as ${user.email}`} className={btnInk}>Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-28 pt-10 sm:px-8 sm:pt-16">{children}</main>
    </div>
  );
}
