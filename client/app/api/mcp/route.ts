import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { auth, MCP_RESOURCE } from "@/lib/auth";
import { getOAuthClientName, hasOAuthConsent, hitRateLimit } from "@/lib/db/queries";
import { buildServer } from "@/lib/mcp/server";

// Timbre's MCP server for connected AI apps. Stateless: every JSON-RPC message is its own POST.
// 2025-era clients are served through the SDK's stateless fallback (legacy: "stateless", the
// default), since Claude and Codex releases in use today still speak that protocol.
export const maxDuration = 30;

const mcp = createMcpHandler(
  (ctx) => {
    const extra = ctx.authInfo?.extra as { userId: string; client: string | null } | undefined;
    if (!extra?.userId) throw new Error("MCP request without verified user");
    return buildServer(extra);
  },
  { legacy: "stateless" },
);

const handle = requireMcpAuth(
  auth,
  async (request, claims) => {
    const userId = claims.sub;
    const clientId = typeof claims.azp === "string" ? claims.azp : typeof claims.client_id === "string" ? claims.client_id : "";
    if (!userId || !clientId) return Response.json({ error: "invalid_token" }, { status: 401 });
    // Disconnected in Settings: refuse at once, even though the token itself hasn't expired.
    if (!(await hasOAuthConsent(userId, clientId))) return Response.json({ error: "invalid_token", error_description: "This app was disconnected." }, { status: 401, headers: { "WWW-Authenticate": 'Bearer error="invalid_token"' } });
    const rl = await hitRateLimit(userId, "mcp");
    if (!rl.ok) return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(Math.ceil((rl.resetAt.getTime() - Date.now()) / 1000)) } });
    const client = await getOAuthClientName(clientId);
    return mcp.fetch(request, {
      authInfo: { token: "", clientId, scopes: String(claims.scope ?? "").split(" ").filter(Boolean), extra: { userId, client } },
    });
  },
  { resource: MCP_RESOURCE },
);

export const POST = handle;
// 2025-era clients may open a GET stream or DELETE a session; the stateless fallback answers both.
export const GET = handle;
export const DELETE = handle;
