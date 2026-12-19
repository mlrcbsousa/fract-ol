import { expect, test, type Locator, type Page } from "@playwright/test";

// The 3D canvas does not keep its drawing buffer, so read what is on screen:
// a screenshot, decoded in the page, and the number of distinct colours.
async function shownColours(page: Page, el: Locator): Promise<number> {
  const png = (await el.screenshot()).toString("base64");

  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = Object.assign(document.createElement("canvas"), { width: 200, height: 200 });
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0, 200, 200);
    const d = g.getImageData(0, 0, 200, 200).data;
    const seen = new Set<number>();

    for (let i = 0; i < d.length; i += 4) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);

    return seen.size;
  }, png);
}

test.describe("3D terrain mode", () => {
  let errors: string[];

  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("demo/");
    await expect(page.locator("canvas").first()).toBeVisible();
  });

  test.afterEach(() => expect(errors).toEqual([]));

  test("draws the current view as terrain and goes back to 2D @mobile", async ({ page }) => {
    const button = page.getByRole("button", { name: "3D", exact: true });
    await button.click();
    const view = page.locator("canvas[data-mode3d]");
    await expect(view).toBeVisible();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => shownColours(page, view), { timeout: 15_000 }).toBeGreaterThan(50);
    await expect.poll(() => new URL(page.url()).hash).toContain("m=3d");

    await button.click();
    await expect(view).toHaveCount(0);
    await expect(page.locator("#view3d")).toBeHidden();
    await expect(button).toHaveAttribute("aria-pressed", "false");
  });

  test("a shared link reopens the 3D view", async ({ page }) => {
    await page.goto("demo/#f=julia&x=0&y=0&s=1.5&i=200&a=-0.8000&b=0.1560&m=3d");
    await page.reload();
    await expect(page.locator("canvas[data-mode3d]")).toBeVisible();
    await expect(page.getByRole("button", { name: "Julia" })).toHaveAttribute("aria-pressed", "true");
  });

  test("palette and fractal buttons still work in 3D", async ({ page }) => {
    await page.getByRole("button", { name: "3D", exact: true }).click();
    const view = page.locator("canvas[data-mode3d]");
    await expect(view).toBeVisible();
    await page.locator("[data-palette]").click();
    await page.getByRole("button", { name: "Burning Ship" }).click();
    await expect.poll(() => new URL(page.url()).hash).toContain("f=burning-ship");
    await expect.poll(() => shownColours(page, view), { timeout: 15_000 }).toBeGreaterThan(50);
  });

  test("snapshot captures the 3D view as a 4K PNG", async ({ page }) => {
    await page.getByRole("button", { name: "3D", exact: true }).click();
    await expect(page.locator("canvas[data-mode3d]")).toBeVisible();
    await page.getByRole("button", { name: "Snapshot" }).click();
    const img = page.getByTestId("capture-sheet").locator("img");
    await expect(img).toBeVisible();
    const size = await img.evaluate((i: HTMLImageElement) => i.decode().then(() => Math.max(i.naturalWidth, i.naturalHeight)));
    expect(size).toBe(3840);
    const download = page.waitForEvent("download");
    await page.getByTestId("save-file").click();
    expect((await download).suggestedFilename()).toMatch(/^fractal-mandelbrot-3d-.*\.png$/);
  });
});
