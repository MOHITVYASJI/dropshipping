"use client"
import { Button } from "@/components/ui/button"
import { placeOrder } from "@/features/storefront/lib/data/cart"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import ErrorMessage from "../error-message"

function loadSdk() {
  const w = window as any
  if (w.Cashfree) return Promise.resolve(w.Cashfree)
  return new Promise<any>((resolve, reject) => {
    const script = document.createElement("script")
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js"
    script.onload = () => resolve(w.Cashfree)
    script.onerror = () => { script.remove(); reject(new Error("The payment page didn't load. Check your connection.")) }
    document.body.appendChild(script)
  })
}

// Pay in Cashfree's pop-up, then place the order: the server asks Cashfree whether it was really paid.
export default function CashfreePaymentButton({ notReady, session, "data-testid": testId }: { notReady: boolean; session: any; "data-testid"?: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const returned = useSearchParams()?.get("paid")
  const once = useRef(false)

  const confirm = async () => {
    const result = await placeOrder(session.id)
    if (result && typeof result === "object" && "redirectTo" in result) router.push(result.redirectTo as string)
  }
  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (err: any) {
      setError(/Payment status/.test(err?.message) ? "The payment didn't complete. You can try again." : "We couldn't confirm the payment yet. If money was taken, don't pay again: press Pay once more in a minute.")
    } finally {
      setBusy(false)
    }
  }
  const pay = () => run(async () => {
    const Cashfree = await loadSdk()
    const result = await Cashfree({ mode: session.data.mode }).checkout({ paymentSessionId: session.data.paymentSessionId, redirectTarget: "_modal" })
    // Closed without paying still asks the server: a UPI payment can finish after the pop-up is gone
    if (result?.error) return await confirm().catch(() => { throw new Error("Payment status: not paid") })
    await confirm()
  })

  // Back from a bank or UPI app that left the page
  useEffect(() => {
    if (returned && !once.current) { once.current = true; run(confirm) }
  }, [returned])

  return (
    <>
      <Button size="lg" disabled={notReady || busy || !session?.data?.paymentSessionId} onClick={pay} data-testid={testId}>
        {busy ? "Please wait…" : "Pay now"}
      </Button>
      <ErrorMessage error={error} />
    </>
  )
}
