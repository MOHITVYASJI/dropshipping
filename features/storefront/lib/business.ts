import { getStore } from "@/features/storefront/lib/data/store"

export interface Contact {
  name: string
  number: string
}

// Public business details, edited by staff under Dashboard > Store. Empty values are not shown.
export async function getBusinessDetails() {
  const store: any = await getStore()
  const contact = (name?: string, value?: string): Contact | null => {
    let number = (value || "").replace(/\D/g, "")
    if (number.length === 10) number = `91${number}`
    return number.length > 10 ? { name: name?.trim() || "us", number } : null
  }

  return {
    storeName: store?.name || "Shopeeasy",
    announcement: store?.announcement?.trim() || "",
    email: store?.supportEmail?.trim() || "",
    address: store?.businessAddress?.trim() || "",
    instagram: /^https:\/\//.test(store?.instagramUrl || "") ? (store.instagramUrl as string) : "",
    owners: [store?.contactName, store?.contactNameAlt].map((name) => name?.trim()).filter(Boolean) as string[],
    contacts: [contact(store?.contactName, store?.whatsapp), contact(store?.contactNameAlt, store?.whatsappAlt)].filter(Boolean) as Contact[],
  }
}
