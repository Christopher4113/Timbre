import "server-only";
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { jwt } from "better-auth/plugins";
import { Resend } from "resend";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";

async function sendEmail({ to, subject, text }: { to: string; subject: string; text: string }) {
  if (!process.env.RESEND_API_KEY) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not set");
    console.log(`[dev] email to ${to}: ${subject}\n${text}`);
    return;
  }
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({ from: process.env.EMAIL_FROM!, to, subject, text });
  if (error) throw new Error(`Resend: ${error.message}`);
}

// A provider is only registered when its keys are set, so local dev works without them.
const social = (id: string, secret: string) =>
  process.env[id] && process.env[secret] ? { clientId: process.env[id]!, clientSecret: process.env[secret]! } : undefined;

/** The MCP server's URL. Access tokens are bound to it (their audience). */
export const MCP_RESOURCE = `${(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "")}/api/mcp`;

export const auth = betterAuth({
  // The JWT plugin's /token would hand browser sessions JWTs signed with the access-token key.
  disabledPaths: ["/token"],
  database: drizzleAdapter(db, { provider: "pg", usePlural: true, schema }),
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: true, // no session until the email link is clicked
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 30,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your Timbre password",
        text: `Reset your Timbre password: ${url}\n\nThis link expires in 30 minutes. If you did not ask for it, ignore this email.`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true, // an unverified login attempt re-sends the link
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Confirm your Timbre email",
        text: `Confirm your email to finish creating your Timbre account: ${url}\n\nThis link expires in 24 hours. If you did not sign up, ignore this email.`,
      });
    },
  },
  socialProviders: {
    github: social("GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"),
    google: social("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"),
  },
  rateLimit: {
    enabled: true,
    storage: "database", // serverless instances don't share memory
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60 * 10, max: 5 },
      "/request-password-reset": { window: 60 * 10, max: 3 },
      "/send-verification-email": { window: 60 * 10, max: 3 },
    },
  },
  plugins: [
    // Signing keys for MCP access tokens (and the /jwks the MCP route verifies against).
    jwt({ disableSettingJwtHeader: true }),
    // Timbre as the OAuth server for AI apps (Claude, Codex...) connecting to /api/mcp.
    mcp({
      loginPage: "/login",
      consentPage: "/oauth/consent", // /consent is the data-use consent
      resource: MCP_RESOURCE,
      scopes: ["openid", "profile", "offline_access"],
      // Newer clients identify with a metadata URL (CIMD). Claude and Codex releases from 2025-26 still
      // register dynamically, so DCR stays on; anyone can register a client, so the consent screen
      // shows where the response goes and never trusts the client's own name.
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      clientRegistrationDefaultApplicationType: "infer",
      clientRegistrationDefaultScopes: ["openid", "profile", "offline_access"],
    }),
    cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
    nextCookies(), // must be last
  ],
});

/** Which social sign-in buttons to show: only providers with both keys set. */
export function socialProviders() {
  return {
    google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    github: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
  };
}
