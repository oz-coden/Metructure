import { test, expect } from "@playwright/test";
import { evaluate } from "../src/game/score.ts";
import { createCity, place } from "../src/game/board.ts";
const format = (n) => n.toLocaleString("ja-JP");
const signed = (n) => (n < 0n ? "" : "+") + format(n) + " pt";

const first = place(createCity(4817), 4, "home");
const single = evaluate(first.cells).total;
const garden = evaluate(place(first, 5, "park").cells).total;
const works = evaluate(place(first, 5, "factory").cells).total;

async function open(page) {
  await page.goto("./");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false", { timeout: 15000 });
  await expect(page.locator("#world canvas")).toBeVisible();
  await page.locator("#reset").click();
  await page.locator("#map-id").fill("4817");
  await page.getByRole("button", { name: "この番号で最初から" }).click();
  await expect(page.locator("#number")).toHaveText("#4817");
}

async function cell(page, x, y) {
  const box = await page.locator("#world canvas").boundingBox();
  return [box.x + ((x + 0.5) * box.width) / 10, box.y + ((y + 0.5) * box.height) / 10];
}

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});
test.afterEach(async ({ page }) => {
  await expect(page.locator(".s-error:visible")).toHaveCount(0);
});

test("pointer preview, terrain, replacement, undo, redo, bridge and removal", async ({ page }) => {
  await open(page);
  const score = page.locator("#score");
  const left = page.locator("#left");
  const click = async (x, y = 0) => page.mouse.click(...(await cell(page, x, y)));
  await page.mouse.move(...(await cell(page, 4, 0)));
  await expect(page.locator("#change")).toHaveText(signed(single));
  await expect(left).toHaveText("80");
  await click(4);
  await expect(score).toHaveText(format(single));
  await click(1);
  await expect(page.locator("#hint")).toContainText("山");
  await click(6);
  await expect(page.locator("#hint")).toContainText("川");
  await expect(left).toHaveText("79");
  await page.locator('[data-tool="park"]').click();
  await page.mouse.move(...(await cell(page, 5, 0)));
  await expect(page.locator("#change")).toHaveText(signed(garden - single));
  await click(5);
  await expect(score).toHaveText(format(garden));
  await page.keyboard.press("3");
  await click(5);
  await expect(score).toHaveText(format(works));
  await expect(left).toHaveText("78");
  await page.keyboard.press("Control+z");
  await expect(score).toHaveText(format(garden));
  await page.locator("#redo").click();
  await expect(score).toHaveText(format(works));
  await page.keyboard.press("6");
  await click(6);
  await expect(left).toHaveText("77");
  await page.keyboard.press("0");
  await click(6);
  await expect(left).toHaveText("78");
  await expect(score).toHaveText(format(works));
  await page.reload();
  await expect(score).toHaveText(format(works), { timeout: 15000 });
  await expect(left).toHaveText("78");
});

test("history buttons repaint a compact board without further map input", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await open(page);
  const canvas = page.locator("#world canvas");
  const bounds = await page.locator("#world").boundingBox();
  const board = await canvas.boundingBox();
  expect(board.width).toBeLessThan(320);
  expect(board.width).toBeCloseTo(bounds.width, 0);
  expect(board.height).toBeCloseTo(bounds.height, 0);

  const empty = await canvas.screenshot();
  await page.mouse.click(...(await cell(page, 4, 0)));
  await page.mouse.move(0, 0);
  await page.locator("#undo").focus();
  const built = await canvas.screenshot();
  expect(built.equals(empty)).toBe(false);

  // Keep the pointer outside the map so no hover event can mask a missed redraw.
  await page.locator("#undo").press("Enter");
  await expect(page.locator("#left")).toHaveText("80");
  await expect.poll(async () => (await canvas.screenshot()).equals(empty)).toBe(true);
  await page.locator("#redo").press("Enter");
  await expect(page.locator("#left")).toHaveText("79");
  await expect.poll(async () => (await canvas.screenshot()).equals(built)).toBe(true);
});

test("keyboard and dialogs preserve the draft, seed and album independently", async ({ page }) => {
  await open(page);
  await page.locator(".simpludify").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(page.locator("#left")).toHaveText("79");
  await page.locator("#finish").click();
  const title = "R 2000 <街>";
  await page.locator("#city-name").pressSequentially(title);
  await page.getByRole("button", { name: "アルバムに記録" }).click();
  await page.keyboard.press("r");
  await page.locator("#different").click();
  await expect(page.locator("#left")).toHaveText("80");
  await page.locator("#undo").click();
  await expect(page.locator("#number")).toHaveText("#4817");
  await page.locator("#redo").click();
  await page.reload();
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false", { timeout: 15000 });
  await page.locator("#album").click();
  await expect(page.locator(".entry strong")).toHaveText(title);
  await page.locator(".entry").click();
  await expect(page.locator("#score")).toHaveText(format(single));
  await expect(page.locator("#number")).toHaveText("#4817");
  await page.locator("#undo").click();
  await expect(page.locator("#left")).toHaveText("80");
});

test("resizing preserves corner picking and dragging across cells does not place a tile", async ({
  page,
}) => {
  await open(page);
  await page.setViewportSize({ width: 900, height: 720 });
  await page.locator("#world canvas").scrollIntoViewIfNeeded();
  for (const [x, y, position] of [
    [9, 0, /^J1\s/],
    [0, 9, /^A10\s/],
    [0, 0, /^A1\s/],
  ]) {
    await page.mouse.move(...(await cell(page, x, y)));
    await expect(page.locator("#subject")).toHaveText(position);
  }
  await page.mouse.down();
  await page.mouse.move(...(await cell(page, 9, 9)));
  await page.mouse.up();
  await expect(page.locator("#left")).toHaveText("80");
  await page.mouse.click(...(await cell(page, 9, 9)));
  await expect(page.locator("#subject")).toHaveText(/^J10\s/);
  await expect(page.locator("#left")).toHaveText("79");
  await expect(page.locator("#score")).toHaveText(format(single));
});

