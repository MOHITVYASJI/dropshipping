import LocalizedClientLink from "@/features/storefront/modules/common/components/localized-client-link"
import Logo from "@/features/storefront/modules/layout/components/logo"
import { getBusinessDetails } from "@/features/storefront/lib/business"

// Same navy footer as the theme pages (themes/shopeeasy/snippets/footer.liquid).
export default async function Footer() {
  const { storeName, email, address, contacts } = await getBusinessDetails()
  const columns: [string, [string, string][]][] = [
    ["Shop", [["All products", "/products"], ["Categories", "/categories"], ["Play", "/play"], ["Wishlist", "/wishlist"], ["Sell on Bazzimar", "/sell"], ["My account", "/account"]]],
    ["Policies", [["Shipping", "/policies/shipping"], ["Returns", "/policies/returns"], ["Privacy", "/policies/privacy"], ["Terms", "/policies/terms"], ["Customer service", "/customer-service"]]],
  ]

  return (
    <footer className="bz-keep w-full bg-[#08173a] pb-[80px] text-sm text-slate-300 lg:pb-0">
      <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-6 px-4 py-8 md:grid-cols-4">
        <div className="col-span-2 space-y-3 md:col-span-1">
          <Logo />
          <p>Shop, gadgets and more, delivered across India.</p>
        </div>
        {columns.map(([title, links]) => (
          <div key={title}>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">{title}</h2>
            <ul className="space-y-2">
              {links.map(([label, href]) => (
                <li key={href}>
                  {/* /play, /wishlist and friends are theme pages: a full load, without the country prefix */}
                  {["/play", "/wishlist", "/sell", "/categories"].includes(href) ? (
                    <a className="hover:text-white" href={href}>{label}</a>
                  ) : (
                    <LocalizedClientLink className="hover:text-white" href={href}>{label}</LocalizedClientLink>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="col-span-2 md:col-span-1">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Contact us</h2>
          <ul className="space-y-2">
            {contacts.map((c) => (
              <li key={c.number}><a className="hover:text-white" href={`https://wa.me/${c.number}`} target="_blank" rel="noopener noreferrer">WhatsApp +{c.number}</a></li>
            ))}
            {email && <li><a className="hover:text-white" href={`mailto:${email}`}>{email}</a></li>}
            {address && <li className="text-slate-400">{address}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-slate-400">
        <span suppressHydrationWarning>© {new Date().getFullYear()} {storeName}. All rights reserved.</span> · Cash on Delivery
      </div>
    </footer>
  )
}
