"use client"

import clsx from "clsx"
import {
  LogOut,
  User,
  MapPin,
  Package,
  FileText,
  Receipt,
  Moon,
} from "lucide-react"
import { useParams, usePathname } from "next/navigation"

import LocalizedClientLink from "@/features/storefront/modules/common/components/localized-client-link"
import { signOut } from "@/features/storefront/lib/data/user"

// Define inline type based on GraphQL User schema
type CustomerInfoForNav = {
  id: string;
  firstName?: string | null; // Correct field name from schema
  lastName?: string | null; // Correct field name from schema
};

type AccountNavProps = {
  customer: CustomerInfoForNav | null; // Use updated type
};

const AccountNav = ({
  customer,
}: AccountNavProps) => {
  const params = useParams()
  const route = usePathname()

  // Handle case where countryCode is missing or invalid
  if (typeof params?.countryCode !== "string") {
    // Or return a loading/error state, or disable links
    return null
  }
  const countryCode = params.countryCode

  const handleLogout = async () => {
    await signOut(countryCode)
  }

  const items = [
    { href: "/account", label: "Overview", icon: User, id: "overview-link" },
    { href: "/account/orders", label: "Orders", icon: Package, id: "orders-link" },
    { href: "/account/addresses", label: "Addresses", icon: MapPin, id: "addresses-link" },
    { href: "/account/profile", label: "Profile", icon: User, id: "profile-link" },
    { href: "/account/invoices", label: "Invoices", icon: Receipt, id: "invoices-link" },
  ]
  const here = route?.split(countryCode)[1] ?? ""
  const on = (href: string) => (href === "/account" ? here === href : here.startsWith(href))

  return (
    <nav className="md:rounded-lg md:bg-white md:p-2 md:shadow-sm" data-testid="account-nav" aria-label="Account">
      <div className="mb-3 hidden items-center gap-3 border-b px-3 pb-3 pt-2 md:flex">
        <span className="grid size-10 place-items-center rounded-full bg-[var(--ks-header,#0b1f4d)] font-semibold text-white">{(customer?.firstName || "?").slice(0, 1).toUpperCase()}</span>
        <div className="text-sm"><div className="text-neutral-500">Hello,</div><div className="font-semibold">{customer?.firstName}</div></div>
      </div>
      <ul className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:gap-0 md:overflow-visible md:pb-0 [scrollbar-width:none]">
        {items.map(({ href, label, icon: Icon, id }) => (
          <li key={href} className="shrink-0">
            <LocalizedClientLink
              href={href}
              data-testid={id}
              className={clsx("flex items-center gap-2 rounded-full border bg-white px-4 py-2 text-sm md:rounded-md md:border-0 md:px-3 md:py-3", on(href) ? "border-[var(--ks-header,#0b1f4d)] font-semibold text-[var(--ks-header,#0b1f4d)] md:bg-orange-50" : "text-neutral-700 hover:bg-neutral-50")}
            >
              <Icon size={18} />
              {label}
            </LocalizedClientLink>
          </li>
        ))}
        <li className="shrink-0">
          {/* handled by public/images/brand/fx.js */}
          <button type="button" data-theme-toggle className="flex w-full items-center gap-2 rounded-full border bg-white px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50 md:rounded-md md:border-0 md:px-3 md:py-3">
            <Moon size={18} />
            Dark mode
          </button>
        </li>
        <li className="shrink-0">
          <button type="button" onClick={handleLogout} data-testid="logout-button" className="flex w-full items-center gap-2 rounded-full border bg-white px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50 md:rounded-md md:border-0 md:px-3 md:py-3">
            <LogOut size={18} />
            Log out
          </button>
        </li>
      </ul>
    </nav>
  )
}

export default AccountNav
