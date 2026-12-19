import { list } from "@keystone-6/core";
import { checkbox, integer, text } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

const staff = permissions.canManageSalesChannels;

// One slice of the store's spin wheel. The code is the discount code a winner is given: create it under Discounts first.
// Visitors can read the labels (to draw the wheel) but never the codes; /api/theme/spin hands out one code per spin.
export const SpinOffer = list({
  access: {
    operation: { query: () => true, create: staff, update: staff, delete: staff },
    filter: { query: ({ session }) => (staff({ session }) ? true : { visible: { equals: true } }) },
  },
  ui: {
    label: "Spin offers",
    labelField: "label",
    listView: { initialColumns: ["label", "code", "weight", "visible"], initialSort: { field: "sortOrder", direction: "ASC" } },
  },
  fields: {
    label: text({ validation: { isRequired: true, length: { max: 24 } }, ui: { description: "Shown on the wheel, e.g. 10% OFF. Leave the code empty for a Better luck slice" } }),
    code: text({ access: { read: staff }, ui: { description: "Discount code to give the winner (must exist under Discounts)" } }),
    weight: integer({ defaultValue: 1, validation: { min: 0 }, ui: { description: "Chance relative to the other slices: 10 wins ten times as often as 1" } }),
    color: text({ defaultValue: "#2874f0", ui: { description: "Slice color, e.g. #2874f0" } }),
    sortOrder: integer({ defaultValue: 0 }),
    visible: checkbox({ defaultValue: true }),
    ...trackingFields,
  },
});
