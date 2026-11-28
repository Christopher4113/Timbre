import Link from "next/link";
import { CopyButton } from "@/components/export/copy-block";
import { NeedsProfile } from "@/components/needs-profile";
import { PageHeader } from "@/components/page-header";
import { getLatestProfile } from "@/lib/db/queries";
import { CUSTOM_INSTRUCTIONS_LIMIT, renderCustomInstructions } from "@/lib/export/custom-instructions";
import { renderSkillMd } from "@/lib/export/skill-md";
import { VoiceProfile } from "@/lib/schema";
import { displayName, requireConsentedUser } from "@/lib/session";
import { btnPrimary, card } from "@/lib/ui";

/** Light syntax accents for the SKILL.md preview: frontmatter keys and headings in acid. */
function SkillLine({ line }: { line: string }) {
  const key = /^([a-z_]+):(.*)$/.exec(line);
  if (key) return <><span className="text-acid-400">{key[1]}:</span>{key[2]}{"\n"}</>;
  if (line.startsWith("#") || line === "---") return <><span className="text-acid-400">{line}</span>{"\n"}</>;
  return <>{line}{"\n"}</>;
}

export default async function ExportPage() {
  const user = await requireConsentedUser();
  const row = await getLatestProfile(user.id);

  if (!row) {
    return (
      <div className="space-y-10">
        <PageHeader tag="step 6 of 6" title="Export" />
        <NeedsProfile />
      </div>
    );
  }

  const profile = VoiceProfile.parse(row.data);
  const skill = renderSkillMd(profile, displayName(user));
  const instructions = renderCustomInstructions(profile);

  return (
    <div className="space-y-10">
      <PageHeader tag="step 6 of 6" title="Take your voice with you">
        Exporting version {row.version} with {profile.rules.length} rules.{" "}
        <Link href="/review" className="font-medium text-ink underline underline-offset-4">Edit rules</Link>
      </PageHeader>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-labelledby="skill-h" className="overflow-hidden rounded-card bg-ink-950 shadow-lift">
          <div className="flex items-center justify-between gap-3 px-6 pb-2 pt-6">
            <h2 id="skill-h" className="text-[22px] font-semibold tracking-[-0.01em] text-white">Claude skill</h2>
            <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-[13px] text-white/70">SKILL.md</span>
          </div>
          <p className="px-6 text-[15px] leading-relaxed text-white/65">
            Download the file and add it as a skill in Claude, inside a folder named <code className="font-mono text-[13px] text-white">personal-voice</code>.
          </p>
          <pre aria-label="SKILL.md preview" className="mx-3 mt-5 max-h-96 overflow-auto whitespace-pre-wrap rounded-[20px] bg-ink-800 p-5 font-mono text-[13px] leading-relaxed text-white/80">
            {skill.split("\n").map((l, i) => <SkillLine key={i} line={l} />)}
          </pre>
          <div className="flex flex-wrap gap-3 p-6">
            <a href="/api/export/skill-md" download="SKILL.md" className={btnPrimary}>Download SKILL.md</a>
          </div>
        </section>

        <section aria-labelledby="chatgpt-h" className={`${card} overflow-hidden`}>
          <div className="px-6 pb-2 pt-6">
            <h2 id="chatgpt-h" className="text-[22px] font-semibold tracking-[-0.01em] text-ink">ChatGPT custom instructions</h2>
          </div>
          <p className="px-6 text-[15px] leading-relaxed text-muted">
            In ChatGPT, open Settings, then Personalization, then Custom instructions. Paste this into the box for how you want ChatGPT to respond. Low-confidence rules are left out so it fits.
          </p>
          <pre aria-label="ChatGPT custom instructions" className="mx-3 mt-5 max-h-96 overflow-auto whitespace-pre-wrap rounded-[20px] bg-tray p-5 font-mono text-[13px] leading-relaxed text-ink">{instructions}</pre>
          <div className="flex flex-wrap items-center justify-between gap-3 p-6">
            <span className="font-mono text-[13px] text-muted">
              {instructions.length.toLocaleString()} / {CUSTOM_INSTRUCTIONS_LIMIT.toLocaleString()} characters
            </span>
            <CopyButton text={instructions} label="Copy block" />
          </div>
        </section>
      </div>
    </div>
  );
}
