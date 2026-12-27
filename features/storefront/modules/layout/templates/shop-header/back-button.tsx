"use client"

import { ChevronLeft } from "lucide-react"

export default function BackButton() {
  return (
    <button type="button" aria-label="Go back" className="-ml-2 sm:hidden" onClick={() => (history.length > 1 ? history.back() : location.assign("/"))}>
      <ChevronLeft size={26} />
    </button>
  )
}
