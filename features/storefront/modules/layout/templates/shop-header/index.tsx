import { Heart, Mic, Moon, Search, User } from "lucide-react"
import { Suspense } from "react"

import LocalizedClientLink from "@/features/storefront/modules/common/components/localized-client-link"
import CartButton from "@/features/storefront/modules/layout/components/cart-button"
import { getStore } from "@/features/storefront/lib/data/store"
import BackButton from "./back-button"

// Same look as the theme's inner-page header: on phones just back, logo and icons; the search box is for wide screens.
export default async function ShopHeader() {
  const store = await getStore()
  const link = "flex items-center gap-1 text-sm font-medium text-white hover:opacity-90"
  return (
    <header
      className="bz-keep sticky top-0 z-50 text-white shadow-sm"
      style={{ background: "var(--ks-header, #0b1f4d)" }}
    >
      <div className="mx-auto flex max-w-[1240px] items-center gap-x-3 px-3 py-2 sm:gap-x-6 sm:px-6 sm:py-3">
        <BackButton />
        <LocalizedClientLink href="/" className="mr-auto shrink-0 sm:mr-0 rounded-lg bg-white px-2 py-1" data-testid="nav-store-link">
          <img src="/images/brand/logo.png" alt={store?.name || "Bazzimar"} className="h-6 w-auto sm:h-8" />
        </LocalizedClientLink>
        <form action="/search" className="hidden items-center rounded-md bg-white sm:flex sm:flex-1" role="search">
          <input name="q" type="search" placeholder="Search for products, brands and more" aria-label="Search products" className="h-10 w-full rounded-md bg-transparent px-3 text-sm text-neutral-900 outline-none" />
          <button type="button" data-voice aria-label="Search by voice" className="hidden px-2 text-neutral-500 [.bz-voice_&]:block"><Mic size={18} /></button>
          <button className="px-3 text-[var(--ks-header,#0b1f4d)]" aria-label="Search"><Search size={18} /></button>
        </form>
        <nav className="ml-auto flex items-center gap-4 sm:gap-6">
          <a href="/search" className={`${link} sm:hidden`} aria-label="Search"><Search size={20} /></a>
          <button type="button" data-theme-toggle className={link} aria-label="Switch light or dark theme"><Moon size={18} /></button>
          <LocalizedClientLink href="/account" className={link} data-testid="nav-account-link" aria-label="Account"><User size={18} /><span className="hidden sm:inline">Account</span></LocalizedClientLink>
          <a href="/wishlist" className={link} aria-label="Wishlist"><Heart size={18} /><span className="hidden sm:inline">Wishlist</span></a>
          <div className="hidden text-sm font-medium text-white sm:block [&_a]:text-white [&_button]:text-white">
            <Suspense fallback={<LocalizedClientLink href="/cart" className={link}>Cart (0)</LocalizedClientLink>}>
              <CartButton />
            </Suspense>
          </div>
        </nav>
      </div>
    </header>
  )
}
