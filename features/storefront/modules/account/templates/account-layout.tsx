import React from "react"

import AccountNav from "../components/account-nav"

type CustomerInfoForLayout = { id: string; firstName?: string | null; lastName?: string | null }

// Sign-in is a centred card; the signed-in area is a menu card beside the page (tabs on a phone).
const AccountLayout: React.FC<{ customer: CustomerInfoForLayout | null; children: React.ReactNode }> = ({ customer, children }) => (
  <div className="mx-auto w-full max-w-[1100px] px-3 py-4 sm:px-6 sm:py-8" data-testid="account-page">
    {customer ? (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[250px_1fr]">
        <AccountNav customer={customer} />
        <div className="min-w-0 rounded-lg bg-white p-4 shadow-sm sm:p-6">{children}</div>
      </div>
    ) : (
      <div className="mx-auto max-w-md rounded-lg bg-white p-6 shadow-sm">{children}</div>
    )}
    <p className="mt-6 text-center text-sm text-neutral-500">
      Need help? <a className="font-medium text-[var(--ks-header,#2874f0)]" href="/customer-service">Customer service</a>
    </p>
  </div>
)

export default AccountLayout
