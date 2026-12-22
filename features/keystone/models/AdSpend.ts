import { list } from "@keystone-6/core";
import { calendarDay, integer, text } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

// What was paid to Meta for one campaign on one day, typed in from Ads Manager. Dashboard → Ads sets it against the
// visitors and orders that campaign brought. Use the campaign name exactly as it is in Ads Manager.
export const AdSpend = list({
  access: { operation: { query: permissions.canManageProducts, create: permissions.canManageProducts, update: permissions.canManageProducts, delete: permissions.canManageProducts } },
  ui: { label: "Ad spend", listView: { initialColumns: ["day", "campaign", "amountRupees", "impressions", "clicks"], initialSort: { field: "day", direction: "DESC" } } },
  fields: {
    day: calendarDay({ validation: { isRequired: true }, isIndexed: true }),
    campaign: text({ validation: { isRequired: true, length: { min: 1, max: 120 } } }),
    amountRupees: integer({ validation: { isRequired: true, min: 0 }, label: "Spent (₹)" }),
    impressions: integer({ validation: { min: 0 }, ui: { description: "From Ads Manager, optional" } }),
    clicks: integer({ validation: { min: 0 }, ui: { description: "Link clicks from Ads Manager, optional" } }),
    ...trackingFields,
  },
});