test.describe("touch", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  test("first tap previews and a second tap on the same cell commits once", async ({ page }) => {
    await open(page);
    await expect(page.locator("#award-count")).toBeHidden();
    await page.getByRole("button", { name: "実績 0 / 19 獲得" }).tap();
    await expect(page.locator("#award-list li")).toHaveCount(19);
    await page.locator("#close").tap();
    const tap = async (x) => page.touchscreen.tap(...(await cell(page, x, 0)));
    await tap(4);
    await expect(page.locator("#float")).toContainText("タップ");
    await tap(5);
    await expect(page.locator("#left")).toHaveText("80");
    await tap(5);
    await expect(page.locator("#left")).toHaveText("79");
    await expect(page.locator("#score")).toHaveText(format(single));
    await page.locator('[data-tool="park"]').tap();
    await tap(4);
    await tap(4);
    await expect(page.locator("#score")).toHaveText(format(garden));
    await expect(page.locator("#float")).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});

test("awards ignore previews, survive undo and reload, and recognize an existing album", async ({
  page,
}) => {
  await open(page);
  const count = page.locator("#award-count");
  await expect(page.locator(".prefs > #awards + #fullscreen + #settings")).toBeVisible();
  await expect(count).toBeVisible();
  await page.mouse.move(...(await cell(page, 4, 0)));
  await expect(count).toHaveText("0 / 19");
  await page.mouse.click(...(await cell(page, 4, 0)));
  await expect(count).toHaveText("1 / 19");
  await expect(page.locator("#notice")).toContainText("街のはじまり");
  await page.locator("#undo").click();
  await expect(page.locator("#score")).toHaveText("0");
  await page.reload();
  await expect(count).toHaveText("1 / 19");
  await page.locator("#awards").click();
  await expect(page.locator("#award-list li")).toHaveCount(19);
  await expect(page.locator("#award-list li.unlocked")).toHaveCount(1);
  await expect(page.locator("#award-list li").filter({ hasText: "？？？" })).toHaveCount(3);
  await page.keyboard.press("Escape");
  // A previously unlocked billion-point city keeps its award under the new name.
  await page.evaluate(() => localStorage.setItem("metructure.v1.award.billion", "1"));
  const saved = place(first, 5, "park");
  await page.evaluate(
    (entry) => localStorage.setItem("metructure.v1.album", JSON.stringify([entry])),
    {
      seed: saved.seed,
      cells: saved.cells,
      name: "公園",
      time: 12345678,
      points: "10000000000000",
    },
  );
  await page.reload();
  await expect(count).toHaveText("4 / 19");
  await page.locator("#awards").click();
  await expect(page.locator("#award-list .unlocked")).toHaveText([
    /街のはじまり/,
    /窓から公園/,
    /街の絵はがき/,
    /ビリオンシティ/,
  ]);
  await expect(page.locator("#award-list li:not(.unlocked)")).toContainText([/トリリオンシティ/]);
});

test("theme follows the device, manual settings persist, and a backup restores after confirmation", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  await page.mouse.click(...(await cell(page, 4, 0)));
  await page.mouse.move(1, 1);
  const board = page.locator("#world canvas");
  const before = await board.screenshot();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect
    .poll(async () => (await board.screenshot()).equals(before), { timeout: 20000 })
    .toBe(false);
  await page.locator("#settings").click();
  await page.locator("#theme").selectOption("light");
  await page.locator("#alerts").uncheck();
  await page.keyboard.press("r");
  await expect(page.locator("#modal")).toBeHidden();
  await page.locator("#dataPrefsTab").click();
  const download = page.waitForEvent("download");
  await page.locator("#backupOut").click();
  const path = await (await download).path();
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator("#reset").click();
  await page.locator("#map-id").fill("42");
  await page.locator("#modal [type=submit]").click();
  await page.locator("#settings").click();
  await expect(page.locator("#alerts")).not.toBeChecked();
  await page.locator("#theme").selectOption("dark");
  await page.locator("#dataPrefsTab").click();
  const file = page.locator("#backupFile");
  await file.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.locator("#backupStatus")).toContainText("読み込めません");
  await expect(page.locator("#restore")).toBeHidden();
  await file.setInputFiles(path);
  await expect(page.locator("#restore")).toBeVisible();
  await expect(page.locator("#number")).toHaveText("#42");
  await page.locator("#restore").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator("#close-settings").click();
  await expect(page.locator("#score")).toHaveText(format(single));
  await expect(page.locator("#number")).toHaveText("#4817");
  await page.locator("#undo").click();
  await expect(page.locator("#number")).toHaveText("#42");
});

test("fullscreen fallback respects dialogs, keyboard dismissal and landscape layout", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.reject(new TypeError("Unavailable"));
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await open(page);
  const button = page.locator("#fullscreen");
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveClass(/wide/);
  await page.locator("#settings").click();
  await page.keyboard.press("Escape");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#finish")).toBeInViewport({ ratio: 0.95 });
  await expect(page.locator("#world")).toBeInViewport({ ratio: 0.99 });
  await page.mouse.click(...(await cell(page, 4, 0)));
  await expect(page.locator("#score")).toHaveText(format(single));
});
