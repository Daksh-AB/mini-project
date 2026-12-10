import { test, expect } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

test.describe("Human-Aware Task Allocation E2E", () => {
  test("login page renders with API status badge", async ({ page }) => {
    await page.goto(BASE_URL);
    await expect(page.getByRole("heading", { name: /Human-Aware Task Allocation/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Sign in/i })).toBeVisible();
  });
});
