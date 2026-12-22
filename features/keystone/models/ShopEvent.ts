import { list } from "@keystone-6/core";
import { integer, select, text } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

// One storefront action (a product viewed, added to the cart, a search), written by /api/track and read by
// Dashboard → Insights. Staff can look but nobody creates them through GraphQL.
export const ShopEvent = list({
  access: { operation: { query: permissions.canManageProducts, create: () => false, update: () => false, delete: permissions.canManageProducts } },
  ui: { label: "Shop events", listView: { initialColumns: ["type", "campaign", "placement", "productId", "value", "createdAt"], initialSort: { field: "createdAt", direction: "DESC" } } },
  fields: {
    type: select({ type: "enum", options: [{ label: "View", value: "view" }, { label: "Add to cart", value: "cart" }, { label: "Search", value: "search" }, { label: "Landing visit", value: "visit" }, { label: "Order", value: "order" }], validation: { isRequired: true }, db: { isNullable: false }, isIndexed: true }),
    productId: text({ isIndexed: true }),
    query: text(),
    results: integer(),
    source: text({ ui: { description: "utm_source of the ad that brought the visitor, e.g. facebook" } }),
    campaign: text({ isIndexed: true }),
    content: text({ ui: { description: "utm_content: the ad name" } }),
    placement: text({ ui: { description: "utm_term: where the ad was shown (Facebook feed, Instagram reels...)" } }),
    orderId: text({ ui: { description: "For order events" } }),
    value: integer({ ui: { description: "Order value in paise, for order events" } }),
    sid: text({ ui: { description: "Random id of the browser, no personal data" } }),
    ...trackingFields,
  },
});
