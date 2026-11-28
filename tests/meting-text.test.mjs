import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
	collectMetingSongText,
	metingTextSource,
} from "../src/integration/meting-text.ts";

const songs = [
	{ name: "夜曲", artist: "周杰伦" },
	{ title: "Hello", author: "Adele" },
	{ name: "", artist: "" },
];

function recorder() {
	const messages = { info: [], warn: [] };
	return {
		messages,
		logger: {
			info: (message) => messages.info.push(message),
			warn: (message) => messages.warn.push(message),
		},
	};
}

const respond =
	(body, status = 200) =>
	async () =>
		new Response(JSON.stringify(body), { status });
const fail = async () => {
	throw new Error("network down");
};

describe("collectMetingSongText", () => {
	let directory;
	let cachePath;

	beforeEach(() => {
		directory = mkdtempSync(join(tmpdir(), "meting-text-"));
		// A nested path: the cache directory may not exist yet.
		cachePath = join(directory, "fonts", "meting-text.cache");
	});
	afterEach(() => rmSync(directory, { recursive: true, force: true }));

	const collect = (fetch, logger, source = "playlist-a") =>
		collectMetingSongText({
			url: "https://meting.invalid/?r=1",
			source,
			cachePath,
			logger,
			fetch,
		});

	it("returns the distinct characters and stores them", async () => {
		const { logger, messages } = recorder();
		const text = await collect(respond(songs), logger);

		assert.equal(
			text,
			Array.from(new Set("夜曲 周杰伦Hello Adele")).sort().join(""),
		);
		assert.deepEqual(JSON.parse(readFileSync(cachePath, "utf8")), {
			source: "playlist-a",
			text,
		});
		assert.deepEqual(messages.warn, []);
		assert.match(messages.info[0], /2 Meting remote songs/);
	});

	it("falls back to the last successful answer when the request fails", async () => {
		const first = await collect(respond(songs), recorder().logger);

		for (const broken of [fail, respond({ error: "x" }), respond([], 503)]) {
			const { logger, messages } = recorder();
			assert.equal(await collect(broken, logger), first);
			assert.equal(messages.warn.length, 1);
			assert.match(messages.warn[0], /last successful request/);
		}
	});

	it("does not reuse the answer of a different playlist", async () => {
		await collect(respond(songs), recorder().logger);

		const { logger, messages } = recorder();
		assert.equal(await collect(fail, logger, "playlist-b"), "");
		assert.match(messages.warn[0], /network down.*local charset/);
	});

	it("returns nothing, without throwing, when there is no stored answer", async () => {
		const { logger, messages } = recorder();
		assert.equal(await collect(respond([], 500), logger), "");
		assert.match(messages.warn[0], /HTTP 500.*local charset/);
	});

	it("keeps the stored answer when the API returns an empty list", async () => {
		const first = await collect(respond(songs), recorder().logger);
		const stored = readFileSync(cachePath, "utf8");

		// HTTP 200 both times: an empty list, and songs without a name.
		for (const empty of [respond([]), respond([{ name: "", artist: " " }])]) {
			const { logger, messages } = recorder();
			assert.equal(await collect(empty, logger), first);
			assert.match(messages.warn[0], /empty song list.*last successful/);
			assert.deepEqual(messages.info, []);
			assert.equal(readFileSync(cachePath, "utf8"), stored);
		}
	});

	it("stores nothing for an empty list when there is no stored answer", async () => {
		const { logger, messages } = recorder();
		assert.equal(await collect(respond([]), logger), "");
		assert.match(messages.warn[0], /empty song list.*local charset/);
		assert.equal(existsSync(cachePath), false);
	});

	it("replaces the stored answer on every successful request", async () => {
		await collect(respond(songs), recorder().logger);
		const next = await collect(
			respond([{ name: "abc", artist: "" }]),
			recorder().logger,
		);

		assert.equal(next, " abc");
		assert.equal(await collect(fail, recorder().logger), " abc");
	});
});

describe("metingTextSource", () => {
	const playlist = {
		server: "netease",
		type: "playlist",
		id: "12345",
		api: "https://meting.invalid/?server=:server&type=:type&id=:id&r=:r",
	};

	it("ignores settings that do not change the song list", () => {
		assert.equal(
			metingTextSource({ ...playlist, preload: "metadata" }),
			metingTextSource({ ...playlist, preload: "none" }),
		);
		assert.equal(
			metingTextSource({ ...playlist, preload: "metadata" }),
			metingTextSource(playlist),
		);
		assert.equal(
			metingTextSource({ ...playlist, id: " 12345 " }),
			metingTextSource(playlist),
		);
	});

	it("changes with each setting that selects the songs", () => {
		const base = metingTextSource(playlist);
		for (const [key, value] of [
			["server", "tencent"],
			["type", "album"],
			["id", "67890"],
			["api", "https://other.invalid/?id=:id"],
		]) {
			assert.notEqual(
				metingTextSource({ ...playlist, [key]: value }),
				base,
				key,
			);
		}
	});
});
