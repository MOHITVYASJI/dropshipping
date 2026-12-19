import { list } from "@keystone-6/core";
import { checkbox, integer, relationship, text } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";

const staff = permissions.canManageProducts;
const https = (value: string) => /^https:\/\/\S+$/i.test(value);
// A product link is a path on this store or a full https URL; "//host" and "javascript:" are neither.
const productLink = (value: string) => (value.startsWith("/") && !value.startsWith("//")) || https(value);

// The Play section: short videos from Instagram, YouTube, Facebook or a direct file, each pointing at a product.
// The platform like counts are typed in by the admin (those platforms offer no free read API).
export const Reel = list({
  access: {
    operation: { query: () => true, create: staff, update: staff, delete: staff },
    filter: { query: ({ session }) => (staff({ session }) ? true : { visible: { equals: true } }) },
  },
  ui: {
    label: "Play reels",
    labelField: "title",
    listView: {
      initialColumns: ["title", "visible", "sortOrder", "productUrl", "instagramLikes", "facebookLikes"],
      initialSort: { field: "sortOrder", direction: "ASC" },
    },
  },
  hooks: {
    validateInput: ({ resolvedData, addValidationError }) => {
      const { videoUrl, productUrl, thumbnail } = resolvedData as Record<string, string | undefined>;
      if (videoUrl != null && !https(videoUrl)) addValidationError("Video link must start with https://");
      if (productUrl && !productLink(productUrl)) addValidationError("Product link must be a path like /products/my-item or a full https:// link");
      if (thumbnail && !https(thumbnail) && !thumbnail.startsWith("/")) addValidationError("Cover image must be an https:// link or a path");
    },
  },
  fields: {
    title: text({ validation: { isRequired: true, length: { max: 120 } } }),
    videoUrl: text({
      validation: { isRequired: true },
      ui: { description: "Instagram reel, YouTube, YouTube Shorts or Facebook video link, or a direct .mp4 link" },
    }),
    thumbnail: text({ ui: { description: "Cover image link (optional)" } }),
    productUrl: text({ ui: { description: "Where Buy now goes, for example /products/black-tshirt" } }),
    caption: text({ validation: { length: { max: 500 } }, ui: { displayMode: "textarea" } }),
    instagramLikes: integer({ defaultValue: 0, validation: { min: 0 } }),
    facebookLikes: integer({ defaultValue: 0, validation: { min: 0 } }),
    youtubeLikes: integer({ defaultValue: 0, validation: { min: 0 } }),
    sortOrder: integer({ defaultValue: 0, ui: { description: "Smaller numbers show first" } }),
    visible: checkbox({ defaultValue: true }),
    likes: relationship({ ref: "ReelLike.reel", many: true }),
    comments: relationship({ ref: "ReelComment.reel", many: true }),
    ...trackingFields,
  },
});
