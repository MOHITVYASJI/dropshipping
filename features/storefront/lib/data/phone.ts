"use server";
import { cookies } from "next/headers";
import { keystoneContext } from "@/features/keystone/context";
import { indianMobile, newOtp, openPhone, otpDevLog, otpHash, sameHex, sealPhone, smsEnabled } from "@/features/keystone/security/phone";
import { getUser } from "./user";

const COOKIE = "_bz_phone";
const RESEND_MS = 60_000;
const DAY = 86_400_000;
// shortcut: in-memory send limits reset on restart and are per instance; move to the database when there is more than one.
const sent = new Map<string, number[]>();
function allow(key: string, max: number) {
  const recent = (sent.get(key) || []).filter((t) => Date.now() - t < DAY);
  if (recent.length >= max) return false;
  sent.set(key, [...recent, Date.now()]);
  return true;
}

async function me() {
  const user = await getUser();
  return user?.id ? keystoneContext.sudo().prisma.user.findUnique({ where: { id: user.id } }) : null;
}

const markVerified = (id: string, phone: string) =>
  keystoneContext.sudo().prisma.user.update({
    where: { id },
    data: { phoneVerified: true, verifiedPhone: phone, phoneVerifiedAt: new Date(), otpHash: "", otpAttempts: 0 },
  });

export async function phoneStatus(raw: string) {
  if (!smsEnabled()) return { enabled: false, verified: false };
  const phone = indianMobile(raw);
  const user = phone ? await me() : null;
  if (!user) return { enabled: true, verified: false };
  if (user.phoneVerified && user.verifiedPhone === phone) return { enabled: true, verified: true };
  // Verified earlier in this browser (for example as another guest): carry it over
  if (openPhone((await cookies()).get(COOKIE)?.value) !== phone) return { enabled: true, verified: false };
  await markVerified(user.id, phone);
  return { enabled: true, verified: true };
}

export async function sendPhoneOtp(raw: string): Promise<{ error?: string }> {
  if (!smsEnabled()) return { error: "SMS is not set up yet." };
  const phone = indianMobile(raw);
  if (!phone) return { error: "Enter a valid 10 digit Indian mobile number." };
  const user = await me();
  if (!user) return { error: "Please fill in your address first, or sign in." };
  if (user.otpExpiresAt && user.otpExpiresAt.getTime() - 10 * 60_000 > Date.now() - RESEND_MS) return { error: "Please wait a minute before asking for another code." };
  if (!allow(`u:${user.id}`, 5) || !allow(`p:${phone}`, 5) || !allow("all", Number(process.env.OTP_DAILY_LIMIT || 200)))
    return { error: "Too many codes requested today. Try again tomorrow." };
  const code = newOtp();
  await keystoneContext.sudo().prisma.user.update({
    where: { id: user.id },
    data: { otpHash: otpHash(user.id, phone, code), otpExpiresAt: new Date(Date.now() + 10 * 60_000), otpAttempts: 0 },
  });
  if (otpDevLog()) console.log(`OTP for ${phone}: ${code}`);
  else if (!(await sendSms(phone, code))) return { error: "The code couldn't be sent. Try again shortly." };
  return {};
}

async function sendSms(phone: string, code: string) {
  const otpRoute = process.env.FAST2SMS_ROUTE === "otp";
  try {
    const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
      method: "POST",
      headers: { authorization: process.env.FAST2SMS_API_KEY!, "content-type": "application/json" },
      body: JSON.stringify(
        otpRoute
          ? { route: "otp", variables_values: code, numbers: phone }
          : { route: "q", message: `Your Bazzimar verification code is ${code}. It expires in 10 minutes.`, numbers: phone },
      ),
      signal: AbortSignal.timeout(10_000),
    });
    const json: any = await res.json().catch(() => null);
    if (!res.ok || !json?.return) console.error("OTP SMS failed:", json?.message || res.status);
    return Boolean(res.ok && json?.return);
  } catch (error) {
    console.error("OTP SMS failed:", error instanceof Error ? error.message : error);
    return false;
  }
}

export async function verifyPhoneOtp(raw: string, code: string): Promise<{ error?: string }> {
  const phone = indianMobile(raw);
  const user = phone ? await me() : null;
  if (!user?.otpHash || !user.otpExpiresAt || user.otpExpiresAt < new Date()) return { error: "That code has expired. Send a new one." };
  // Count the try before comparing, so parallel guesses can't get past the limit
  const counted = await keystoneContext.sudo().prisma.user.updateMany({
    where: { id: user.id, otpAttempts: { lt: 5 } },
    data: { otpAttempts: { increment: 1 } },
  });
  if (!counted.count) return { error: "Too many wrong tries. Send a new code." };
  if (!sameHex(otpHash(user.id, phone, String(code).trim()), user.otpHash)) return { error: "That code is not right." };
  await markVerified(user.id, phone);
  ;(await cookies()).set(COOKIE, sealPhone(phone), {
    maxAge: 60 * 60 * 24 * 365,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return {};
}

export async function googleEnabled() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}
