export const STEPS = [
  { id: "address", label: "Address" },
  { id: "delivery", label: "Delivery" },
  { id: "payment", label: "Payment" },
  { id: "review", label: "Confirm" },
] as const;

/** The step to show: what the address bar asks for, but never past a step that isn't filled in yet */
export function checkoutStep(wanted: string | null, hasAddress: boolean, hasShipping: boolean) {
  const furthest = !hasAddress ? 0 : !hasShipping ? 1 : 3;
  const asked = STEPS.findIndex((s) => s.id === wanted);
  // No step in the address (cart and "Buy now" links): start at the beginning, nothing is skipped for the buyer
  return STEPS[Math.min(Math.max(asked, 0), furthest)]!.id;
}
