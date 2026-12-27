"use client"

import { Home, LayoutGrid, PlaySquare, ShoppingCart, User } from "lucide-react"
import { usePathname } from "next/navigation"

// The theme's floating phone bottom bar, on the React pages (account, cart).
export default function BottomNav() {
  const path = usePathname() ?? ""
  const items = [["/", "Home", Home], ["/play", "Play", PlaySquare], ["/categories", "Categories", LayoutGrid], ["/account", "Account", User], ["/cart", "Cart", ShoppingCart]] as const
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-2.5 bottom-[calc(8px+env(safe-area-inset-bottom))] z-40 grid h-[62px] grid-cols-5 rounded-full bg-white/95 p-1 shadow-[0_6px_24px_rgba(16,24,40,.2)] backdrop-blur lg:hidden">
      {items.map(([href, label, Icon]) => {
        const on = href !== "/" && path.includes(href)
        return (
          <a key={href} href={href} aria-current={on ? "page" : undefined} className={`flex flex-col items-center justify-center gap-0.5 rounded-full text-[11px] transition-transform active:scale-90 ${on ? "bg-neutral-200/70 font-bold text-[var(--ks-header,#0b1f4d)]" : "font-medium text-neutral-700"}`}>
            <Icon size={21} />
            {label}
          </a>
        )
      })}
    </nav>
  )
}
