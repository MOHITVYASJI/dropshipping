// Staff alerts through a Telegram bot. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID
// (several chat ids can be separated by commas). Never throws: an alert must not break checkout.
export async function sendTelegram(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chats = (process.env.TELEGRAM_CHAT_ID || "").split(",").map((id) => id.trim()).filter(Boolean);
  if (!token || !chats.length) return;
  const base = process.env.TELEGRAM_API_URL || "https://api.telegram.org";

  await Promise.all(
    chats.map(async (chatId) => {
      try {
        const response = await fetch(`${base}/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, text }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) console.error("Telegram alert failed with status", response.status);
      } catch {
        // The request URL carries the bot token, so the error itself is not logged.
        console.error("Telegram alert failed: could not reach Telegram");
      }
    })
  );
}

export async function sendNewOrderAlert(sudo: any, orderId: string, cashOnDelivery: boolean) {
  if (!process.env.TELEGRAM_BOT_TOKEN) return;
  try {
    const order = await sudo.query.Order.findOne({
      where: { id: orderId },
      query: "displayId total lineItems { title variantTitle quantity } shippingAddress { firstName lastName city postalCode phone }",
    });
    const address = order.shippingAddress || {};
    await sendTelegram(
      [
        `New order #${order.displayId}: ${order.total}`,
        cashOnDelivery ? "Payment: Cash on Delivery" : "Payment: paid online",
        ...order.lineItems.map((item: any) => `- ${item.quantity} x ${item.title} (${item.variantTitle})`),
        `${address.firstName || ""} ${address.lastName || ""}, ${address.city || ""} ${address.postalCode || ""}`.trim(),
        address.phone ? `Phone: ${address.phone}` : "",
      ].filter(Boolean).join("\n")
    );
  } catch {
    console.error("Telegram order alert failed for order", orderId);
  }
}
