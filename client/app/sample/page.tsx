import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/export/copy-block";
import { ConfidenceBadge, SourceBadge } from "@/components/review/review-editor";
import { Wordmark } from "@/components/wordmark";
import { renderCustomInstructions } from "@/lib/export/custom-instructions";
import { renderSkillMd } from "@/lib/export/skill-md";
import { type Context, CONTEXT_LABELS, VoiceProfile } from "@/lib/schema";
import { btnPrimary, btnSecondary, card, chip, h1, h2, lede, tray } from "@/lib/ui";
import input from "@/tests/fixtures/example-input.json";
import built from "@/lib/sample-profile.json";

// Public, signed-out page. The input is a fictional person (tests/fixtures/example-input.json);
// the profile is real pipeline output for it (pnpm eval:offline, copied to lib/sample-profile.json).
export const metadata: Metadata = {
  title: "Sample profile · Timbre",
  description: "A real Timbre voice profile, built from a short interview and four writing samples, with the SKILL.md and ChatGPT block it exports.",
};

const profile = VoiceProfile.parse(built.profile);
const skill = renderSkillMd(profile, input.name);
const instructions = renderCustomInstructions(profile);
const GROUPS = Object.entries(CONTEXT_LABELS) as [Context, string][];
const qa = input.turns.flatMap((t, i, all) => (t.role === "agent" && all[i + 1]?.role === "user" ? [{ q: t.text, a: all[i + 1].text }] : []));

export default function SamplePage() {
  return (
    <div className="mx-auto w-full max-w-[1000px] space-y-14 px-4 pb-24 pt-8 sm:px-8">
      <nav className="flex items-center justify-between gap-4">
        <Wordmark />
        <Link href="/signup" className={btnPrimary}>Build yours</Link>
      </nav>

      <header className="space-y-4">
        <span className={chip}>{"// sample profile //"}</span>
        <h1 className={h1}>How {input.name} writes</h1>
        <p className={lede}>
          {input.name} is made up. The profile is not: it&apos;s exactly what Timbre built from {qa.length} interview answers and{" "}
          {input.samples.length} writing samples, with no hand edits. Every rule quotes the words it came from.
        </p>
      </header>

      <section aria-labelledby="in-h" className="space-y-4">
        <h2 id="in-h" className={h2}>What went in</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <details className={`${tray} group`}>
            <summary className="cursor-pointer list-none px-3 py-2 font-semibold text-ink">
              Interview transcript <span className={chip}>{qa.length} answers</span>
            </summary>
            <ul className="mt-2 space-y-3">
              {qa.map(({ q, a }) => (
                <li key={q} className={`${card} space-y-2 p-4 text-[15px] leading-relaxed`}>
                  <p className="text-muted">{q}</p>
                  <p className="text-ink">{a}</p>
                </li>
              ))}
            </ul>
          </details>
          <details className={`${tray} group`}>
            <summary className="cursor-pointer list-none px-3 py-2 font-semibold text-ink">
              Writing samples <span className={chip}>{input.samples.length} pieces</span>
            </summary>
            <ul className="mt-2 space-y-3">
              {input.samples.map((s) => (
                <li key={s.id} className={`${card} space-y-2 p-4`}>
                  <span className={chip}>{CONTEXT_LABELS[s.context as Context] ?? s.context}</span>
                  <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{s.text}</p>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </section>

      <section aria-labelledby="out-h" className="space-y-6">
        <h2 id="out-h" className={h2}>What came out</h2>
        <div className="ring-ember rounded-card bg-surface p-6 shadow-soft sm:p-8">
          <p className="font-mono text-[13px] text-muted">{profile.rules.length} rules · built by {built.model.split(":")[1]}</p>
          <p className="mt-3 text-[17px] leading-relaxed text-ink">{profile.summary}</p>
        </div>

        {GROUPS.map(([ctx, title]) => {
          const group = profile.rules.filter((r) => r.context === ctx);
          if (!group.length) return null;
          return (
            <section key={ctx} aria-labelledby={`g-${ctx}`} className={tray}>
              <h3 id={`g-${ctx}`} className="flex items-center gap-3 px-3 pb-3 pt-2">
                <span className="text-lg font-semibold text-ink">{title}</span>
                <span className={chip}>{group.length}</span>
              </h3>
              <ul className="space-y-3">
                {group.map((r) => (
                  <li key={r.id} className={`${card} p-5 sm:p-6`}>
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      <SourceBadge source={r.source} />
                      <ConfidenceBadge level={r.confidence} />
                      <span className="text-muted">{r.category.replace(/_/g, " ")}</span>
                    </div>
                    <p className="mt-3 text-[19px] font-semibold leading-snug tracking-[-0.01em] text-ink">{r.rule}</p>
                    <ul aria-label="Evidence" className="mt-4 space-y-1.5 rounded-2xl bg-ember-50 p-4">
                      {r.evidence.map((q) => (
                        <li key={q} className="font-mono text-[13px] leading-relaxed text-muted">&ldquo;{q}&rdquo;</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </section>

      <section aria-labelledby="exp-h" className="space-y-6">
        <h2 id="exp-h" className={h2}>What it exports</h2>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-card bg-ink-950 shadow-lift">
            <div className="flex items-center justify-between gap-3 px-6 pt-6">
              <h3 className="text-[20px] font-semibold text-white">Claude skill</h3>
              <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-[13px] text-white/70">SKILL.md</span>
            </div>
            <pre aria-label="SKILL.md" className="mx-3 mt-5 max-h-96 overflow-auto whitespace-pre-wrap rounded-[20px] bg-ink-800 p-5 font-mono text-[13px] leading-relaxed text-white/80">{skill}</pre>
            <div className="p-6"><CopyButton text={skill} label="Copy SKILL.md" /></div>
          </div>
          <div className={`${card} overflow-hidden`}>
            <h3 className="px-6 pt-6 text-[20px] font-semibold text-ink">ChatGPT custom instructions</h3>
            <pre aria-label="ChatGPT custom instructions" className="mx-3 mt-5 max-h-96 overflow-auto whitespace-pre-wrap rounded-[20px] bg-tray p-5 font-mono text-[13px] leading-relaxed text-ink">{instructions}</pre>
            <div className="p-6"><CopyButton text={instructions} label="Copy block" /></div>
          </div>
        </div>
      </section>

      <section className={`${card} flex flex-wrap items-center justify-between gap-4 p-6 sm:p-8`}>
        <p className="text-[17px] text-ink">Yours takes about 20 minutes. Free while we test.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/" className={btnSecondary}>How it works</Link>
          <Link href="/signup" className={btnPrimary}>Find your voice</Link>
        </div>
      </section>
    </div>
  );
}
