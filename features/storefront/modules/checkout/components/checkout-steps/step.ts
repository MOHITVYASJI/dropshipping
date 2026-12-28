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
  // No step in the address (cart and "Buy now" links): resume where the buyer left off
  return STEPS[asked < 0 ? Math.min(furthest, 2) : Math.min(asked, furthest)]!.id;
}
