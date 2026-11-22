import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeArticleHtml } from "./sanitizeArticleHtml";

test("article HTML preserves basic formatting while stripping script and event handlers", () => {
  const clean = sanitizeArticleHtml(
    '<p onclick="alert(1)">Texte <strong>important</strong><script>alert("x")</script></p>',
  );

  assert.equal(clean, "<p>Texte <strong>important</strong></p>");
});

test("article HTML removes executable links and unsupported embedded content", () => {
  const clean = sanitizeArticleHtml(
    '<a href="javascript:alert(1)" target="_blank">lien</a><iframe src="https://evil.example"></iframe>',
  );

  assert.equal(clean, "<a>lien</a>");
});

test("empty and missing article bodies remain nullable", () => {
  assert.equal(sanitizeArticleHtml(null), null);
  assert.equal(sanitizeArticleHtml(undefined), null);
  assert.equal(sanitizeArticleHtml(""), "");
});
