import { getBusinessDetails } from "@/features/storefront/lib/business"

export default async function AnnouncementBar() {
  const { announcement } = await getBusinessDetails()
  if (!announcement) return null
  return (
    <p className="bg-primary px-4 py-2 text-center text-xs font-medium leading-5 text-primary-foreground">
      {announcement}
    </p>
  )
}
