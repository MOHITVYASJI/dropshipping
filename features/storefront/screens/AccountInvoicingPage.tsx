import { redirect } from "next/navigation"

// Business accounts are switched off for this shop: old links land on the account page
export async function AccountInvoicingPage({ params }: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await params
  redirect(`/${countryCode}/account`)
}
