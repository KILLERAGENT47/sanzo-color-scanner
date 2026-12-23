import { expect, test } from "@playwright/test";

test.describe("Sanzo Color Scanner mobile flows", () => {
  test("home screen shows primary action without horizontal overflow", async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { name: "Scan a Colour" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Open phone camera" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Upload from gallery" })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
  });

  test("gallery upload -> identify colour -> select size -> view results & details", async ({
    page,
  }) => {
    await page.goto("./");

    const pngBase64 = await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 40;
      c.height = 40;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#f9c1ce";
      ctx.fillRect(0, 0, 40, 40);
      return c.toDataURL("image/png").split(",")[1];
    });

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "swatch.png",
      mimeType: "image/png",
      buffer: Buffer.from(pngBase64, "base64"),
    });

    await expect(page.getByText("Select clothing area")).toBeVisible();
    await page.getByRole("button", { name: "Identify colour" }).click();

    await expect(page.getByText("Closest dictionary colours")).toBeVisible();
    await expect(page.getByText("Top 3 matches (CIEDE2000)")).toBeVisible();
    await expect(page.getByText("Hermosa Pink").first()).toBeVisible();

    await page.getByRole("button", { name: /Confirm Hermosa Pink/i }).click();

    await expect(
      page.getByRole("heading", {
        name: "How many different colours do you want in your outfit?",
      })
    ).toBeVisible();

    await page.getByRole("button", { name: /3 colours/i }).click();

    await expect(page.getByText(/original 3-colour/i)).toBeVisible();
    await expect(page.getByText("Base").first()).toBeVisible();

    // Open palette detail sheet
    await page.getByRole("button", { name: "View details" }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Combination No\./i })).toBeVisible();
    await page.getByRole("button", { name: "Close palette details" }).click();
  });

  test("manual colour search works by name and HEX", async ({ page }) => {
    await page.goto("./");
    await page.getByRole("button", { name: "Search dictionary colours" }).click();
    const searchInput = page.getByPlaceholder("Search name or #HEX");
    await searchInput.fill("#f9c1ce");
    await expect(page.getByRole("button", { name: /Hermosa Pink/i })).toBeVisible();
    await page.getByRole("button", { name: /Hermosa Pink/i }).click();

    await expect(
      page.getByRole("heading", {
        name: "How many different colours do you want in your outfit?",
      })
    ).toBeVisible();
  });

  test("camera permission denial shows clear error and gallery fallback", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: () =>
            Promise.reject(Object.assign(new Error("Permission denied"), { name: "NotAllowedError" })),
        },
        configurable: true,
      });
    });

    await page.goto("./");
    await page.getByRole("button", { name: "Open phone camera" }).click();
    await expect(page.getByText("Camera access denied")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Upload from gallery" })
    ).toBeVisible();
  });
});
