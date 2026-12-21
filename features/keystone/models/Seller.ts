import { list } from "@keystone-6/core";
import { integer, relationship, select, text } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

const staff = permissions.canManageProducts;

// A student or small creator who sells through the store (drawings, art, writing, handmade things). They apply and
// work from the storefront (/sell, /api/seller); staff approve them here. Everything on this list is staff-only.
export const Seller = list({
  access: { operation: { query: staff, create: staff, update: staff, delete: staff } },
  ui: { label: "Sellers", labelField: "displayName", listView: { initialColumns: ["displayName", "status", "commissionPercent", "phone", "upiId"] } },
  fields: {
    displayName: text({ validation: { isRequired: true, length: { max: 60 } } }),
    user: relationship({ ref: "User", ui: { description: "The customer account this seller signs in with" } }),
    status: select({
      type: "enum",
      options: [
        { label: "Waiting for approval", value: "pending" },
        { label: "Approved", value: "approved" },
        { label: "Suspended", value: "suspended" },
      ],
      defaultValue: "pending",
      validation: { isRequired: true },
      ui: { displayMode: "segmented-control" },
    }),
    commissionPercent: integer({ defaultValue: 10, validation: { isRequired: true, min: 0, max: 90 }, ui: { description: "The store keeps this share of each sale; the seller gets the rest" } }),
    bio: text({ validation: { length: { max: 500 } }, ui: { displayMode: "textarea" } }),
    phone: text({ ui: { description: "For order and payout questions" } }),
    upiId: text({ ui: { description: "Where payouts are sent, e.g. name@upi" } }),
    products: relationship({ ref: "Product.seller", many: true }),
    payouts: relationship({ ref: "SellerPayout.seller", many: true }),
    shipments: relationship({ ref: "SellerShipment.seller", many: true }),
    ...trackingFields,
  },
});

// Money sent to a seller. A seller's balance is what they earned minus the payouts listed here.
export const SellerPayout = list({
  access: { operation: { query: staff, create: permissions.canManagePayments, update: permissions.canManagePayments, delete: permissions.canManagePayments } },
  ui: { label: "Seller payouts", labelField: "note", listView: { initialColumns: ["seller", "amountRupees", "note", "createdAt"], initialSort: { field: "createdAt", direction: "DESC" } } },
  fields: {
    seller: relationship({ ref: "Seller.payouts", ui: { displayMode: "select" } }),
    amountRupees: integer({ validation: { isRequired: true, min: 1 }, ui: { description: "Rupees sent, e.g. 450" } }),
    note: text({ ui: { description: "Payment reference, e.g. UPI transaction id" } }),
    ...trackingFields,
  },
});

// "I shipped this": one row per order line a seller has sent.
export const SellerShipment = list({
  access: { operation: { query: staff, create: staff, update: staff, delete: staff } },
  ui: { label: "Seller shipments", labelField: "trackingNumber", isHidden: true },
  fields: {
    seller: relationship({ ref: "Seller.shipments" }),
    lineItemId: text({ isIndexed: "unique", validation: { isRequired: true } }),
    carrier: text(),
    trackingNumber: text(),
    ...trackingFields,
  },
});
