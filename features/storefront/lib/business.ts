// Public business details shown on the storefront. Set these as environment variables on the host;
// anything left unset is simply not shown.
export function getBusinessDetails() {
  const read = (value?: string) => value?.trim() || null
  let whatsapp = (process.env.STORE_WHATSAPP || "").replace(/\D/g, "")
  if (whatsapp.length === 10) whatsapp = `91${whatsapp}`

  return {
    legalName: read(process.env.STORE_LEGAL_NAME),
    address: read(process.env.STORE_ADDRESS),
    email: read(process.env.STORE_SUPPORT_EMAIL),
    phone: read(process.env.STORE_SUPPORT_PHONE),
    grievanceOfficer: read(process.env.STORE_GRIEVANCE_OFFICER),
    whatsapp: whatsapp.length > 10 ? whatsapp : null,
  }
}
