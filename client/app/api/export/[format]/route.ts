import { getLatestProfile, logExport } from "@/lib/db/queries";
import { renderCustomInstructions } from "@/lib/export/custom-instructions";
import { renderSkillMd } from "@/lib/export/skill-md";
import { VoiceProfile } from "@/lib/schema";
import { apiUser, displayName } from "@/lib/session";
import { activeVoice } from "@/lib/voices";

export async function GET(_req: Request, ctx: RouteContext<"/api/export/[format]">) {
  const auth = await apiUser();
  if ("error" in auth) return auth.error;
  const { format } = await ctx.params;
  const voice = await activeVoice(auth.user.id);
  const row = await getLatestProfile(voice);
  if (!row) return Response.json({ error: "no_profile" }, { status: 404 });
  const profile = VoiceProfile.parse(row.data);

  if (format === "skill-md") {
    await logExport(auth.user.id, "skill-md", row.version);
    return new Response(renderSkillMd(profile, displayName(auth.user), voice), {
      headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": 'attachment; filename="SKILL.md"' },
    });
  }
  if (format === "custom-instructions") {
    return new Response(renderCustomInstructions(profile), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  return Response.json({ error: "unknown_format" }, { status: 404 });
}

/** The ChatGPT block is copied client-side; the page POSTs here so the copy counts as an export. */
export async function POST(_req: Request, ctx: RouteContext<"/api/export/[format]">) {
  const auth = await apiUser();
  if ("error" in auth) return auth.error;
  if ((await ctx.params).format !== "custom-instructions") return Response.json({ error: "unknown_format" }, { status: 404 });
  const row = await getLatestProfile(await activeVoice(auth.user.id));
  if (!row) return Response.json({ error: "no_profile" }, { status: 404 });
  await logExport(auth.user.id, "custom-instructions", row.version);
  return new Response(null, { status: 204 });
}
