import assert from "node:assert/strict";
import test from "node:test";
import { resolveMomentsMemosOptions } from "../src/config/momentsConfig.ts";
import {
	fetchMemosMoments,
	memosContentToHtml,
	mergeMoments,
	sanitizeUrlForLog,
	transformMemo,
} from "../src/utils/memos-utils.ts";

test("resolveMomentsMemosOptions short-circuits when disabled or local", () => {
	assert.equal(resolveMomentsMemosOptions({ enable: false }), null);
	assert.equal(
		resolveMomentsMemosOptions({
			enable: false,
			provider: "memos",
			memos: { apiUrl: "https://memo.example.com/api/v1/memos" },
		}),
		null,
	);
	assert.equal(
		resolveMomentsMemosOptions({
			enable: true,
			provider: "local",
			memos: { apiUrl: "https://memo.example.com/api/v1/memos" },
		}),
		null,
	);
	assert.equal(
		resolveMomentsMemosOptions({
			enable: true,
			provider: "memos",
			memos: { apiUrl: "" },
		}),
		null,
	);
	assert.equal(
		resolveMomentsMemosOptions({
			enable: true,
			provider: "memos",
			memos: { apiUrl: "javascript:alert(1)" },
		}),
		null,
	);
});

test("resolveMomentsMemosOptions normalizes memos and mixed options", () => {
	const memos = resolveMomentsMemosOptions({
		enable: true,
		provider: "memos",
		memos: {
			apiUrl: "https://memo.example.com/sub/api/v1/memos/",
			pageSize: 999,
			filter: ' tag in ["life"] ',
			fallbackToLocal: false,
		},
	});
	assert.deepEqual(memos, {
		mode: "replace",
		apiUrl: "https://memo.example.com/sub/api/v1/memos/",
		assetBaseUrl: "https://memo.example.com/sub",
		pageSize: 200,
		filter: 'tag in ["life"]',
		fallbackToLocal: false,
	});

	const mixed = resolveMomentsMemosOptions({
		enable: true,
		provider: "mixed",
		memos: {
			apiUrl: "https://memo.example.com/api/v1/memos",
			assetBaseUrl: "https://cdn.example.com/assets/",
			pageSize: 0,
			fallbackToLocal: false,
		},
	});
	assert.deepEqual(mixed, {
		mode: "mixed",
		apiUrl: "https://memo.example.com/api/v1/memos",
		assetBaseUrl: "https://cdn.example.com/assets",
		pageSize: 1,
		filter: "",
		fallbackToLocal: true,
	});

	const badAssetBase = resolveMomentsMemosOptions({
		enable: true,
		provider: "memos",
		memos: {
			apiUrl: "https://memo.example.com/api/v1/memos",
			assetBaseUrl: "javascript:alert(1)",
		},
	});
	assert.equal(badAssetBase?.assetBaseUrl, "");
});

test("memosContentToHtml escapes HTML and safely linkifies http(s) URLs", () => {
	const html = memosContentToHtml(
		'<script>alert(1)</script>\nSee [Docs](https://example.com/a) and [Bad](javascript:alert(1)) or https://example.com/b',
	);
	assert.doesNotMatch(html, /<script>/);
	assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;<br \/>/);
	assert.match(
		html,
		/<a href="https:\/\/example\.com\/a" target="_blank" rel="noopener noreferrer">Docs<\/a>/,
	);
	assert.doesNotMatch(html, /href="javascript:/);
	assert.match(
		html,
		/<a href="https:\/\/example\.com\/b" target="_blank" rel="noopener noreferrer">https:\/\/example\.com\/b<\/a>/,
	);
});

test("sanitizeUrlForLog redacts sensitive query parameters", () => {
	const safe = sanitizeUrlForLog(
		"https://memo.example.com/api/v1/memos?pageSize=20&token=abc&access_token=xyz&filter=public",
	);
	assert.match(safe, /pageSize=20/);
	assert.match(safe, /filter=public/);
	assert.doesNotMatch(safe, /abc|xyz/);
	assert.match(safe, /token=%5Bredacted%5D/);
	assert.match(safe, /access_token=%5Bredacted%5D/);
});

