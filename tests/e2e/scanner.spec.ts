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

  test("Wardrobe/Home mode switch, nearby colour fallback, and 1-4 slot tagging work", async ({
    page,
  }) => {
    await page.goto("./");
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(page.getByText(/Match walls, sofas, or wood/i)).toBeVisible();

    // Pick Hermosa Pink manually — it has 0 two-colour combos, so fallback appears
    await page.getByRole("button", { name: "Search dictionary colours" }).click();
    await page.getByPlaceholder("Search name or #HEX").fill("#f9c1ce");
    await page.getByRole("button", { name: /Hermosa Pink/i }).click();

    await expect(
      page.getByRole("heading", {
        name: "How many different colours do you want in your space?",
      })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Try nearby/i })).toBeVisible();

    // Go to 3-colour combos and open detail sheet to verify slot numbering + bookmark
    await page.getByRole("button", { name: /3 colours/i }).click();
    await page.getByRole("button", { name: "View details" }).first().click();
    await expect(page.getByText("Slot numbering (1–3)")).toBeVisible();
    await page.getByRole("button", { name: "Wall", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Save Combination No\./i })
      .click();
    await page.getByRole("button", { name: "Close palette details" }).click();
  });

  test("Browse 348 palettes and Saved filter work offline-first", async ({ page }) => {
    await page.goto("./");
    await page.getByRole("button", { name: /Browse 348 palettes/i }).click();
    await expect(page.getByRole("heading", { name: "348 combinations" })).toBeVisible();

    // Bookmark first visible palette and filter to Saved
    await page.getByRole("button", { name: /Save Combination No\. 1$/i }).click();
    await page.getByRole("button", { name: "1", exact: true }).click();
    await expect(page.getByText("Saved combinations")).toBeVisible();
    await expect(page.getByText("No. 1", { exact: true })).toBeVisible();
  });

  test("Phase 2: Wardrobe list tags owned palettes, and cropper shows WB/zoom + detail shows Export PNG & specs", async ({
    page,
  }) => {
    await page.goto("./");

    // Add a clothing item to Closet
    await page.getByRole("button", { name: "Wardrobe list" }).click();
    await expect(page.getByRole("heading", { name: "Wardrobe" })).toBeVisible();
    await page.getByLabel("Clothing item name").fill("Linen shirt");
    await page.getByRole("button", { name: /Choose a Sanzo colour/i }).click();
    await page.getByPlaceholder("Search name or #HEX").fill("#d96629");
    await page.getByRole("button", { name: /English Red/i }).click();
    await page.getByRole("button", { name: "Save to wardrobe" }).click();
    await expect(page.getByText("Linen shirt")).toBeVisible();

    // Browse should now mark Combination No. 1 as 1/2 own
    await page.getByRole("button", { name: "Browse 348 palettes" }).click();
    await expect(page.getByText("1/2 own").first()).toBeVisible();

    // Detail sheet exposes Export PNG and copyable RGB/CMYK/Lab specs
    await page.getByRole("button", { name: "No. 1", exact: true }).click();
    await expect(page.getByRole("button", { name: "Export PNG" })).toBeVisible();
    await page.getByRole("button", { name: /Show & copy RGB/i }).click();
    await expect(page.getByRole("button", { name: /RGB 217, 102, 41/i })).toBeVisible();
    await page.getByRole("button", { name: "Close palette details" }).click();

    // Verify White Balance & Zoom toolbar appear on RegionSelector
    await page.getByRole("button", { name: "Scan tab" }).click();
    const pngBase64 = await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 40;
      c.height = 40;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#437742";
      ctx.fillRect(0, 0, 40, 40);
      return c.toDataURL("image/png").split(",")[1];
    });
    await page.locator('input[type="file"]').setInputFiles({
      name: "shirt.png",
      mimeType: "image/png",
      buffer: Buffer.from(pngBase64, "base64"),
    });
    await expect(page.getByRole("button", { name: "White balance" })).toBeVisible();
    await expect(page.getByRole("button", { name: "1×" })).toBeVisible();
    const dot = page.getByTestId("eyedropper-dot");
    await expect(dot).toBeVisible();
    await page.getByRole("button", { name: "1×" }).click();
    await page.getByRole("button", { name: "1.5×" }).click();
    await page.getByRole("button", { name: "2×" }).click();
    await expect(page.getByRole("button", { name: "3×" })).toBeVisible();
    const box = await dot.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThanOrEqual(32);
    expect(box!.height).toBeLessThanOrEqual(32);
  });

  test("Outfit Builder: pick template, search plain word 'red', view Sanzo combos, swap & save", async ({
    page,
  }) => {
    await page.goto("./");
    await page.getByRole("button", { name: "Outfit builder" }).click();
    await expect(page.getByRole("heading", { name: "Outfit", exact: true })).toBeVisible();

    // Confirm 5-tab bar fits cleanly without horizontal overflow
    const navOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(navOverflow).toBe(false);

    // Choose quick template: T-shirt + Overcoat + Trousers
    await page.getByRole("button", { name: /T-shirt \+ Overcoat \+ Trousers/i }).click();
    await expect(page.getByText("1. T-shirt")).toBeVisible();
    await expect(page.getByText("2. Overcoat")).toBeVisible();
    await expect(page.getByText("3. Trousers")).toBeVisible();

    // Plain-word colour search "red"
    await page.getByPlaceholder("Type red, navy, olive, cream, or #HEX").fill("red");
    await page.getByRole("button", { name: /Etruscan Red/i }).first().click();

    await expect(page.getByRole("heading", { name: "Suggested combos" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Swap colours" }).first()).toBeVisible();
    await page.getByRole("button", { name: "Swap colours" }).first().click();
    await page.getByRole("button", { name: "Save outfit" }).first().click();

    // Return to Outfit home and verify saved outfit appears
    await page.getByRole("button", { name: "Outfit", exact: true }).click();
    await expect(page.getByText("T-shirt · Overcoat · Trousers").first()).toBeVisible();
  });

  test("Outfit Builder blocks impossible layering and enforces 1 bottom & 1 footwear", async ({
    page,
  }) => {
    await page.goto("./");
    await page.getByRole("button", { name: "Outfit builder" }).click();
    await page.getByRole("button", { name: /Create an outfit/i }).click();

    // Tapping Jeans replaces Trousers instead of wearing both
    await page.getByRole("button", { name: "Jeans", exact: true }).click();
    await expect(page.getByText("Switched Trousers to Jeans.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Trousers", exact: true })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
    await expect(page.getByRole("button", { name: "Jeans", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    // Block adding a 3rd upper-body layer when T-shirt + Shirt + Overcoat are already selected
    await page.getByRole("button", { name: "Shirt", exact: true }).click();
    const hoodieBtn = page.getByRole("button", { name: "Hoodie", exact: true });
    await expect(hoodieBtn).toHaveAttribute("aria-disabled", "true");
    await hoodieBtn.click({ force: true });
    await expect(hoodieBtn).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByRole("status")).toContainText(/Max 3 upper-body layers/i);
  });
});
