import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Waveform } from "@/components/waveform";
import { Wordmark } from "@/components/wordmark";
import { getUser } from "@/lib/session";
import { btnSecondary, card, chip } from "@/lib/ui";

const steps = [
  { title: "Talk for ten minutes", body: "A voice agent walks you through a few everyday situations: introducing yourself, explaining something, disagreeing, telling a story. It listens for how you reason, not how you sound." },
  { title: "Paste what you wrote", body: "Three to ten real pieces: an email, a cover letter, a Slack message. Tag each one so Timbre knows the context." },
  { title: "Read every rule", body: "Each rule shows the quotes it came from and how sure we are. Keep it, rewrite it or delete it. Nothing is hidden." },
  { title: "Take it with you", body: "Download a SKILL.md for Claude, or copy a block into ChatGPT custom instructions. Your voice, wherever you write." },
];

const features = [
  {
    title: "Learns from how you speak",
    body: "Talking is faster and less guarded than writing. The interview catches how you open, explain and push back.",
    art: "/assets/card-lines-flow-ember.webp",
    dark: false,
  },
  {
    title: "Every rule shows its evidence",
    body: "No black box. Each rule lists the exact words it came from, with a confidence level you can overrule.",
    art: "/assets/card-lines-twist-dusk.webp",
    dark: false,
  },
  {
    title: "Export anywhere",
    body: "A SKILL.md for Claude, a block for ChatGPT, or plain text for any tool that takes instructions.",
    art: "/assets/card-lines-orbit-acid.webp",
    dark: true,
  },
];

const privacy = [
  ["Audio", "Never stored. The interview is transcribed and the recording is discarded."],
  ["Model providers", "Your transcript and samples are sent to an AI model provider to build the profile and generate drafts. Nothing else."],
  ["Deletion", "Delete transcripts, samples, profiles or your whole account from settings, any time."],
  ["Your name", "Timbre never sends anything on your behalf. It only writes drafts for you to read."],
];

