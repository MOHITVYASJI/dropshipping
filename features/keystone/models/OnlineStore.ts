import { list } from "@keystone-6/core";
import { checkbox, integer, json, text } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

const staff = permissions.canManageSalesChannels;
const staffOnly = { read: staff, create: staff, update: staff };

// One row: the storefront theme in use and what the merchant changed. `document` and `files` are what visitors see;
// the draft copies are for the editor's preview and stay hidden from visitors until published.
export const OnlineStore = list({
  access: {
    operation: { query: () => true, create: staff, update: staff, delete: staff },
  },
  ui: { isHidden: true },
  fields: {
    themeId: text({ defaultValue: "" }),
    enabled: checkbox({ defaultValue: false }),
    document: json(),
    draftDocument: json({ access: staffOnly }),
    files: json(),
    draftFiles: json({ access: staffOnly }),
    filesVersion: integer({ defaultValue: 0 }),
    menus: json(),
    ...trackingFields,
  },
});
