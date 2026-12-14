import { getBusinessDetails } from "@/features/storefront/lib/business"

/** Click-to-chat link; renders only when STORE_WHATSAPP is set. */
export default function WhatsAppButton() {
  const { whatsapp } = getBusinessDetails()
  if (!whatsapp) return null

  return (
    <a
      href={`https://wa.me/${whatsapp}?text=${encodeURIComponent("Hi, I have a question about my order.")}`}
      target="_blank"
      rel="noreferrer"
      className="fixed bottom-20 right-4 sm:bottom-4 z-50 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-black shadow-lg"
    >
      WhatsApp us
    </a>
  )
}
