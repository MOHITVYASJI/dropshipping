// Cashfree Payment Gateway (orders API). Amounts here are minor units (paise); Cashfree takes rupees.
import { createHmac, timingSafeEqual } from "node:crypto";

const API_VERSION = "2023-08-01";
const live = () => process.env.CASHFREE_ENV === "production";

async function api(path: string, body?: unknown, idempotencyKey?: string) {
  const id = process.env.CASHFREE_APP_ID;
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!id || !secret) throw new Error("Cashfree keys are not configured");
  const res = await fetch(`https://${live() ? "api" : "sandbox"}.cashfree.com/pg${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      "x-client-id": id,
      "x-client-secret": secret,
      "x-api-version": API_VERSION,
      "content-type": "application/json",
      ...(idempotencyKey ? { "x-idempotency-key": idempotencyKey } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const json: any = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Cashfree: ${json?.message || res.status}`);
  return json;
}

export async function createPaymentFunction({ cart, amount, currency }: any) {
  const phone = String(cart?.shippingAddress?.phone || "").replace(/\D/g, "").slice(-10);
  if (phone.length !== 10) throw new Error("A 10 digit mobile number is needed to pay online");
  const site = process.env.NEXT_PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL;
  const country = cart.shippingAddress?.country?.iso2?.toLowerCase() || "in";
  const order = await api("/orders", {
    order_id: `bz_${cart.id}_${Date.now().toString(36)}`,
    order_amount: amount / 100,
    order_currency: currency.toUpperCase(),
    customer_details: {
      customer_id: cart.id,
      customer_phone: phone,
      ...(cart.email && !cart.email.endsWith("@guest.invalid") ? { customer_email: cart.email } : {}),
    },
    // Only used when the bank or UPI app leaves the page instead of staying in the pop-up
    ...(site ? { order_meta: { return_url: `${site}/${country}/checkout?step=review&paid={order_id}` } } : {}),
  });
  return { orderId: order.order_id, paymentSessionId: order.payment_session_id, mode: live() ? "production" : "sandbox" };
}

export async function getPaymentStatusFunction({ paymentId }: any) {
  const order = await api(`/orders/${encodeURIComponent(paymentId)}`);
  return {
    status: order.order_status === "PAID" ? "succeeded" : String(order.order_status || "unknown").toLowerCase(),
    amount: Math.round(Number(order.order_amount) * 100),
    currency: order.order_currency,
    data: { orderId: order.order_id, cfOrderId: order.cf_order_id, orderStatus: order.order_status },
  };
}

// Cashfree captures automatically, so there is nothing to do beyond reading the result
export async function capturePaymentFunction({ paymentId }: any) {
  return getPaymentStatusFunction({ paymentId });
}

export async function refundPaymentFunction({ paymentId, amount, idempotencyKey }: any) {
  const refundId = `rf_${createHmac("sha256", "refund").update(String(idempotencyKey || `${paymentId}${amount}`)).digest("hex").slice(0, 30)}`;
  const refund = await api(`/orders/${encodeURIComponent(paymentId)}/refunds`, { refund_amount: amount / 100, refund_id: refundId }, idempotencyKey);
  return { status: refund.refund_status === "SUCCESS" ? "succeeded" : "pending", amount, data: refund };
}

export async function generatePaymentLinkFunction() {
  return null;
}

export async function handleWebhookFunction({ event, headers }: any) {
  const raw = headers.__rawbody ?? headers.__rawBody;
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!raw || !secret) throw new Error("Webhook cannot be verified");
  const timestamp = String(headers["x-webhook-timestamp"] || "");
  const expected = Buffer.from(createHmac("sha256", secret).update(timestamp + raw).digest("base64"));
  const given = Buffer.from(String(headers["x-webhook-signature"] || ""));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new Error("Invalid Cashfree signature");
  const orderId: string = event?.data?.order?.order_id || "";
  const payment = event?.data?.payment || {};
  return {
    isValid: true,
    type: `cashfree.${String(event?.type || "").toLowerCase()}`,
    event: { id: `${payment.cf_payment_id}:${event?.type}` },
    resource: {
      id: orderId,
      paid: payment.payment_status === "SUCCESS",
      amount: Math.round(Number(payment.payment_amount) * 100),
      currency: payment.payment_currency,
      metadata: { cartId: orderId.split("_")[1] },
    },
  };
}
