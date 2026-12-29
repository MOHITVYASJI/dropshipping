"use client"
import { useLinkStatus } from 'next/link'
import { Loader2 } from "lucide-react"

const LinkStatus = () => {
  const { pending } = useLinkStatus()
  return pending ? (
    <Loader2 
      aria-label="Loading"
      className="mr-2 h-4 w-4 animate-spin"
    />
  ) : null
}

export default LinkStatus 