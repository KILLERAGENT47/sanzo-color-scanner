import { expect, test } from "@playwright/test";

test.describe("One Drip mobile flows", () => {
  test("home screen shows primary action without horizontal overflow", async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { name: "Match Your Outfit" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Scan my clothes" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Pick a photo" })).toBeVisible();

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
    await expect(page.getByText("3 closest colours")).toBeVisible();
    await expect(page.getByText("Hermosa Pink").first()).toBeVisible();

    await page.getByRole("button", { name: /Confirm Hermosa Pink/i }).click();

    await expect(
      page.getByRole("heading", {
        name: "How many colours do you want to wear?",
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
        name: "How many colours do you want to wear?",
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
    await page.getByRole("button", { name: "Scan my clothes" }).click();
    await expect(page.getByText("Camera access denied")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Upload from gallery" })
    ).toBeVisible();
  });

  test("Clothing-only Scan Home, nearby colour fallback, and 1-4 slot tagging work", async ({
    page,
  }) => {
    await page.goto("./");
    await expect(page.getByText(/Point your camera/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Match a full outfit" })).toBeVisible();

    // Pick Hermosa Pink manually — it has 0 two-colour combos, so fallback appears
    await page.getByRole("button", { name: "Search dictionary colours" }).click();
    await page.getByPlaceholder("Search name or #HEX").fill("#f9c1ce");
    await page.getByRole("button", { name: /Hermosa Pink/i }).click();

    await expect(
      page.getByRole("heading", {
        name: "How many colours do you want to wear?",
      })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Try nearby/i })).toBeVisible();

    // Go to 3-colour combos and open detail sheet to verify slot numbering + bookmark
    await page.getByRole("button", { name: /3 colours/i }).click();
    await page.getByRole("button", { name: "View details" }).first().click();
    await expect(page.getByText("Slot numbering (1–3)")).toBeVisible();
    await page.getByRole("button", { name: "Shirt", exact: true }).click();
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
    await page.getByRole("button", { name: "Filter saved combinations (1)" }).click();
    await expect(page.getByText("Saved combinations")).toBeVisible();
    await expect(page.getByText("No. 1", { exact: true })).toBeVisible();
  });

  test("Phase 2: Wardrobe list tags owned palettes, and cropper shows WB/zoom + detail shows Export PNG & specs", async ({
    page,
  }) => {
    await page.goto("./");

    // Add a clothing item to Closet (verify all clothing categories are available)
    await page.getByRole("button", { name: "Wardrobe list" }).click();
    await expect(page.getByRole("heading", { name: "Wardrobe" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Hoodie", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Jeans", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cap", exact: true })).toBeVisible();
    await page.getByLabel("Clothing item name").fill("Linen shirt");
    await page.getByRole("button", { name: "Shirt", exact: true }).click();
    await page.getByRole("button", { name: /Pick a colour/i }).click();
    await page.getByPlaceholder("Search name or #HEX").fill("#d96629");
    await page.getByRole("button", { name: /English Red/i }).click();
    await page.getByRole("button", { name: "Save item" }).click();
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

  test("Combo Chooser: switch mode in camera, upload multi-garment photo, pin 1-2-3, see Combo 1 + silhouette", async ({
    page,
  }) => {
    // Generate a 3-band flat-lay PNG using authentic Sanzo Plate No. 137 colours
    const dataUrl = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 300;
      canvas.height = 450;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#c55347"; // Etruscan Red (top)
      ctx.fillRect(0, 0, 300, 150);
      ctx.fillStyle = "#fdc57e"; // Cinnamon Buff (mid)
      ctx.fillRect(0, 150, 300, 150);
      ctx.fillStyle = "#648f7b"; // Pistachio Green (bottom)
      ctx.fillRect(0, 300, 300, 150);
      return canvas.toDataURL("image/png");
    });
    const pngBuffer = Buffer.from(dataUrl.split(",")[1], "base64");

    await page.goto("./");
    await page.getByRole("button", { name: "Scan my clothes" }).click();

    // Switch camera mode pill to Combo Chooser (works in both ready and denied/error states)
    await page.getByRole("button", { name: "Combo Chooser", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Combo Chooser", exact: true })
    ).toHaveAttribute("aria-pressed", "true");

    const fileChooserPromise = page.waitForEvent("filechooser");
    await page
      .getByRole("button", { name: /Upload.*Combo Chooser|Upload from gallery/i })
      .click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
      name: "flatlay.png",
      mimeType: "image/png",
      buffer: pngBuffer,
    });

    await expect(
      page.getByText("Tap each garment to drop pins (1, 2, 3...)")
    ).toBeVisible();
    await expect(page.getByText("Combo Chooser", { exact: true })).toBeVisible();
    const img = page.getByAltText("Captured garments for combo matching");
    await expect(img).toBeVisible();
    const box = await img.boundingBox();
    expect(box).not.toBeNull();

    // Tap top (Etruscan Red) and verify instant 1-pin recommendations appear
    await page.mouse.click(box!.x + box!.width * 0.5, box!.y + box!.height * 0.16);
    await expect(page.locator("[data-combo-pin='1']")).toBeVisible();
    await expect(page.getByText(/Goes with your/i)).toBeVisible();

    // Tap bottom (Pistachio Green) to narrow down to multi-garment Combo 1
    await page.mouse.click(box!.x + box!.width * 0.5, box!.y + box!.height * 0.84);
    await expect(page.locator("[data-combo-pin='2']")).toBeVisible();
    await expect(page.getByRole("button", { name: "Undo last pin" })).toBeVisible();
    await expect(page.getByRole("button", { name: "WB", exact: true })).toBeVisible();
    await expect(page.getByText("Combo 1")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save outfit" }).first()).toBeVisible();

    // Confirm Quest B "+ Add" missing-piece button hands off into Outfit Builder with the added garment
    await expect(page.getByText(/Tap \+ Add above to complete Combo No\./i).first()).toBeVisible();
    await page.getByRole("button", { name: /^Add .* to outfit$/i }).first().click();
    await expect(page.getByText("Create outfit")).toBeVisible();
  });

  test("Paper theme switcher updates data-theme and Browse detail bridges into Outfit Builder", async ({
    page,
  }) => {
    await page.goto("./");
    await page.getByRole("button", { name: "Indigo & Cream theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "indigo");

    await page.getByRole("button", { name: /Browse 348 palettes/i }).click();
    await page.getByRole("button", { name: /No\. 1$/i }).first().click();
    await page.getByRole("button", { name: "Try this palette in Outfit Builder" }).click();
    await expect(page.getByText("Create outfit")).toBeVisible();
  });

  test("Skin tone picker saves locally, shows brightening guide, and ranks Browse palettes", async ({
    page,
  }) => {
    await page.goto("./");
    await page.getByRole("button", { name: /Match my skin tone/i }).click();
    await expect(page.getByRole("dialog", { name: "My skin tone" })).toBeVisible();

    await page.getByRole("button", { name: "Shade 6, Brown" }).click();
    await page.getByRole("button", { name: /^Warm /i }).click();
    await expect(page.getByText("Brown · Warm")).toBeVisible();
    await expect(page.getByText("Cream / ivory", { exact: true })).toBeVisible();
    await expect(page.getByText("Peacock teal", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "See matching combos" }).click();
    await expect(page.getByRole("button", { name: "For my skin" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await expect(page.getByText("Best for Brown · Warm")).toBeVisible();

    await page.reload();
    await expect(page.getByText("My skin: Brown · Warm")).toBeVisible();
  });

  test("Skin tone Check photo opens live selfie camera with Flip and gallery fallback", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: async () => {
            const err = new Error("Permission denied");
            err.name = "NotAllowedError";
            throw err;
          },
        },
      });
    });

    await page.goto("./");
    await page.getByRole("button", { name: /Match my skin tone/i }).click();
    await page.getByRole("tab", { name: "Check photo" }).click();
    await page.getByRole("button", { name: "Open selfie camera" }).click();

    await expect(page.getByText("Camera access denied")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Capture selfie photo" })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Switch to rear camera" })
    ).toBeVisible();

    await page.getByRole("button", { name: "Switch to rear camera" }).click();
    await expect(
      page.getByRole("button", { name: "Switch to selfie camera" })
    ).toBeVisible();

    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(
      page.getByRole("button", { name: "Open selfie camera" })
    ).toBeVisible();
  });
});
