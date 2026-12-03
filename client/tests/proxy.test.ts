import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { config, proxy } from "@/proxy";

const req = (path: string, cookie?: string) =>
  new NextRequest(`http://localhost${path}`, { headers: cookie ? { cookie } : {} });

describe("proxy auth gate", () => {
  it("redirects signed-out page requests to the login page", () => {
    const res = proxy(req("/onboarding"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/login");
  });

  it("returns 401 for signed-out API requests", () => {
    expect(proxy(req("/api/generate")).status).toBe(401);
  });

  it("lets auth and webhook routes through", () => {
    expect(proxy(req("/api/auth/sign-in/email")).headers.get("x-middleware-next")).toBe("1");
    expect(proxy(req("/api/webhooks/elevenlabs")).headers.get("x-middleware-next")).toBe("1");
  });

  it("lets signed-out users reach the auth pages and the sample profile", () => {
    for (const p of ["/login", "/signup", "/forgot-password", "/reset-password", "/sample"]) {
      expect(proxy(req(p)).headers.get("x-middleware-next")).toBe("1");
    }
  });

  it("lets requests with a session cookie through", () => {
    expect(proxy(req("/onboarding", "better-auth.session_token=abc")).headers.get("x-middleware-next")).toBe("1");
  });

  it("skips static files, including the demo video the README links to", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(matcher.test("/demo.mp4")).toBe(false);
    expect(matcher.test("/onboarding")).toBe(true);
  });
});
