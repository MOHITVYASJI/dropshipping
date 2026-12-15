import { getStore } from "@/features/storefront/lib/data/store"
import { getTheme } from "@/features/storefront/lib/theme"

/** Sets the storefront's accent colour. Only values from the preset list reach the page. */
export default async function StoreTheme() {
  const store: any = await getStore()
  return <style>{`:root{--store-primary:${getTheme(store?.theme).primary}}`}</style>
}
