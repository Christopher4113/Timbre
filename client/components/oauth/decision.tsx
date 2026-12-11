"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { btnPrimary, btnSecondary, errorText } from "@/lib/ui";

/** Allow / Don't allow. The auth client reads the signed request from this page's URL and redirects back to the app. */
export function OAuthDecision() {
  const [busy, setBusy] = useState<"allow" | "deny" | null>(null);
  const [error, setError] = useState("");

  async function decide(accept: boolean) {
    setBusy(accept ? "allow" : "deny");
    setError("");
    const { error } = await authClient.oauth2.consent({ accept });
    if (error) {
      setBusy(null);
      setError("That didn't go through. Go back to the app and connect again.");
    }
  }

  return (
    <div className="mt-8 space-y-3">
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => decide(true)} disabled={!!busy} className={btnPrimary}>{busy === "allow" ? "Connecting…" : "Allow"}</button>
        <button type="button" onClick={() => decide(false)} disabled={!!busy} className={btnSecondary}>Don&rsquo;t allow</button>
      </div>
      {error && <p role="alert" className={errorText}>{error}</p>}
    </div>
  );
}
