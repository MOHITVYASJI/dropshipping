import { Home, LayoutGrid, PlaySquare, ShoppingCart, User } from "lucide-react"

// The theme's phone bottom bar, on the React pages (account, cart).
export default function BottomNav() {
  const items = [["/", "Home", Home], ["/play", "Play", PlaySquare], ["/categories", "Categories", LayoutGrid], ["/account", "Account", User], ["/cart", "Cart", ShoppingCart]] as const
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-40 grid h-[58px] grid-cols-5 border-t bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      {items.map(([href, label, Icon]) => (
        <a key={href} href={href} className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-neutral-600">
          <Icon size={21} />
          {label}
        </a>
      ))}
    </nav>
  )
}
