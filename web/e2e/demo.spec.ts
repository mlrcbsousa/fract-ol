import { expect, test, type Page } from "@playwright/test";

const hash = (page: Page) => new URLSearchParams(new URL(page.url()).hash.slice(1));

// Number of distinct colours in a sample of the canvas: a drawn fractal has
// many, a blank or failed WebGL canvas has one or two.
const colours = (page: Page) => page.evaluate(() => {
  const src = document.querySelector("canvas")!;
  const c = Object.assign(document.createElement("canvas"), { width: 200, height: 200 });
  const g = c.getContext("2d")!;
  g.drawImage(src, 0, 0, 200, 200);
  const d = g.getImageData(0, 0, 200, 200).data;
  const seen = new Set<number>();
  for (let i = 0; i < d.length; i += 4) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
  return seen.size;
});

// The view eases toward its target and the address bar is written at most
// every 300 ms; wait until it has not changed for 800 ms.
async function settled(page: Page) {
  let last = page.url(), since = Date.now();
  for (let i = 0; i < 60 && Date.now() - since < 800; i++) {
    await page.waitForTimeout(100);
    if (page.url() !== last) { last = page.url(); since = Date.now(); }
  }
  return hash(page);
}

test.describe("browser demo", () => {
  let errors: string[];
  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("demo/");
    await expect(page.locator("canvas")).toBeVisible();
  });
  test.afterEach(() => expect(errors).toEqual([]));

  test("draws the Mandelbrot set @mobile", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Mandelbrot" })).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(300);
    expect(await colours(page)).toBeGreaterThan(20);
  });

  test("keys switch fractal, zoom and reset", async ({ page }) => {
    await page.locator("canvas").click();
    await page.keyboard.press("2");
    expect((await settled(page)).get("f")).toBe("julia");
    const home = Number((await settled(page)).get("s"));
    await page.keyboard.press("+");
    await page.keyboard.press("+");
    expect(Number((await settled(page)).get("s"))).toBeLessThan(home);
    await page.keyboard.press("r");
    expect(Number((await settled(page)).get("s"))).toBeCloseTo(home, 3);
    expect((await settled(page)).get("f")).toBe("julia");
  });

  test("a shared link opens the same view", async ({ page }) => {
    await page.goto("demo/#f=burning-ship&x=-1.75&y=-0.03&s=0.1&i=300");
    await page.reload();
    await expect(page.getByRole("button", { name: "Burning Ship" })).toHaveAttribute("aria-pressed", "true");
    expect(Number((await settled(page)).get("s"))).toBeCloseTo(0.1, 3);
    expect(await colours(page)).toBeGreaterThan(20);
  });

  test("snapshot downloads a PNG", async ({ page }) => {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Snapshot" }).click();
    expect((await download).suggestedFilename()).toMatch(/\.png$/);
    await expect(page.locator("#capture img")).toBeVisible();
  });

  test("serves the expected build", async ({ page, request }) => {
    const v = await (await request.get("demo/version.json")).json();
    await expect(page.locator("[data-version]")).toHaveText(v.version);
    if (process.env.EXPECT_SHA) expect(v.sha).toBe(process.env.EXPECT_SHA);
  });
});
