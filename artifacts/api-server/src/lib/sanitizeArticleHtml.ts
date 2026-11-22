import sanitizeHtml from "sanitize-html";

const ARTICLE_ALLOWED_TAGS = [
  "a",
  "b",
  "blockquote",
  "br",
  "code",
  "em",
  "h2",
  "h3",
  "h4",
  "hr",
  "i",
  "li",
  "ol",
  "p",
  "pre",
  "strong",
  "u",
  "ul",
];

export function sanitizeArticleHtml(value: string | null | undefined): string | null {
  if (value == null) return null;

  return sanitizeHtml(value, {
    allowedTags: ARTICLE_ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "rel"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
  });
}
