// Which shop account a verified Google identity may sign in to.
import { randomBytes } from "node:crypto";
import { retireReturningGuest } from "./guest-user";

export async function googleAccount(sudo: any, claims: any, clientId: string): Promise<{ id: string } | { error: string }> {
  const email = String(claims?.email || "").trim().toLowerCase();
  const sub = String(claims?.sub || "");
  const issuer = ["https://accounts.google.com", "accounts.google.com"].includes(claims?.iss);
  if (!sub || !email || claims.email_verified !== true || claims.aud !== clientId || !issuer || !(claims.exp * 1000 > Date.now()))
    return { error: "failed" };

  const linked = await sudo.prisma.user.findFirst({ where: { googleId: sub } });
  if (linked) return linked.roleId ? { error: "staff" } : { id: linked.id };

  await retireReturningGuest(sudo.prisma, email);
  // Never attach Google to an existing password account on the email alone: sign-up doesn't prove the
  // email, so someone else could have created it and would keep the password.
  const taken = await sudo.prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
  if (taken) return { error: "password" };

  const user = await sudo.query.User.createOne({
    data: { email, name: String(claims.name || email.split("@")[0]), password: randomBytes(32).toString("base64url"), hasAccount: true },
  });
  await sudo.prisma.user.update({ where: { id: user.id }, data: { googleId: sub } });
  return { id: user.id };
}
