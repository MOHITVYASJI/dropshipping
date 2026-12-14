import { Metadata } from "next"

import { getStore } from "@/features/storefront/lib/data/store"
import LocalizedClientLink from "@/features/storefront/modules/common/components/localized-client-link"
import ContactDetails from "@/features/storefront/modules/common/components/contact-details"

export const metadata: Metadata = {
  title: "Customer service",
  description: "Shipping, returns and order help.",
}

const sections = [
  {
    id: "orders",
    title: "Tracking an order",
    body: "Sign in to your account and open Orders to see each order's payment and fulfillment status. When an order ships, its carrier and tracking number appear on the order page.",
  },
  {
    id: "shipping",
    title: "Shipping",
    body: "Orders are usually delivered in 3 to 10 business days. The shipping charge is shown at checkout before you place the order.",
  },
  {
    id: "returns",
    title: "Returns and exchanges",
    body: "If an item arrives damaged, defective or wrong, tell us within 7 days of delivery and we will replace it or refund you.",
  },
  {
    id: "contact",
    title: "Contact us",
    body: "Keep your order number handy when you get in touch.",
  },
]

export async function CustomerServicePage() {
  const store = await getStore()
  const name = store?.name || "our store"

  return (
    <div className="flex-1 w-full px-6 max-w-3xl mx-auto py-12 sm:py-16">
      <h1 className="text-3xl font-semibold mb-3">Customer service</h1>
      <p className="text-base text-muted-foreground mb-10">
        Help with orders, shipping and returns at {name}.
      </p>
      <div className="flex flex-col gap-y-10">
        {sections.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24">
            <h2 className="text-lg font-semibold mb-2">{section.title}</h2>
            <p className="text-base leading-7 text-foreground/80">{section.body}</p>
            {section.id === "orders" && (
              <LocalizedClientLink href="/account/orders" className="mt-3 inline-block text-base underline">
                Go to your orders
              </LocalizedClientLink>
            )}
            {(section.id === "shipping" || section.id === "returns") && (
              <LocalizedClientLink href={`/policies/${section.id}`} className="mt-3 inline-block text-base underline">
                Read the full policy
              </LocalizedClientLink>
            )}
            {section.id === "contact" && (
              <div className="mt-3">
                <ContactDetails />
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
