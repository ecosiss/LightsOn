import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Hardware source")).toHaveValue("sim");
});
test("editing a layer can be undone, redone and restored after restart", async ({
  page,
}) => {
  const layers = page.locator(".layer");
  await expect(layers).toHaveCount(3);
  await page.getByTitle("Duplicate layer").click();
  await expect(layers.first()).toContainText("Spectrum Wave copy");
  await page.keyboard.press("Control+z");
  await expect(layers).toHaveCount(3);
  await page.keyboard.press("Control+y");
  await page.keyboard.press("Control+s");
  await expect(page.getByText("Gaming saved locally")).toBeVisible();
  await page.reload();
  await expect(layers).toHaveCount(4);
  await page.locator("nav").getByText("Profiles", { exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":1,"pwm":0}'),
  });
  await expect(page.getByText(/Invalid profile/)).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(4);
});
test("live mode clears simulated samples, topology and curve editor", async ({
  page,
}) => {
  const tab = (name: string) =>
    page.locator("nav").getByText(name, { exact: true }).click();
  await tab("Cooling");
  await expect(page.getByText("1 group reading")).toBeVisible();
  await page
    .getByLabel("Cooling profile", { exact: true })
    .selectOption("Quiet");
  await page.getByLabel("Hardware source").selectOption("live");
  await expect(
    page.getByText("Monitoring only", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("1 group reading")).toHaveCount(0);
  await expect(page.getByLabel("Cooling profile")).toHaveCount(0);
  await tab("Monitor");
  await expect(page.getByText("CPU package")).toHaveCount(0);
  await tab("Lighting Studio");
  await expect(page.getByRole("button", { name: "Send frame" })).toBeDisabled();
  await page.getByLabel("Hardware source").selectOption("sim");
  await tab("Cooling");
  await expect(page.getByLabel("Cooling profile", { exact: true })).toHaveValue(
    "Quiet",
  );
});
