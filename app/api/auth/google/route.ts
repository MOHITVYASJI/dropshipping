// "Continue with Google": without ?code it sends the buyer to Google, with it it signs them in.
import { randomBytes } from "node:crypto";
import Iron from "@hapi/iron";
import { NextRequest, NextResponse } from "next/server";
import { keystoneContext } from "@/features/keystone/context";
import { googleAccount } from "@/features/keystone/security/google";
import { setAuthToken } from "@/features/storefront/lib/data/cookies";

const STATE = "_bz_oauth_state";

export async function GET(request: NextRequest) {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const origin = `${request.headers.get("x-forwarded-proto") || request.nextUrl.protocol.replace(":", "")}://${host}`;
  const back = (error?: string) => NextResponse.redirect(`${origin}/in/account${error ? `?google=${error}` : ""}`);
  if (!id || !secret) return back("off");
  const redirect_uri = `${origin}/api/auth/google`;
  const q = request.nextUrl.searchParams;

  if (!q.get("code")) {
    if (q.get("error")) return back("cancelled");
    const state = randomBytes(16).toString("hex");
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({ client_id: id, redirect_uri, response_type: "code", scope: "openid email profile", state, prompt: "select_account" }).toString();
    const res = NextResponse.redirect(url);
    res.cookies.set(STATE, state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/api/auth/google" });
    return res;
  }

  if (!q.get("state") || q.get("state") !== request.cookies.get(STATE)?.value) return back("expired");
  try {
    const token = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({ code: q.get("code")!, client_id: id, client_secret: secret, redirect_uri, grant_type: "authorization_code" }),
      signal: AbortSignal.timeout(10_000),
    }).then((r) => r.json());
    // Read straight from Google over TLS, so the claims can be trusted without checking the signature
    const claims = JSON.parse(Buffer.from(String(token.id_token).split(".")[1], "base64url").toString());
    const result = await googleAccount(keystoneContext.sudo(), claims, id);
    if ("error" in result) return back(result.error);
    const session = await Iron.seal({ listKey: "User", itemId: result.id }, process.env.SESSION_SECRET!, { ...Iron.defaults, ttl: 30 * 86_400_000 });
    await setAuthToken(session);
    return back();
  } catch (error) {
    console.error("Google sign-in failed:", error instanceof Error ? error.message : error);
    return back("failed");
  }
}
