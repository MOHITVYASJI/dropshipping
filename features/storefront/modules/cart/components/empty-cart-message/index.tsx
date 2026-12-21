import LocalizedClientLink from "@/features/storefront/modules/common/components/localized-client-link"

const EmptyCartMessage = () => (
  <div className="flex flex-col items-center rounded-lg bg-white px-4 py-16 text-center shadow-sm" data-testid="empty-cart-message">
    <div className="mb-4 text-5xl" aria-hidden>🛒</div>
    <h1 className="text-lg font-semibold">Your cart is empty</h1>
    <p className="mb-6 mt-1 max-w-sm text-sm text-neutral-500">Add something you like and it will show up here.</p>
    <LocalizedClientLink href="/" className="rounded-md bg-[var(--ks-header,#2874f0)] px-8 py-3 text-sm font-semibold text-white">
      Shop now
    </LocalizedClientLink>
  </div>
)

export default EmptyCartMessage
