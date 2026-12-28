'use client'
import { useEffect } from 'react'

// Shown instead of a blank screen when a page crashes.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    navigator.sendBeacon?.('/api/client-error', `${location.pathname}${location.search} | ${error.name}: ${error.message} | ${error.digest ?? ''} | ${error.stack?.slice(0, 800) ?? ''} | ${navigator.userAgent}`)
    // Most crashes are a page left over from before an update, or a dropped request: one fresh load fixes them
    try {
      const last = Number(sessionStorage.getItem('bz-reload') || 0)
      if (Date.now() - last > 30000) {
        sessionStorage.setItem('bz-reload', String(Date.now()))
        location.reload()
      }
    } catch {}
  }, [error])
  return (
    <div role="alert" style={{ minHeight: '70vh', display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 16, padding: 24, textAlign: 'center' }}>
      <img src="/images/brand/logo.png" alt="Bazzimar" style={{ height: 48, background: '#fff', borderRadius: 8, padding: 4 }} />
      <h1 style={{ fontSize: 20, fontWeight: 700 }}>Something went wrong</h1>
      <p>Please try again. Your cart is safe.</p>
      <button onClick={reset} style={{ background: '#0b1f4d', color: '#fff', border: 0, borderRadius: 8, padding: '10px 24px', fontWeight: 600 }}>Try again</button>
      <a href="/" style={{ textDecoration: 'underline' }}>Go to home page</a>
    </div>
  )
}
