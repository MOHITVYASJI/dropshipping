import { Heart, Search, User } from "lucide-react"
import { Suspense } from "react"

import LocalizedClientLink from "@/features/storefront/modules/common/components/localized-client-link"
import CartButton from "@/features/storefront/modules/layout/components/cart-button"
import { getStore } from "@/features/storefront/lib/data/store"

// Same look as the theme's header (navy bar, search in the middle) so cart and account pages feel like the rest of the shop.
export default async function ShopHeader() {
  const store = await getStore()
  const link = "flex items-center gap-1 text-sm font-medium text-white hover:opacity-90"
  return (
    <header
      className="sticky top-0 z-50 text-white shadow-sm"
      style={{ background: "linear-gradient(180deg, var(--ks-header, #0b1f4d), color-mix(in srgb, var(--ks-header, #0b1f4d) 84%, #000))" }}
    >
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:flex-nowrap sm:gap-x-6 sm:px-6">
        <LocalizedClientLink href="/" className="shrink-0 rounded-lg bg-white px-2 py-1" data-testid="nav-store-link">
          <img src="/images/brand/logo.png" alt={store?.name || "Bazzimar"} className="h-7 w-auto sm:h-8" />
        </LocalizedClientLink>
        <form action="/search" className="order-last flex basis-full items-center rounded-md bg-white sm:order-none sm:flex-1 sm:basis-0" role="search">
          <input name="q" type="search" placeholder="Search for products, brands and more" aria-label="Search products" className="h-10 w-full rounded-md bg-transparent px-3 text-sm text-neutral-900 outline-none" />
          <button className="px-3 text-[var(--ks-header,#0b1f4d)]" aria-label="Search"><Search size={18} /></button>
        </form>
        <nav className="ml-auto flex items-center gap-4 sm:gap-6">
          <LocalizedClientLink href="/account" className={link} data-testid="nav-account-link"><User size={18} /><span className="hidden sm:inline">Account</span></LocalizedClientLink>
          <a href="/wishlist" className={link}><Heart size={18} /><span className="hidden sm:inline">Wishlist</span></a>
          <div className="text-sm font-medium text-white [&_a]:text-white [&_button]:text-white">
            <Suspense fallback={<LocalizedClientLink href="/cart" className={link}>Cart (0)</LocalizedClientLink>}>
              <CartButton />
            </Suspense>
          </div>
        </nav>
      </div>
    </header>
  )
}