test("transformMemo filters visibility/state and normalizes public moments", () => {
	assert.equal(
		transformMemo(
			{
				name: "memos/private",
				state: "NORMAL",
				visibility: "PRIVATE",
				createTime: "2026-10-02T03:35:17Z",
				content: "hidden",
			},
			"https://memo.example.com",
		),
		null,
	);
	assert.equal(
		transformMemo(
			{
				name: "memos/archived",
				state: "ARCHIVED",
				visibility: "PUBLIC",
				createTime: "2026-10-02T03:35:17Z",
				content: "old",
			},
			"https://memo.example.com",
		),
		null,
	);

	const item = transformMemo(
		{
			name: "memos/abc123",
			state: "NORMAL",
			visibility: "PUBLIC",
			createTime: "2026-10-02T03:35:17Z",
			content: "Hello\nworld",
			pinned: true,
			tags: ["life", "life", " dev "],
			location: { placeholder: "Tokyo" },
			attachments: [
				{
					name: "attachments/att1",
					filename: "photo 1.jpg",
					type: "image/jpeg",
				},
				{
					name: "attachments/att2",
					filename: "doc.pdf",
					type: "application/pdf",
				},
				{
					name: "attachments/att3",
					filename: "ext.webp",
					mimeType: "image/webp",
					externalLink: "https://cdn.example.com/ext.webp",
				},
			],
		},
		"https://memo.example.com",
	);

	assert.deepEqual(item, {
		id: "memos-abc123",
		published: "2026-10-02T03:35:17Z",
		html: "Hello<br />world",
		pinned: true,
		location: "Tokyo",
		mood: "",
		filterTags: ["life", "dev"],
		tags: ["life", "dev"],
		images: [
			{
				src: "https://memo.example.com/o/r/att1/photo%201.jpg",
				alt: "photo 1.jpg",
			},
			{
				src: "https://cdn.example.com/ext.webp",
				alt: "ext.webp",
			},
		],
		encrypted: false,
		passwordHint: "",
		payload: null,
	});
});

test("mergeMoments deduplicates and orders pinned then newest first", () => {
	const mk = (id, published, pinned = false) => ({
		id,
		published,
		html: id,
		pinned,
		location: "",
		mood: "",
		filterTags: [],
		tags: [],
		images: [],
		encrypted: false,
		passwordHint: "",
		payload: null,
	});

	const merged = mergeMoments(
		[mk("local-old", "2026-08-01T00:00:00Z"), mk("dup", "2026-09-01T00:00:00Z")],
		[
			mk("dup", "2026-09-01T00:00:00Z"),
			mk("memos-new", "2026-10-01T00:00:00Z"),
			mk("memos-pin", "2026-07-01T00:00:00Z", true),
		],
	);
	assert.deepEqual(
		merged.map((m) => m.id),
		["memos-pin", "memos-new", "dup", "local-old"],
	);
});

test("fetchMemosMoments deduplicates concurrent requests and handles partial abort", async () => {
	const originalFetch = globalThis.fetch;
	let calls = 0;
	let capturedSignal;
	globalThis.fetch = async (_url, init) => {
		calls += 1;
		capturedSignal = init?.signal;
		await new Promise((resolve) => setTimeout(resolve, 25));
		return new Response(
			JSON.stringify({
				memos: [
					{
						name: "memos/1",
						state: "NORMAL",
						visibility: "PUBLIC",
						createTime: "2026-10-02T03:35:17Z",
						content: "shared",
					},
				],
			}),
			{ status: 200, headers: { "content-type": "application/json" } },
		);
	};

	try {
		const options = resolveMomentsMemosOptions({
			enable: true,
			provider: "memos",
			memos: { apiUrl: "https://memo.example.com/api/v1/memos" },
		});
		assert.ok(options);

		const c1 = new AbortController();
		const c2 = new AbortController();
		const p1 = fetchMemosMoments(options, c1.signal);
		const p2 = fetchMemosMoments(options, c2.signal);
		c1.abort();

		await assert.rejects(p1, { name: "AbortError" });
		const items = await p2;
		assert.equal(calls, 1);
		assert.equal(capturedSignal?.aborted, false);
		assert.equal(items.length, 1);
		assert.equal(items[0]?.id, "memos-1");
	} finally {
		globalThis.fetch = originalFetch;
	}
});

test("fetchMemosMoments retries once on 5xx, skips retry on 4xx, and enforces size budget", async () => {
	const originalFetch = globalThis.fetch;
	try {
		const options = resolveMomentsMemosOptions({
			enable: true,
			provider: "memos",
			memos: { apiUrl: "https://memo.example.com/api/v1/memos" },
		});
		assert.ok(options);

		let attempts5xx = 0;
		globalThis.fetch = async () => {
			attempts5xx += 1;
			if (attempts5xx === 1) {
				return new Response("upstream error", { status: 502 });
			}
			return new Response(JSON.stringify({ memos: [] }), {
				status: 200,
				headers: { "content-type": "application/json" },
			});
		};
		const recovered = await fetchMemosMoments(options);
		assert.equal(attempts5xx, 2);
		assert.deepEqual(recovered, []);

		let attempts4xx = 0;
		globalThis.fetch = async () => {
			attempts4xx += 1;
			return new Response("not found", { status: 404 });
		};
		await assert.rejects(() => fetchMemosMoments(options), /404/);
		assert.equal(attempts4xx, 1);

		globalThis.fetch = async () =>
			new Response("x".repeat(513 * 1024), {
				status: 200,
				headers: { "content-type": "application/json" },
			});
		await assert.rejects(() => fetchMemosMoments(options), /512 KB/);
	} finally {
		globalThis.fetch = originalFetch;
	}
});
