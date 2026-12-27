import { MessageCircle } from "lucide-react"
import { getBusinessDetails } from "@/features/storefront/lib/business"

const chatUrl = (number: string) =>
  `https://wa.me/${number}?text=${encodeURIComponent("Hi, I have a question about my order.")}`

// a round icon on phones, so it does not cover the text under it
const pill = "flex h-12 min-w-12 items-center justify-center gap-2 rounded-full bg-[#25D366] text-sm font-semibold text-black shadow-lg sm:px-4"
const label = <><MessageCircle size={22} aria-hidden /><span className="sr-only sm:not-sr-only">WhatsApp us</span></>

/** Click-to-chat; with two numbers the shopper picks who to message. No JavaScript needed. */
export default async function WhatsAppButton() {
  const { contacts } = await getBusinessDetails()
  if (!contacts.length) return null

  return (
    <div className="fixed bottom-20 right-4 sm:bottom-4 z-40">
      {contacts.length === 1 ? (
        <a href={chatUrl(contacts[0].number)} target="_blank" rel="noreferrer" className={pill}>
          {label}
        </a>
      ) : (
        <details className="flex flex-col items-end">
          <summary className={`${pill} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>{label}</summary>
          <div className="absolute bottom-full right-0 mb-2 flex w-48 flex-col rounded-lg border border-border bg-background p-1 shadow-lg">
            {contacts.map((contact) => (
              <a key={contact.number} href={chatUrl(contact.number)} target="_blank" rel="noreferrer" className="rounded-md px-3 py-2.5 text-sm hover:bg-muted">
                Chat with {contact.name}
              </a>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
