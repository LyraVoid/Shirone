import { expect, test } from "@playwright/test";

async function hitAtChipEdge(page, selector: string) {
	return page.evaluate((sel) => {
		const el = document.querySelector(sel);
		if (!el) return null;
		const rect = el.getBoundingClientRect();
		const hit = document.elementFromPoint(
			rect.left + rect.width / 2,
			rect.bottom + 5,
		);
		return hit?.closest(sel) === el;
	}, selector);
}

test.describe("coarse pointer hit targets", () => {
	test.use({
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true,
	});

	test("filter chips expose a 48px touch area", async ({ page }) => {
		await page.goto("/anime/", { waitUntil: "networkidle" });
		expect(
			await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
		).toBe(true);
		const chip = ".anime-section .collection-filters__chips .m3-chip";
		await expect(page.locator(chip).first()).toBeVisible();
		expect(await hitAtChipEdge(page, chip)).toBe(true);
	});

	test("search clear button is an icon button with a touch area", async ({
		page,
	}) => {
		await page.goto("/albums/", { waitUntil: "networkidle" });
		await page
			.locator(".album-section .collection-filters__search input")
			.fill("example");
		const clear = page.locator(".album-section .m3-icon-button");
		await expect(clear).toBeVisible();
		expect(
			await clear.evaluate((el) => {
				const rect = el.getBoundingClientRect();
				const hit = document.elementFromPoint(
					rect.left + rect.width / 2,
					rect.bottom + 5,
				);
				return hit?.closest(".m3-icon-button") === el;
			}),
		).toBe(true);
	});
});

test("fine pointer keeps visual bounds without expanded hit area", async ({
	page,
}) => {
	await page.goto("/anime/", { waitUntil: "networkidle" });
	expect(
		await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
	).toBe(false);
	expect(
		await hitAtChipEdge(
			page,
			".anime-section .collection-filters__chips .m3-chip",
		),
	).toBe(false);
});
