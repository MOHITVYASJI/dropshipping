import { getProductReviews } from "@/features/storefront/lib/data/reviews"
import { getUser } from "@/features/storefront/lib/data/user"
import ReviewForm from "./review-form"
import Stars from "./stars"

export default async function Reviews({ productId, handle }: { productId: string; handle: string }) {
  const [{ reviews, count, average }, user] = await Promise.all([getProductReviews(productId), getUser()])

  return (
    <section id="reviews" className="max-w-[1440px] w-full mx-auto px-6 py-10 border-t border-border">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-6">
        <h2 className="text-lg font-medium">Customer reviews</h2>
        {count > 0 && (
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <Stars value={average} /> {average.toFixed(1)} ({count})
          </span>
        )}
      </div>
      {count === 0 ? (
        <p className="text-sm text-muted-foreground mb-8">No reviews yet. Be the first to review this product.</p>
      ) : (
        <ul className="flex flex-col gap-6 mb-10 max-w-2xl">
          {reviews.map((review) => (
            <li key={review.id} className="flex flex-col gap-1">
              <Stars value={review.rating} size="text-sm" />
              <p className="font-medium">{review.title}</p>
              {review.comment && <p className="text-sm leading-6 text-foreground/80 whitespace-pre-line">{review.comment}</p>}
              <p className="text-xs text-muted-foreground">
                {review.authorName}{review.verifiedPurchase ? " · Verified purchase" : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
      <h3 className="text-base font-medium mb-3">Write a review</h3>
      <ReviewForm productId={productId} handle={handle} signedIn={Boolean(user)} />
    </section>
  )
}
