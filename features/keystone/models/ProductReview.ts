import { list } from "@keystone-6/core";
import { checkbox, integer, relationship, select, text } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

// Customers submit through submitProductReview; staff approve or reject here. Visitors only see approved ones.
export const ProductReview = list({
  access: {
    operation: {
      query: () => true,
      create: permissions.canManageProducts,
      update: permissions.canManageProducts,
      delete: permissions.canManageProducts,
    },
    filter: {
      query: ({ session }) =>
        permissions.canManageProducts({ session }) ? true : { status: { equals: "approved" } },
    },
  },
  ui: {
    labelField: "title",
    listView: {
      initialColumns: ["title", "rating", "status", "product", "authorName"],
      initialSort: { field: "createdAt", direction: "DESC" },
    },
  },
  fields: {
    title: text({ validation: { isRequired: true, length: { max: 120 } } }),
    comment: text({ validation: { length: { max: 2000 } }, ui: { displayMode: "textarea" } }),
    rating: integer({ validation: { isRequired: true, min: 1, max: 5 } }),
    status: select({
      type: "enum",
      options: [
        { label: "Waiting for approval", value: "pending" },
        { label: "Approved", value: "approved" },
        { label: "Rejected", value: "rejected" },
      ],
      defaultValue: "pending",
      validation: { isRequired: true },
    }),
    authorName: text({ validation: { isRequired: true } }),
    verifiedPurchase: checkbox({ defaultValue: false }),
    product: relationship({ ref: "Product.reviews" }),
    user: relationship({
      ref: "User",
      access: { read: permissions.canManageProducts },
    }),
    ...trackingFields,
  },
});
