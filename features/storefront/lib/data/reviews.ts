"use server"
import { gql } from "graphql-request"
import { openfrontClient } from "../config"
import { getAuthHeaders } from "./cookies"
import { revalidatePath } from "next/cache"

export type Review = {
  id: string
  title: string
  comment: string
  rating: number
  authorName: string
  verifiedPurchase: boolean
  createdAt: string
}

export async function getProductReviews(productId: string): Promise<{ reviews: Review[]; count: number; average: number }> {
  try {
    const { productReviews } = await openfrontClient.request(
      gql`
        query ProductReviews($productId: ID!) {
          productReviews(
            where: { product: { id: { equals: $productId } }, status: { equals: approved } }
            orderBy: [{ createdAt: desc }]
            take: 50
          ) { id title comment rating authorName verifiedPurchase createdAt }
        }
      `,
      { productId }
    )
    const reviews: Review[] = productReviews || []
    const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0
    return { reviews, count: reviews.length, average }
  } catch (error) {
    console.error("Error fetching reviews:", error)
    return { reviews: [], count: 0, average: 0 }
  }
}

export async function submitReview(input: { productId: string; rating: number; title: string; comment: string; handle: string }) {
  try {
    const headers = await getAuthHeaders()
    await openfrontClient.request(
      gql`
        mutation SubmitReview($productId: ID!, $rating: Int!, $title: String!, $comment: String) {
          submitProductReview(productId: $productId, rating: $rating, title: $title, comment: $comment)
        }
      `,
      { productId: input.productId, rating: input.rating, title: input.title, comment: input.comment },
      headers
    )
    revalidatePath(`/[countryCode]/products/${input.handle}`, "page")
    return { ok: true as const }
  } catch (error: any) {
    const message = error?.response?.errors?.[0]?.message
    return { ok: false as const, error: message || "Could not save your review. Please try again." }
  }
}
