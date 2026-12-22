import { expect, test } from "@playwright/test";

/**
 * Markdown lists keep their markers inside every container.
 *
 * Containers are `not-prose`: Typography does not style the lists in them and
 * the preflight reset removes the markers, so each container stylesheet has to
 * declare them. Lists built by a component (file tree, steps) carry a class
 * and must not gain markers.
 */
const containers = [
	["/posts/admonitions/", ".m3-admonition__body"],
	["/posts/collapse-panels/", ".m3-collapse__content"],
	["/posts/option-groups/", ".m3-option-group__panel-content"],
	["/posts/steps/", ".m3-steps__content"],
	["/posts/markdown-fields/", ".m3-field__description"],
	["/posts/content-annotations/", ".m3-content-note__popover"],
] as const;

for (const [path, selector] of containers) {
	test(`keeps Markdown list markers in ${selector}`, async ({ page }) => {
		await page.goto(path, { waitUntil: "load" });

		const lists = await page
			.locator(selector)
			.first()
			.evaluate((container) => {
				container.insertAdjacentHTML(
					"beforeend",
					`<ul><li>bullet</li></ul>
					<ol><li>number</li></ol>
					<ul class="component-list"><li>component</li></ul>`,
				);
				return Array.from(container.children)
					.slice(-3)
					.map((list) => {
						const style = getComputedStyle(list);
						return {
							marker: style.listStyleType,
							indent: Number.parseFloat(style.paddingInlineStart),
						};
					});
			});

		expect(lists.map((list) => list.marker)).toEqual([
			"disc",
			"decimal",
			"none",
		]);
		expect(lists[0].indent).toBeGreaterThan(0);
		expect(lists[1].indent).toBeGreaterThan(0);
	});
}
