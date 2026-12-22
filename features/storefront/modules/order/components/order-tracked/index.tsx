"use client"

import { useEffect } from "react"

// Tells the shop an order was placed (which ad it came from is kept in the browser, see themes/shopeeasy/src/track.ts)
// and sends the Purchase event to Meta's pixel when META_PIXEL_ID is set.
export default function OrderTracked({ orderId }: { orderId: string }) {
  useEffect(() => {
    let utm = null
    let sid = ""
    try {
      utm = JSON.parse(localStorage.fk_utm || "null")
      sid = localStorage.fk_sid || ""
    } catch {
      /* private mode */
    }
    fetch("/api/track", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: "order", o: orderId, sid, u: utm }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const w = window as any
        if (!d?.pixel) return
        // The cart and order pages are not part of the theme, so the pixel is not loaded here yet
        if (!w.fbq) {
          const n: any = (w.fbq = (...a: unknown[]) => (n.callMethod ? n.callMethod(...a) : n.queue.push(a)))
          Object.assign(n, { queue: [], loaded: true, version: "2.0", push: n })
          const s = document.createElement("script")
          s.async = true
          s.src = "https://connect.facebook.net/en_US/fbevents.js"
          document.head.appendChild(s)
          w.fbq("init", d.pixel)
        }
        w.fbq("track", "Purchase", { value: d.value, currency: d.currency })
      })
      .catch(() => {})
  }, [orderId])
  return null
}
