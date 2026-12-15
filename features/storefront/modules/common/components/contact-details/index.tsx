import { getBusinessDetails } from "@/features/storefront/lib/business"

export default async function ContactDetails() {
  const { storeName, owners, contacts, email, address, instagram } = await getBusinessDetails()
  const rows = [
    { label: "Business name", value: storeName },
    { label: "Run by", value: owners.join(" and ") },
    { label: "Address", value: address },
    { label: "Email", value: email, href: `mailto:${email}` },
    ...contacts.map((contact) => ({
      label: `WhatsApp (${contact.name})`,
      value: `+${contact.number}`,
      href: `https://wa.me/${contact.number}`,
    })),
    { label: "Instagram", value: instagram, href: instagram },
    { label: "Grievance officer", value: owners[0] },
  ].filter((row) => row.value)

  return (
    <dl className="flex flex-col gap-y-2 text-base leading-7">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-col sm:flex-row sm:gap-x-3">
          <dt className="sm:w-48 shrink-0 text-muted-foreground">{row.label}</dt>
          <dd className="text-foreground/80 break-words">
            {"href" in row && row.href ? <a href={row.href} className="underline">{row.value}</a> : row.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
