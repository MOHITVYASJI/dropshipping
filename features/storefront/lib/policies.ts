// Starting text for the store's policy pages. Review it against how you actually sell
// (supplier, delivery time, return window) before taking real orders.
export const policies: Record<string, { title: string; sections: { heading: string; body: string }[] }> = {
  shipping: {
    title: "Shipping policy",
    sections: [
      { heading: "Where we ship", body: "We ship within India." },
      { heading: "Timelines", body: "Orders are usually dispatched in 2 to 4 business days and delivered in 3 to 10 business days, depending on your PIN code. Items made to order can take longer." },
      { heading: "Charges and payment", body: "The shipping charge is shown at checkout before you place the order. Payment is Cash on Delivery: you pay when the parcel reaches you." },
    ],
  },
  returns: {
    title: "Returns and refunds",
    sections: [
      { heading: "Damaged, defective or wrong items", body: "Tell us within 7 days of delivery, with your order number and photos or an unboxing video. We will replace the item or refund you." },
      { heading: "Change of mind and sizes", body: "We do not take returns for change of mind. Items printed or made to order for you cannot be exchanged for a different size, so please check the size before ordering." },
      { heading: "Refunds", body: "For Cash on Delivery orders, approved refunds are sent by UPI or bank transfer within 7 business days of approval." },
      { heading: "Cancellations", body: "You can ask us to cancel an order before it has been dispatched or sent for production." },
    ],
  },
  privacy: {
    title: "Privacy policy",
    sections: [
      { heading: "What we collect", body: "Your name, email address, phone number, delivery address and order history, which you give us when you create an account or place an order." },
      { heading: "How we use it", body: "To process and deliver your orders, answer your questions and keep records the law requires. We do not sell your personal information." },
      { heading: "Who receives it", body: "Only the parties needed to run the store and deliver your order, such as our fulfilment partner, courier, email service and hosting providers." },
      { heading: "Cookies", body: "We use cookies to keep you signed in and to remember your cart and region." },
      { heading: "Your choices", body: "Contact us to see, correct or delete your personal information. Some order records may have to be kept for legal reasons." },
    ],
  },
  terms: {
    title: "Terms of use",
    sections: [
      { heading: "Orders", body: "An order is an offer to buy. We may decline or cancel it, for example if an item is unavailable, a price was listed in error or the address cannot be served." },
      { heading: "Prices", body: "Prices are in Indian rupees. Any shipping charge is shown at checkout before you place the order." },
      { heading: "Accounts", body: "Keep your password private and give accurate contact and delivery details." },
      { heading: "Delivery and returns", body: "Our shipping policy and returns and refunds policy form part of these terms." },
      { heading: "Law", body: "These terms are governed by the laws of India." },
    ],
  },
}
