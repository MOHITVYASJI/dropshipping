// Mobile number verification (a verification action, never a login).
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

/** The 10 digit Indian mobile number in `raw`, or "" */
export function indianMobile(raw: unknown) {
  const digits = String(raw ?? "").replace(/[^\d+]/g, "").replace(/^(\+91|0091|91(?=\d{10}$)|0)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : "";
}

export const smsEnabled = () => Boolean(process.env.FAST2SMS_API_KEY || otpDevLog());
export const otpDevLog = () => process.env.NODE_ENV !== "production" && process.env.OTP_DEV_LOG === "1";

const mac = (value: string) => createHmac("sha256", process.env.SESSION_SECRET || "").update(value).digest("hex");

export const newOtp = () => String(randomInt(100000, 1000000));
export const otpHash = (userId: string, phone: string, code: string) => mac(`otp:${userId}:${phone}:${code}`);

export function sameHex(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/** A browser cookie that remembers a verified number, so a returning guest isn't asked again */
export const sealPhone = (phone: string) => `${phone}.${mac(`verified:${phone}`)}`;
export function openPhone(cookie: string | undefined) {
  const [phone = "", tag = ""] = String(cookie || "").split(".");
  return phone && sameHex(tag, mac(`verified:${phone}`)) ? phone : "";
}
