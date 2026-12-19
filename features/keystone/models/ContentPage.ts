import { list } from "@keystone-6/core";
import { checkbox, text } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

// About, FAQ, Contact...: shown by the storefront theme at /pages/{handle}. Visitors only see visible pages.
export const ContentPage = list({
  access: {
    operation: {
      query: () => true,
      create: permissions.canManageSalesChannels,
      update: permissions.canManageSalesChannels,
      delete: permissions.canManageSalesChannels,
    },
    filter: {
      query: ({ session }) => (permissions.canManageSalesChannels({ session }) ? true : { visible: { equals: true } }),
    },
  },
  ui: { labelField: "title", listView: { initialColumns: ["title", "handle", "visible"] } },
  fields: {
    handle: text({ isIndexed: "unique", validation: { isRequired: true, match: { regex: /^[a-z0-9]+(-[a-z0-9]+)*$/, explanation: "Lowercase letters, numbers and dashes, e.g. about-us" } } }),
    title: text({ validation: { isRequired: true } }),
    body: text({ ui: { displayMode: "textarea", description: "HTML" }, db: { isNullable: false }, defaultValue: "" }),
    visible: checkbox({ defaultValue: true }),
    seoTitle: text(),
    seoDescription: text(),
    ...trackingFields,
  },
});
