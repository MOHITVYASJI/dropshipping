import { list } from "@keystone-6/core";
import { relationship, text, timestamp } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

const staff = permissions.canManageSalesChannels;
const staffOnly = { read: staff, create: staff, update: staff };

// One event an automation has to handle (and the log of what happened). `dedupe` (automation id + event key) is unique,
// so the runner can look for events as often as it likes without handling one twice.
export const AutomationRun = list({
  access: { operation: { query: staff, create: staff, update: staff, delete: staff } },
  ui: { isHidden: true },
  fields: {
    automation: relationship({ ref: "Automation.runs", access: staffOnly }),
    dedupe: text({ isIndexed: "unique", access: staffOnly }),
    entityId: text({ access: staffOnly }),
    runAt: timestamp({ access: staffOnly, db: { isNullable: false }, defaultValue: { kind: "now" } }),
    /** pending → running → done | skipped (conditions not met) | failed */
    status: text({ defaultValue: "pending", isIndexed: true, access: staffOnly }),
    detail: text({ defaultValue: "", ui: { displayMode: "textarea" }, access: staffOnly }),
    ...trackingFields,
  },
});
