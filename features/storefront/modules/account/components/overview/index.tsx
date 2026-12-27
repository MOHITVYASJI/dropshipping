import { Heart, MapPin, Package, UserRound } from "lucide-react"
import ChevronDown from "@/features/storefront/modules/common/icons/chevron-down" 
import LocalizedClientLink from "@/features/storefront/modules/common/components/localized-client-link" 
import { formatAmount } from "@/features/storefront/lib/util/prices" // Added formatAmount
import { CustomerProfile, OrderSummary, OrdersList } from "@/features/storefront/types/account" // Import new types
 
type OverviewProps = {
  user: CustomerProfile
  orders: OrdersList
}

const Stat = ({ label, value, id }: { label: string; value: string | number; id: string }) => (
  <div className="rounded-lg border bg-white p-4">
    <div className="text-xs uppercase tracking-wide text-neutral-500">{label}</div>
    <div className="mt-1 text-2xl font-semibold" data-testid={id} data-value={value}>{value}</div>
  </div>
)

const Overview = ({ user, orders }: OverviewProps) => {
  return (
    <div data-testid="overview-page-wrapper" className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-xl font-semibold" data-testid="welcome-message" data-value={user?.firstName}>Hello {user?.firstName}</h1>
        <span className="text-xs text-neutral-500">Signed in as <span className="font-semibold text-neutral-800" data-testid="customer-email" data-value={user?.email}>{user?.email}</span></span>
      </div>
      <div className="grid grid-cols-4 gap-2" aria-label="Shortcuts">
        {([["/account/orders", "Orders", Package], ["/wishlist", "Wishlist", Heart], ["/account/addresses", "Addresses", MapPin], ["/account/profile", "Profile", UserRound]] as const).map(([href, label, Icon]) => {
          const cls = "flex flex-col items-center gap-1.5 rounded-xl border bg-white py-3 text-xs font-semibold"
          const inner = <><span className="grid size-10 place-items-center rounded-full bg-orange-50 text-[#f26a0d]"><Icon size={20} /></span>{label}</>
          return href === "/wishlist" ? <a key={href} href={href} className={cls}>{inner}</a> : <LocalizedClientLink key={href} href={href} className={cls}>{inner}</LocalizedClientLink>
        })}
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Profile" value={`${getProfileCompletion(user)}%`} id="customer-profile-completion" />
        <Stat label="Addresses" value={user?.addresses?.length || 0} id="addresses-count" />
        <Stat label="Orders" value={orders?.length || 0} id="orders-count" />
      </div>
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Recent orders</h2>
          {orders?.length > 0 && <LocalizedClientLink href="/account/orders" className="text-sm font-medium text-[var(--ks-header,#0b1f4d)]">View all</LocalizedClientLink>}
        </div>
        <ul className="flex flex-col gap-3" data-testid="orders-wrapper">
          {orders && orders.length > 0 ? (
            orders.slice(0, 5).map((order: OrderSummary) => (
              <li key={order.id} data-testid="order-wrapper" data-value={order.id}>
                <LocalizedClientLink href={`/account/orders/details/${order.id}`} className="flex items-center justify-between gap-3 rounded-lg border bg-white p-4 hover:border-[var(--ks-header,#0b1f4d)]">
                  <div className="grid flex-1 grid-cols-3 gap-x-3 text-xs">
                    <span className="text-neutral-500">Order</span>
                    <span className="text-neutral-500">Placed</span>
                    <span className="text-neutral-500">Total</span>
                    <span className="font-semibold" data-testid="order-id" data-value={order.displayId}>#{order.displayId}</span>
                    <span data-testid="order-created-date">{new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                    <span className="font-semibold" data-testid="order-amount">{order.total}</span>
                  </div>
                  <ChevronDown className="-rotate-90" />
                </LocalizedClientLink>
              </li>
            ))
          ) : (
            <li className="rounded-lg border border-dashed p-8 text-center text-sm text-neutral-500" data-testid="no-orders-message">
              No orders yet. <LocalizedClientLink href="/" className="font-medium text-[var(--ks-header,#0b1f4d)]">Start shopping</LocalizedClientLink>
            </li>
          )}
        </ul>
      </section>
    </div>
  )
}

const getProfileCompletion = (user: CustomerProfile) => {
  let count = 0

  if (!user) {
    return 0
  }

  if (user.email) {
    count++
  }

  if (user.firstName && user.lastName) {
    count++
  }

  if (user.phone) {
    count++
  }

  if (user.billingAddress) {
    count++
  }

  return (count / 4) * 100
}

export default Overview