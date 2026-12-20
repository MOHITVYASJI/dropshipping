import { list } from "@keystone-6/core";
import { checkbox, integer, json, relationship, text, timestamp } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

const staff = permissions.canManageSalesChannels;
const staffOnly = { read: staff, create: staff, update: staff };

// A rule: when `trigger` happens and `conditions` hold, wait `delayMinutes`, then run `actions` (see features/automation).
// Edited in Dashboard → Automations; the raw list is hidden. The runner writes AutomationRun rows, one per event handled.
export const Automation = list({
  access: { operation: { query: staff, create: staff, update: staff, delete: staff } },
  ui: { isHidden: true, labelField: "name" },
  fields: {
    name: text({ validation: { isRequired: true, length: { max: 80 } }, access: staffOnly }),
    enabled: checkbox({ defaultValue: false, access: staffOnly }),
    trigger: text({ validation: { isRequired: true } , access: staffOnly }),
    triggerConfig: json({ access: staffOnly }),
    conditions: json({ access: staffOnly }),
    actions: json({ access: staffOnly }),
    delayMinutes: integer({ defaultValue: 0, validation: { min: 0, max: 60 * 24 * 60 }, access: staffOnly }),
    /** Events created before this are not picked up: a new or re-enabled rule never fires on history */
    cursor: timestamp({ access: staffOnly }),
    runCount: integer({ defaultValue: 0, access: staffOnly }),
    lastRunAt: timestamp({ access: staffOnly }),
    runs: relationship({ ref: "AutomationRun.automation", many: true, access: staffOnly }),
    ...trackingFields,
  },
});
