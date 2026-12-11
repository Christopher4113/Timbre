import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { createAuthClient } from "better-auth/react";

// oauthProviderClient carries a connecting AI app's signed request through login and the
// /oauth/consent screen, then sends the browser back to the app.
export const authClient = createAuthClient({ plugins: [oauthProviderClient()] });
