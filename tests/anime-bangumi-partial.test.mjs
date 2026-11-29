import assert from "node:assert/strict";
import test from "node:test";
import { fetchBangumiData } from "../scripts/anime/providers/bangumi.mjs";

function jsonResponse(body, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

test("a failed Bangumi collection request rejects instead of returning partial data", async (t) => {
	const originalFetch = globalThis.fetch;
	t.after(() => {
		globalThis.fetch = originalFetch;
	});
	let calls = 0;
	globalThis.fetch = async () => {
		calls++;
		return calls === 1
			? // The first (watching) category page returns data; the next
				// collection-type request fails with a server error.
				jsonResponse({ data: [{ subject_id: 1, rate: 8 }], total: 1 })
			: jsonResponse({ error: { message: "boom" } }, 500);
	};

	await assert.rejects(
		() => fetchBangumiData({ userId: "test-user" }),
		/HTTP 500/,
	);
	assert.ok(calls >= 2, "the failure happens after a first successful page");
});

test("a 404 collection type still counts as an empty category", async (t) => {
	const originalFetch = globalThis.fetch;
	t.after(() => {
		globalThis.fetch = originalFetch;
	});
	globalThis.fetch = async () => jsonResponse({}, 404);

	const result = await fetchBangumiData({ userId: "test-user" });
	assert.deepEqual(result.rawItems, []);
});

test("a 404 after the first collection page rejects instead of discarding it", async (t) => {
	const originalFetch = globalThis.fetch;
	t.after(() => {
		globalThis.fetch = originalFetch;
	});
	globalThis.fetch = async (url) =>
		new URL(url).searchParams.get("offset") === "0"
			? jsonResponse({
					data: Array.from({ length: 10 }, (_, subject_id) => ({ subject_id })),
					total: 11,
				})
			: jsonResponse({}, 404);
	await assert.rejects(
		() =>
			fetchBangumiData({
				userId: "test-user",
				request: { pageSize: 10, minDelayMs: 1 },
			}),
		/HTTP 404/,
	);
});
