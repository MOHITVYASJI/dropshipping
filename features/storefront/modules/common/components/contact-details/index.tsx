import { getBusinessDetails } from "@/features/storefront/lib/business"

export default function ContactDetails() {
  const { legalName, address, email, phone, grievanceOfficer, whatsapp } = getBusinessDetails()
  const rows = [
    { label: "Business name", value: legalName },
    { label: "Address", value: address },
    { label: "Email", value: email, href: email ? `mailto:${email}` : undefined },
    { label: "Phone", value: phone, href: phone ? `tel:${phone.replace(/\s/g, "")}` : undefined },
    { label: "WhatsApp", value: whatsapp ? `+${whatsapp}` : null, href: `https://wa.me/${whatsapp}` },
    { label: "Grievance officer", value: grievanceOfficer },
  ].filter((row) => row.value)

  if (!rows.length) {
    return <p className="text-base leading-7 text-foreground/80">Our contact details are being updated.</p>
  }

  return (
    <dl className="flex flex-col gap-y-2 text-base leading-7">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-col sm:flex-row sm:gap-x-3">
          <dt className="sm:w-40 shrink-0 text-muted-foreground">{row.label}</dt>
          <dd className="text-foreground/80 break-words">
            {row.href ? <a href={row.href} className="underline">{row.value}</a> : row.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
