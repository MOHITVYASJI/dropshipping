import { redirect } from "next/navigation";

// `next` comes from the browser: only ever send the shopper to a step of our own checkout
export const isCheckoutStep = (next: unknown): next is string =>
  typeof next === "string" && /^\/[a-z]{2}\/checkout\?step=(delivery|payment|review)$/.test(next);

// The action then answers with the next step already drawn: one request per "Continue", not two
export const redirectToStep = (next: unknown) => {
  if (isCheckoutStep(next)) redirect(next);
};
