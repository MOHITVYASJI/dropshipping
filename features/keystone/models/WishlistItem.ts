import { list } from "@keystone-6/core";
import { relationship } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

// A customer's saved product. Written by toggleWishlist; a customer only ever reads their own.
export const WishlistItem = list({
  access: {
    operation: {
      query: ({ session }) => !!session,
      create: permissions.canManageProducts,
      update: permissions.canManageProducts,
      delete: permissions.canManageProducts,
    },
    filter: {
      query: ({ session }) =>
        permissions.canManageProducts({ session }) ? true : { user: { id: { equals: session?.itemId } } },
    },
  },
  ui: { isHidden: true },
  fields: {
    user: relationship({ ref: "User" }),
    product: relationship({ ref: "Product" }),
    ...trackingFields,
  },
});
