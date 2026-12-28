import { list } from "@keystone-6/core";
import { text } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

// Browsers that allowed offer notifications. Rows are added by /api/push; Dashboard → Notifications sends to them.
export const PushSubscription = list({
  access: { operation: { query: permissions.canManageSalesChannels, create: () => false, update: () => false, delete: permissions.canManageSalesChannels } },
  ui: { isHidden: true },
  fields: {
    endpoint: text({ isIndexed: "unique", validation: { isRequired: true } }),
    p256dh: text({ validation: { isRequired: true } }),
    auth: text({ validation: { isRequired: true } }),
    // For order messages: who this browser is, and the checkout it was last on / last reminded about
    userId: text(),
    cartId: text(),
    nudgedCartId: text(),
    ...trackingFields,
  },
});
