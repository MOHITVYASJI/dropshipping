"use client"

import { useState } from "react"
import { submitReview } from "@/features/storefront/lib/data/reviews"

export default function ReviewForm({ productId, handle, signedIn }: { productId: string; handle: string; signedIn: boolean }) {
  const [rating, setRating] = useState(0)
  const [title, setTitle] = useState("")
  const [comment, setComment] = useState("")
  const [state, setState] = useState<"idle" | "saving" | "done">("idle")
  const [error, setError] = useState("")

  if (!signedIn) {
    return <p className="text-sm text-muted-foreground">Sign in to your account to write a review.</p>
  }
  if (state === "done") {
    return <p className="text-sm">Thank you. Your review will appear after we approve it.</p>
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!rating) return setError("Choose a star rating.")
    setState("saving")
    setError("")
    const result = await submitReview({ productId, rating, title, comment, handle })
    if (result.ok) return setState("done")
    setState("idle")
    setError(result.error)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 max-w-xl">
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => setRating(n)} className={`h-11 w-11 text-3xl leading-none ${n <= rating ? "text-amber-500" : "text-muted-foreground/40"}`}>
            ★
          </button>
        ))}
      </div>
      <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} placeholder="Title"
        className="h-11 rounded-md border border-input bg-background px-3 text-base" />
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} rows={4} placeholder="Tell others what you think (optional)"
        className="rounded-md border border-input bg-background px-3 py-2 text-base" />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <button disabled={state === "saving"} className="h-11 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground disabled:opacity-60 sm:self-start">
        {state === "saving" ? "Sending..." : "Submit review"}
      </button>
    </form>
  )
}
