import { list } from "@keystone-6/core";
import { checkbox, relationship, text } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

const staff = permissions.canManageProducts;

// Written by addReelComment. Staff can hide a comment by unticking Visible.
export const ReelComment = list({
  access: {
    operation: { query: () => true, create: staff, update: staff, delete: staff },
    filter: { query: ({ session }) => (staff({ session }) ? true : { visible: { equals: true } }) },
  },
  ui: {
    labelField: "text",
    listView: { initialColumns: ["text", "authorName", "reel", "visible"], initialSort: { field: "createdAt", direction: "DESC" } },
  },
  fields: {
    text: text({ validation: { isRequired: true, length: { max: 500 } } }),
    authorName: text({ validation: { isRequired: true } }),
    visible: checkbox({ defaultValue: true }),
    reel: relationship({ ref: "Reel.comments" }),
    user: relationship({ ref: "User", access: { read: staff } }),
    ...trackingFields,
  },
});
