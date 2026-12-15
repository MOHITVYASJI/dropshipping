'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { markCodPaymentReceivedAction } from '../actions/refund'

export function CodPaymentButton({ orderId, paymentId, amount }: { orderId: string; paymentId: string; amount: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const confirm = async () => {
    setBusy(true)
    setError('')
    const response = await markCodPaymentReceivedAction(orderId, paymentId)
    setBusy(false)
    if (!response.success) return setError((response as { error?: string }).error || 'Could not save. Try again.')
    router.refresh()
  }
  return (
    <div className="mb-4 space-y-2">
      <p>Cash on Delivery: {amount} to collect.</p>
      <Button size="sm" onClick={confirm} disabled={busy}>{busy ? 'Saving...' : 'Cash received'}</Button>
      {error && <p className="text-destructive">{error}</p>}
    </div>
  )
}
