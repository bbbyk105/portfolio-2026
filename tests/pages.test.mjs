import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";

process.env.MICROCMS_SERVICE_DOMAIN_JA = "ja-blog";
process.env.MICROCMS_API_KEY_JA = "dummy";
process.env.MICROCMS_SERVICE_DOMAIN_EN = "en-blog";
process.env.MICROCMS_API_KEY_EN = "dummy";

test("ブログの一覧は URL の言語で出す", async () => {
  const hosts = [];
  mock.method(globalThis, "fetch", async (url) => {
    hosts.push(new URL(url).hostname.split(".")[0]);
    return Response.json({
      contents: [{ id: "p1", title: "T", publishedAt: "2026-01-02T00:00:00Z" }],
    });
  });
  const { default: Page } = await import("@/app/[lang]/news/page");
  for (const [lang, title] of [
    ["ja", "ブログ"],
    ["en", "Blog"],
  ]) {
    // Next 15 以降と同じく params は Promise で渡る
    const html = renderToStaticMarkup(
      await Page({ params: Promise.resolve({ lang }) }),
    );
    assert.match(html, new RegExp(`>${title}<`));
    assert.match(html, new RegExp(`href="/${lang}/news/p1"`));
  }
  assert.deepEqual(hosts, ["ja-blog", "en-blog"]);
});

test("構造化データに、存在しない検索ページを載せない", async () => {
  const { default: StructuredData } = await import("@/components/StructuredData");
  const html = renderToStaticMarkup(StructuredData());
  assert.match(html, /"@type":"WebSite"/);
  assert.doesNotMatch(html, /\/search|SearchAction/);
});
