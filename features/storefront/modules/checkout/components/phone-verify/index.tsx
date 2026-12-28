"use client";
import { useEffect, useState } from "react";
import { BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { phoneStatus, sendPhoneOtp, verifyPhoneOtp } from "@/features/storefront/lib/data/phone";

// "Verify number" → OTP is sent only when the button is pressed → enter it → verified.
export default function PhoneVerify({ phone, onStatus }: { phone: string; onStatus?: (ok: boolean) => void }) {
  const [state, setState] = useState<"loading" | "off" | "verified" | "ask" | "code">("loading");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    setState("loading");
    setError("");
    setCode("");
    phoneStatus(phone)
      .then((s) => live && setState(!s.enabled ? "off" : s.verified ? "verified" : "ask"))
      .catch(() => live && setState("ask"));
    return () => { live = false; };
  }, [phone]);

  // Without an SMS provider nothing can be verified, so ordering is not held back
  useEffect(() => { onStatus?.(state === "off" || state === "verified"); }, [state, onStatus]);

  const run = async (action: () => Promise<{ error?: string }>, next: "code" | "verified") => {
    setBusy(true);
    setError("");
    try {
      const result = await action();
      if (result.error) setError(result.error);
      else setState(next);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (state === "off" || state === "loading") return null;
  if (state === "verified")
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-green-700 mb-4" role="status">
        <BadgeCheck className="h-4 w-4" aria-hidden="true" /> {phone} verified
      </p>
    );
  return (
    <div className="w-full border rounded-md p-4 mb-4 space-y-3">
      <p className="text-sm">Verify <b>{phone || "your mobile number"}</b> to place the order. This is asked only once per number.</p>
      {state === "ask" ? (
        <Button type="button" disabled={busy || !phone} onClick={() => run(() => sendPhoneOtp(phone), "code")}>
          {busy ? "Sending…" : "Verify number: send OTP"}
        </Button>
      ) : (
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(() => verifyPhoneOtp(phone, code), "verified"); }}>
          <Input aria-label="6 digit OTP" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="6 digit OTP" className="w-40" />
          <Button type="submit" disabled={busy || code.length !== 6}>{busy ? "Checking…" : "Verify"}</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => run(() => sendPhoneOtp(phone), "code")}>Resend</Button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