export default async function Home({ searchParams }: PageProps<"/">) {
  // Signed-in users go to the app. DB check, not the cookie, so a stale cookie still sees the landing page.
  if (await getUser()) redirect("/consent");
  const { deleted } = await searchParams;

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6 sm:pt-4">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 rounded-full border border-white/70 bg-white/80 py-1.5 pl-5 pr-1.5 shadow-soft backdrop-blur-xl">
          <Wordmark />
          <nav aria-label="Sections" className="hidden gap-1 text-sm font-medium text-muted md:flex">
            <a href="#how" className="rounded-full px-3.5 py-2 hover:bg-chip hover:text-ink">How it works</a>
            <a href="#demo" className="rounded-full px-3.5 py-2 hover:bg-chip hover:text-ink">Blind test</a>
            <a href="#privacy" className="rounded-full px-3.5 py-2 hover:bg-chip hover:text-ink">Privacy</a>
            <Link href="/sample" className="rounded-full px-3.5 py-2 hover:bg-chip hover:text-ink">Sample</Link>
          </nav>
          <Link href="/login" className="inline-flex min-h-10 items-center rounded-full bg-ember-deep px-5 text-sm font-bold text-white transition-shadow hover:shadow-glow-ember">
            Sign in
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="mesh-ember pointer-events-none absolute -top-40 right-[-20%] h-[640px] w-[80%] rounded-full opacity-30 blur-3xl" />
          <div className="relative mx-auto grid w-full max-w-[1200px] items-center gap-12 px-4 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pb-28 lg:pt-24">
            <div className="animate-fade-up">
              {deleted && (
                <p role="status" className="mb-8 w-fit rounded-full border border-line bg-surface px-4 py-2 text-sm text-muted">
                  Your account and all its data are deleted.
                </p>
              )}
              <h1 className="font-display text-[56px] font-bold leading-[0.95] tracking-[-0.045em] text-ink sm:text-[88px] xl:text-[104px]">
                AI that writes like <span className="text-ember-gradient">you.</span>
              </h1>
              <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted">
                A ten-minute conversation and a few things you wrote teach any AI your voice. Read every rule, edit it, and take it into ChatGPT, Claude and the tools you already use.
              </p>
              <div id="start" className="mt-10 scroll-mt-28 space-y-4">
                <form action="/signup" className="w-full max-w-lg">
                  <div className="flex flex-col gap-2 rounded-[30px] border border-line bg-surface p-1.5 shadow-soft transition-shadow focus-within:border-ember-500 focus-within:ring-4 focus-within:ring-ember-500/15 sm:flex-row sm:rounded-full">
                    <label htmlFor="hero-email" className="sr-only">Email</label>
                    <input id="hero-email" name="email" type="email" maxLength={254} autoComplete="email" placeholder="you@example.com" className="min-h-12 flex-1 rounded-full bg-transparent px-5 text-ink placeholder:text-faint focus:outline-none" />
                    <button type="submit" className="min-h-12 cursor-pointer rounded-full bg-ember-deep px-6 font-bold text-white transition-[box-shadow,transform] hover:shadow-glow-ember active:scale-[0.98]">Find your voice</button>
                  </div>
                </form>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-1">
                  <Link href="/sample" className={btnSecondary}>See a sample profile</Link>
                  <p className="text-[13px] text-muted">Email, Google or GitHub. Free while we test. About 20 minutes.</p>
                </div>
              </div>
            </div>

            <div className="grain relative aspect-square w-full overflow-hidden rounded-panel bg-ember-50 sm:aspect-[5/4] lg:aspect-square">
              <Image src="/assets/ripple-ember.webp" alt="" fill priority fetchPriority="high" sizes="(min-width: 1024px) 560px, 100vw" className="object-cover opacity-90" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-6">
                <div className="relative size-48 animate-breathe sm:size-60">
                  <Image src="/assets/voice-orb-ember.webp" alt="" fill sizes="240px" className="object-contain drop-shadow-2xl" />
                </div>
                <Waveform bars={44} className="h-14 w-3/4" />
              </div>
            </div>
          </div>
        </section>

        {/* Works with */}
        <section aria-label="Exports to" className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-3 px-4 pb-20 sm:px-8">
          <span className="mr-2 text-sm font-medium text-muted">Exports to</span>
          {["SKILL.md for Claude", "ChatGPT custom instructions", "Any AI tool that takes instructions"].map((t) => (
            <span key={t} className="rounded-full border border-line bg-surface px-4 py-2 text-sm text-ink">{t}</span>
          ))}
        </section>

        {/* How it works: the one dark section */}
        <section id="how" className="scroll-mt-24 px-3 sm:px-6">
          <div className="grain relative mx-auto max-w-[1296px] overflow-hidden rounded-panel bg-ink-950 px-5 py-20 sm:px-10 lg:py-28">
            <Image src="/assets/ripple-acid.webp" alt="" width={720} height={720} className="pointer-events-none absolute -right-40 -top-40 opacity-30 [mask-image:radial-gradient(closest-side,#000_40%,transparent)]" />
            <div className="relative mx-auto max-w-[1152px]">
              <span className="inline-flex rounded-full bg-white/10 px-3 py-1 font-mono text-[13px] font-medium text-white/70">{"// how it works //"}</span>
              <h2 className="reveal mt-5 max-w-2xl font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-white sm:text-[56px]">
                Twenty minutes, start to finish.
              </h2>
              <ol className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {steps.map((s, i) => (
                  <li key={s.title} className="reveal rounded-card border border-white/5 bg-ink-800 p-6">
                    <span className="font-display text-5xl font-bold text-acid-400">{i + 1}</span>
                    <h3 className="mt-6 text-xl font-semibold text-white">{s.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-white/65">{s.body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Before / after */}
        <section id="demo" className="mx-auto w-full max-w-[1200px] scroll-mt-24 px-4 py-24 sm:px-8 lg:py-32">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.15fr] lg:items-center">
            <div className="reveal">
              <span className={chip}>{"// the blind test //"}</span>
              <h2 className="mt-5 font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[56px]">You judge it blind.</h2>
              <div className="mt-6 space-y-4 text-[17px] leading-relaxed text-muted">
                <p>Give the playground a real task. You get two drafts side by side, in random order, with no labels. One uses your profile and one does not. Same model, same settings.</p>
                <p>Pick the one that sounds like you, say whether you would send it as is, and fix what is off. If your profile is not winning, you will know, and so will we.</p>
              </div>
            </div>

            <div aria-label="Example of a Timbre rule and two drafts" className="reveal rounded-panel bg-tray p-3 sm:p-4">
              <article className={`${card} p-6`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="text-muted">Example rule · outreach</span>
                  <span className="rounded-full bg-ember-50 px-2.5 py-0.5 font-medium text-ember-800">high confidence</span>
                </div>
                <p className="mt-3 text-[22px] font-semibold leading-snug tracking-[-0.01em] text-ink">Lead with the reason you are reaching out.</p>
                <ul className="mt-4 space-y-2 rounded-2xl bg-ember-50 p-4 font-mono text-[13px] text-muted">
                  <li>&ldquo;I&rsquo;m reaching out because your post on onboarding hit home&rdquo;</li>
                  <li>&ldquo;so the reason I&rsquo;m calling is, basically&hellip;&rdquo;</li>
                </ul>
              </article>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <figure className="rounded-card border border-line bg-tray p-5">
                  <figcaption className="text-[13px] font-medium text-faint">Generic AI</figcaption>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">
                    I hope this email finds you well. I wanted to take a moment to introduce myself and explore potential synergies&hellip;
                  </p>
                </figure>
                <figure className="ring-ember rounded-card bg-surface p-5 shadow-soft">
                  <figcaption className="text-[13px] font-medium text-ember-800">Timbre</figcaption>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink">
                    Hi Priya, I&rsquo;m reaching out because your onboarding post described exactly the problem I spent last year on.
                  </p>
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section aria-label="Features" className="mx-auto grid w-full max-w-[1200px] gap-4 px-4 pb-24 sm:px-8 md:grid-cols-3 lg:pb-32">
          {features.map((f) => (
            <article
              key={f.title}
              className={`reveal flex flex-col overflow-hidden rounded-card border transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-lift ${f.dark ? "border-ink-800 bg-ink-950" : "border-line bg-surface shadow-soft"}`}
            >
              <div className="p-7">
                <h3 className={`text-[22px] font-semibold leading-snug tracking-[-0.01em] ${f.dark ? "text-white" : "text-ink"}`}>{f.title}</h3>
                <p className={`mt-3 text-[15px] leading-relaxed ${f.dark ? "text-white/65" : "text-muted"}`}>{f.body}</p>
              </div>
              <div className="relative mt-auto aspect-[3/2]">
                <Image src={f.art} alt="" fill sizes="(min-width: 768px) 380px, 100vw" className="object-cover" />
              </div>
            </article>
          ))}
        </section>

        {/* Privacy */}
        <section id="privacy" className="scroll-mt-24 px-3 pb-24 sm:px-6 lg:pb-32">
          <div className="relative mx-auto max-w-[1296px] overflow-hidden rounded-panel bg-dusk-50 px-3 py-16 sm:px-10 lg:py-24">
            <Image src="/assets/ripple-dusk.webp" alt="" width={640} height={640} className="pointer-events-none absolute -bottom-56 -left-48 opacity-25 [mask-image:radial-gradient(closest-side,#000_40%,transparent)]" />
            <div className="relative mx-auto max-w-[1152px]">
              <div className="px-3 sm:px-0">
                <span className="inline-flex rounded-full bg-white px-3 py-1 font-mono text-[13px] font-medium text-dusk-500">{"// your data //"}</span>
                <h2 className="reveal mt-5 max-w-3xl font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[56px]">
                  No audio stored. Edit or delete anything.
                </h2>
              </div>
              <dl className="mt-12 grid gap-3 sm:grid-cols-2">
                {privacy.map(([term, desc]) => (
                  <div key={term} className="reveal rounded-card bg-surface p-6 shadow-soft">
                    <dt className="text-lg font-semibold text-ink">{term}</dt>
                    <dd className="mt-1.5 text-[15px] leading-relaxed text-muted">{desc}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 pb-10 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Wordmark />
        <p>Timbre learns writing style, never your voice itself. No voice cloning.</p>
      </footer>
    </div>
  );
}
