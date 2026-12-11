import { auth } from "@/lib/auth";

// OAuth discovery for AI apps connecting to /api/mcp: protected resource metadata (RFC 9728)
// and authorization server metadata (RFC 8414). The MCP plugin answers these from the root
// path, outside /api/auth, so they're forwarded to the auth handler as-is.
export const GET = (req: Request) => auth.handler(req);
