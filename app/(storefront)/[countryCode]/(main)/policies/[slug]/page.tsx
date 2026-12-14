import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { policies } from "@/features/storefront/lib/policies"
import ContactDetails from "@/features/storefront/modules/common/components/contact-details"

// Business details come from the host's environment, so render on request.
export const dynamic = "force-dynamic"

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  return { title: policies[slug]?.title }
}

export default async function PolicyPage({ params }: Props) {
  const { slug } = await params
  if (!Object.hasOwn(policies, slug)) notFound()
  const policy = policies[slug]

  return (
    <div className="flex-1 w-full px-6 max-w-3xl mx-auto py-12 sm:py-16">
      <h1 className="text-3xl font-semibold mb-10">{policy.title}</h1>
      <div className="flex flex-col gap-y-10">
        {policy.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-lg font-semibold mb-2">{section.heading}</h2>
            <p className="text-base leading-7 text-foreground/80">{section.body}</p>
          </section>
        ))}
        <section>
          <h2 className="text-lg font-semibold mb-2">Contact us</h2>
          <ContactDetails />
        </section>
      </div>
    </div>
  )
}
