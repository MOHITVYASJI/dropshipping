import { GraphQLError } from "graphql";
import { permissions } from "../access";
import { enqueueWebhookOutbox, subscribedWebhookEndpointIds } from "../../webhooks/outbox";

const refused = (message: string) => new GraphQLError(message, { extensions: { code: "COD_REFUSED" } });

// Staff confirm that the cash for a Cash on Delivery order was collected.
async function markCodPaymentReceived(root: any, { paymentId }: { paymentId: string }, context: any) {
  if (!permissions.canManagePayments({ session: context.session })) {
    throw refused("You do not have permission to manage payments");
  }
  const sudo = context.sudo();
  const endpointIds = await subscribedWebhookEndpointIds(sudo, "payment.captured");

  await sudo.prisma.$transaction(async (tx: any) => {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      select: { data: true, amount: true, currencyCode: true, orderId: true },
    });
    if (payment?.data?.method !== "cod" || !payment.orderId) throw refused("Cash on Delivery payment not found");
    const order = await tx.order.findUnique({ where: { id: payment.orderId }, select: { id: true, status: true } });
    if (!order || order.status === "canceled") throw refused("This order is canceled or missing");
    // Conditional update: two clicks cannot record the money twice.
    const claimed = await tx.payment.updateMany({
      where: { id: paymentId, status: "pending" },
      data: { status: "captured", capturedAt: new Date() },
    });
    if (claimed.count !== 1) return;
    await tx.capture.create({
      data: { amount: payment.amount, paymentId, metadata: { method: "cod" }, createdBy: context.session.itemId },
    });
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: "PAYMENT_CAPTURED",
        data: { paymentId, amount: payment.amount, currencyCode: payment.currencyCode, source: "cod" },
      },
    });
    await enqueueWebhookOutbox(tx, endpointIds, "payment.captured", "Payment", paymentId, {
      id: paymentId, orderId: order.id, amount: payment.amount, currencyCode: payment.currencyCode,
    });
  });

  return true;
}

export default markCodPaymentReceived;
