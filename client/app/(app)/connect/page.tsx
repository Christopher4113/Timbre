import { CopyButton } from "@/components/export/copy-block";
import { PageHeader } from "@/components/page-header";
import { MCP_RESOURCE } from "@/lib/auth";
import { listConnectedApps } from "@/lib/db/queries";
import { requireConsentedUser } from "@/lib/session";
import { card, tray } from "@/lib/ui";

// How to connect Timbre's MCP server to the AI apps people already pay for.

const APPS = [
  {
    name: "Claude (web and desktop)",
    steps: ["Open Settings, then Connectors.", "Choose Add custom connector, name it Timbre, and paste the URL below.", "Press Connect and allow access on the Timbre screen that opens."],
    code: null,
  },
  {
    name: "Claude Code",
    steps: ["Run this in your terminal:", "Then type /mcp in Claude Code, pick timbre and sign in."],
    code: `claude mcp add --transport http timbre ${MCP_RESOURCE}`,
  },
  {
    name: "Codex",
    steps: ["Run these two commands. The second opens a browser to sign in."],
    code: `codex mcp add timbre --url ${MCP_RESOURCE}\ncodex mcp login timbre`,
  },
];

const TRY = [
  ["Just ask", "“Write an email to my landlord about the broken heater.” The app picks the voice that fits, like Formal, and writes in it."],
  ["Pick a voice", "“Reply to this in my Workplace voice.” Or load one for the whole chat: /mcp__timbre__write_as_me in Claude Code, or Timbre in the + menu in Claude."],
  ["Teach it", "“I never say ‘circle back’.” The app suggests the change, and you approve it in Timbre with one click."],
];

export default async function ConnectPage() {
  const user = await requireConsentedUser();
  const apps = await listConnectedApps(user.id);

  return (
    <div className="space-y-12">
      <PageHeader tag="connect" title="Your voice, inside the AI you already use.">
        Connect Timbre to Claude or Codex and every email, message or post they write for you can use your voices, without copying files. They write with their own AI on your plan with them. {apps.length > 0 && <>You have {apps.length} connected {apps.length === 1 ? "app" : "apps"}; manage them in Settings.</>}
      </PageHeader>

      <section aria-labelledby="url-h" className={`${card} flex flex-wrap items-center justify-between gap-4 p-6`}>
        <div className="min-w-0">
          <h2 id="url-h" className="text-sm font-semibold text-ink">Timbre connector URL</h2>
          <p className="mt-1 break-all font-mono text-[15px] text-ink">{MCP_RESOURCE}</p>
        </div>
        <CopyButton text={MCP_RESOURCE} label="Copy URL" />
      </section>

      <ul className="grid items-start gap-4 lg:grid-cols-3">
        {APPS.map((a) => (
          <li key={a.name} className={`${card} space-y-4 p-6`}>
            <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-ink">{a.name}</h2>
            <ol className="list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-muted">
              {a.steps.map((s) => <li key={s}>{s}</li>)}
            </ol>
            {a.code && (
              <div className="space-y-2">
                <pre className="overflow-x-auto whitespace-pre rounded-[20px] bg-ink-950 p-4 font-mono text-[13px] leading-relaxed text-white/85">{a.code}</pre>
                <CopyButton text={a.code} label="Copy command" />
              </div>
            )}
          </li>
        ))}
      </ul>

      <section aria-labelledby="try-h" className={tray}>
        <h2 id="try-h" className="px-3 pb-3 pt-2 text-lg font-semibold text-ink">Then try</h2>
        <ul className="grid gap-3 md:grid-cols-3">
          {TRY.map(([title, body]) => (
            <li key={title} className={`${card} p-5`}>
              <p className="font-semibold text-ink">{title}</p>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
