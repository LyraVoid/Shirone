import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isSitemapPageAllowed } from "../src/config/sitemapFilter.ts";

describe("isSitemapPageAllowed", () => {
	it("排除首页分页与 rss/atom 引导页，保留首页与普通页面", () => {
		assert.equal(isSitemapPageAllowed("https://example.com/"), true);
		assert.equal(isSitemapPageAllowed("https://example.com/archive/"), true);
		assert.equal(isSitemapPageAllowed("https://example.com/2/"), false);
		assert.equal(isSitemapPageAllowed("https://example.com/12"), false);
		assert.equal(isSitemapPageAllowed("https://example.com/rss/"), false);
		assert.equal(isSitemapPageAllowed("https://example.com/atom/"), false);
		assert.equal(isSitemapPageAllowed("https://example.com/2/foo/"), true);
	});
});
