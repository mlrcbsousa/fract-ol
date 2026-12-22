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

  test("a link opened in the same tab shows its view", async ({ page }) => {
    await page.goto("demo/#f=burning-ship&x=-1.75&y=-0.03&s=0.1&i=300");
    await expect(page.getByRole("button", { name: "Burning Ship" })).toHaveAttribute("aria-pressed", "true");
    expect(Number((await settled(page)).get("s"))).toBeCloseTo(0.1, 3);
  });

  test("snapshot is a sharp 4K PNG with save and share links @mobile", async ({ page }) => {
    await page.getByRole("button", { name: "Snapshot" }).click();
    const sheet = page.getByTestId("capture-sheet");
    await expect(sheet.locator("img")).toBeVisible();
    const size = await sheet.locator("img").evaluate((img: HTMLImageElement) =>
      img.decode().then(() => Math.max(img.naturalWidth, img.naturalHeight)));
    expect(size).toBe(3840);
    const download = page.waitForEvent("download");
    await page.getByTestId("save-file").click();
    expect((await download).suggestedFilename()).toMatch(/^fractal-mandelbrot-.*\.png$/);
    await expect(sheet.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /wa\.me/);
    await page.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();
  });

  test("records a video", async ({ page }) => {
    await page.getByRole("button", { name: "Dive" }).click();
    await page.getByRole("button", { name: "Record" }).click();
    await expect(page.getByRole("button", { name: "Stop" })).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: "Stop" }).click();
    const video = page.getByTestId("capture-sheet").locator("video");
    await expect(video).toBeVisible();
    const bytes = await video.evaluate((v: HTMLVideoElement) => fetch(v.src).then((r) => r.blob()).then((b) => b.size));
    expect(bytes).toBeGreaterThan(10_000);
  });

  test("palette button changes the colours and the link @mobile", async ({ page }) => {
    const before = await colours(page);
    await page.getByRole("button", { name: "Classic", exact: true }).click();
    await expect(page.getByRole("button", { name: "Classic II" })).toBeVisible();
    for (let i = 0; i < 4; i++) await page.locator("[data-palette]").click();
    await expect(page.locator("[data-palette]")).toHaveText("Neon");
    expect((await settled(page)).get("p")).toBe("neon");
    expect(await colours(page)).not.toBe(before);
    await page.getByRole("button", { name: "Cycle" }).click();
    await expect(page.getByRole("button", { name: "Cycle" })).toHaveAttribute("aria-pressed", "true");
  });

  test("Follow lets one finger move the Julia constant @mobile", async ({ page }) => {
    await page.getByRole("button", { name: "Follow" }).click();
    await expect(page.getByRole("button", { name: "Julia" })).toHaveAttribute("aria-pressed", "true");
    const a0 = (await settled(page)).get("a");
    const box = (await page.locator("canvas").boundingBox())!;
    await page.mouse.move(box.width * 0.3, box.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(box.width * 0.7, box.height * 0.6, { steps: 8 });
    await page.mouse.up();
    expect((await settled(page)).get("a")).not.toBe(a0);
  });

  test("every key has an on-screen button @mobile", async ({ page }) => {
    const i0 = Number((await settled(page)).get("i"));
    await page.getByRole("button", { name: "More iterations" }).click();
    expect(Number((await settled(page)).get("i"))).toBeGreaterThan(i0);
    const s0 = Number((await settled(page)).get("s"));
    await page.getByRole("button", { name: "Zoom in" }).click();
    expect(Number((await settled(page)).get("s"))).toBeLessThan(s0);
    await page.getByRole("button", { name: "Reset" }).click();
    expect(Number((await settled(page)).get("s"))).toBeCloseTo(s0, 3);
  });

  test("share falls back to links when the share sheet is missing", async ({ page }) => {
    await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
    await page.getByRole("button", { name: "Share" }).click();
    const sheet = page.getByTestId("capture-sheet");
    await expect(sheet.getByRole("link", { name: "X" })).toHaveAttribute("href", /x\.com\/intent\/post/);
    await expect(sheet.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /demo/);
  });

  test("serves the expected build", async ({ page, request }) => {
    const v = await (await request.get("demo/version.json")).json();
    await expect(page.locator("[data-version]")).toHaveText(v.version);
    if (process.env.EXPECT_SHA) expect(v.sha).toBe(process.env.EXPECT_SHA);
  });
});
