import { list } from "@keystone-6/core";
import { relationship } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

// Written by toggleReelLike. Readable by everyone so the like count works; who liked stays staff-only.
export const ReelLike = list({
  access: {
    operation: {
      query: () => true,
      create: permissions.canManageProducts,
      update: permissions.canManageProducts,
      delete: permissions.canManageProducts,
    },
  },
  ui: { isHidden: true },
  fields: {
    reel: relationship({ ref: "Reel.likes" }),
    user: relationship({ ref: "User", access: { read: permissions.canManageProducts } }),
    ...trackingFields,
  },
});
