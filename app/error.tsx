'use client'

// Shown instead of a blank screen when a page crashes.
export default function Error({ reset }: { error: Error; reset: () => void }) {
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
