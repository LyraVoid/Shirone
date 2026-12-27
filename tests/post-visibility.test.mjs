import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildPostNavigation,
	emptyNavigation,
	isHiddenPost,
	isListedPost,
	navigationForPost,
	preferSeriesNavigation,
	selectListedPosts,
} from "../src/utils/post-visibility.ts";

/** 已按站内顺序（新 → 旧）排列的文章：a 最新，c 最旧 */
const posts = [
	{ id: "a", data: { title: "A" }, url: "/posts/a/" },
	{ id: "b", data: { title: "B", hidden: true }, url: "/posts/b/" },
	{ id: "c", data: { title: "C" }, url: "/posts/c/" },
];

describe("isHiddenPost / isListedPost", () => {
	it("只有 hidden === true 才算未列出", () => {
		assert.equal(isHiddenPost({ data: { hidden: true } }), true);
		assert.equal(isHiddenPost({ data: {} }), false);
		assert.equal(isHiddenPost({ data: { hidden: false } }), false);
		assert.equal(isListedPost({ data: {} }), true);
	});
});

describe("selectListedPosts", () => {
	it("保持传入顺序，只去掉未列出文章", () => {
		assert.deepEqual(
			selectListedPosts(posts).map((post) => post.id),
			["a", "c"],
		);
	});

	it("没有未列出文章时结果等价于原数组内容", () => {
		const listed = posts.filter((post) => post.id !== "b");
		assert.deepEqual(selectListedPosts(listed), [...listed]);
	});
});

describe("buildPostNavigation", () => {
	it("prev 指向更早的文章，next 指向更新的文章", () => {
		const navigation = buildPostNavigation(posts);
		assert.deepEqual(navigation.get("a"), {
			prev: { slug: "b", title: "B", url: "/posts/b/" },
			next: null,
		});
		assert.deepEqual(navigation.get("c"), {
			prev: null,
			next: { slug: "b", title: "B", url: "/posts/b/" },
		});
	});

	it("空列表没有条目", () => {
		assert.equal(buildPostNavigation([]).size, 0);
	});

	it("单篇文章两端都是 null", () => {
		assert.deepEqual(buildPostNavigation([posts[0]]).get("a"), emptyNavigation);
	});
});

describe("navigationForPost", () => {
	const navigation = {
		full: buildPostNavigation(posts),
		listed: buildPostNavigation(selectListedPosts(posts)),
	};

	it("公开文章用列出版链：直接跳过未列出的邻居", () => {
		assert.deepEqual(navigationForPost(posts[0], navigation), {
			prev: { slug: "c", title: "C", url: "/posts/c/" },
			next: null,
		});
	});

	it("未列出文章用全量链：保留完整相邻导航", () => {
		assert.deepEqual(navigationForPost(posts[1], navigation), {
			prev: { slug: "c", title: "C", url: "/posts/c/" },
			next: { slug: "a", title: "A", url: "/posts/a/" },
		});
	});

	it("链表里找不到该文章时退回空导航", () => {
		assert.deepEqual(
			navigationForPost({ id: "missing", data: {} }, navigation),
			emptyNavigation,
		);
	});
});

describe("preferSeriesNavigation", () => {
	const global = {
		prev: { slug: "older", title: "Older", url: "/posts/older/" },
		next: { slug: "newer", title: "Newer", url: "/posts/newer/" },
	};

	it("系列邻居优先，缺失的一侧回退到全站邻居", () => {
		assert.deepEqual(
			preferSeriesNavigation(global, {
				prev: null,
				next: {
					slug: "series-next",
					title: "Series next",
					url: "/series-next/",
				},
			}),
			{
				prev: global.prev,
				next: {
					slug: "series-next",
					title: "Series next",
					url: "/series-next/",
				},
			},
		);
		assert.deepEqual(preferSeriesNavigation(global, null), global);
	});
});
