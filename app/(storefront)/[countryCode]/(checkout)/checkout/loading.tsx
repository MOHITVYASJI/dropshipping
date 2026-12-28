// Shown the moment checkout is tapped, while the cart is read on the server
export default function CheckoutLoading() {
  return (
    <div className="max-w-[1440px] w-full mx-auto px-6 py-12 animate-pulse" aria-busy="true" aria-label="Loading checkout">
      <div className="h-7 w-full rounded bg-muted mb-8" />
      {[1, 2, 3, 4].map((i) => <div key={i} className="h-11 rounded bg-muted mb-4 sm:max-w-xl" />)}
    </div>
  )
}
