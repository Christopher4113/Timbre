import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { headers } from "next/headers";
import { OAuthDecision } from "@/components/oauth/decision";
import { Wordmark } from "@/components/wordmark";
import { auth } from "@/lib/auth";
import { requireUser } from "@/lib/session";
import { card, h1, tray } from "@/lib/ui";

// Where an AI app (Claude, Codex...) asks to connect to the user's voices over MCP.
// Anyone can register an app with any name, so the page leads with where the answer goes,
// and shows the app's name only as its own claim.

const CAN = [
  "See the names of your voices and when to use each one.",
  "Read a voice's rules and the quotes they came from, to write in your voice.",
  "Suggest changes to a voice. Nothing changes until you approve it in Timbre.",
];

/** Where the redirect goes: the host, or the whole URI for an app scheme like cursor://. */
function destination(uri: string | null) {
  if (!uri) return "an unknown address";
  try {
    const u = new URL(uri);
    return u.host || uri;
  } catch {
    return uri;
  }
}

export default async function OAuthConsentPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) for (const one of [v].flat()) if (one !== undefined) params.append(k, one);
  // Keep only the signed parameters, then check the signature before trusting any of them.
  const signed = new Set(["sig", "ba_param", ...params.getAll("ba_param")]);
  const query = new URLSearchParams([...params].filter(([k]) => signed.has(k)));
  const { secret } = await auth.$context;
  const valid = query.has("sig") && (await verifyOAuthQueryParams(query.toString(), secret));

  if (!valid) {
    return (
      <Shell>
        <h1 className={h1}>This link expired</h1>
        <p className="mt-4 text-[17px] text-muted">Go back to the app you were connecting and try again.</p>
      </Shell>
    );
  }

  const client = await auth.api
    .getOAuthClientPublic({ query: { client_id: query.get("client_id")! }, headers: await headers() })
    .catch(() => null);
  const clientId = query.get("client_id") ?? "";
  const name = client?.client_name?.trim() || "An app";
  const to = destination(query.get("redirect_uri"));

  return (
    <Shell>
      <h1 className={h1}>Connect an AI app to your voices?</h1>
      <p className="mt-4 text-[17px] leading-relaxed text-muted">
        An app that calls itself <span className="font-semibold text-ink">{name}</span> wants to use your Timbre voices. After you answer, you go back to{" "}
        <span className="font-mono text-[15px] text-ink">{to}</span>
        {clientId.startsWith("https://") && <> (it identifies as <span className="font-mono text-[15px] text-ink">{destination(clientId)}</span>)</>}. Only allow it if you started this from an app you use.
      </p>
      <ul className={`${tray} mt-8 space-y-3`}>
        {CAN.map((c) => (
          <li key={c} className={`${card} px-6 py-4 text-[15px] text-ink`}>{c}</li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-muted">It writes with its own AI, on your plan with that app. You can disconnect it any time in Settings.</p>
      <OAuthDecision />
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-8">
      <Wordmark />
      <div className="animate-fade-up mt-14">{children}</div>
    </div>
  );
}
