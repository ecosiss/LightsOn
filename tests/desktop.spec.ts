import { test, expect, type Page } from "@playwright/test";

async function fixture(page: Page) {
  await page.addInitScript(() => {
    const off = {
      name: "Lights off",
      color: false,
      speed: false,
      brightness: false,
    };
    const solid = {
      name: "Static",
      color: true,
      speed: false,
      brightness: true,
    };
    const wave = { name: "Wave", color: false, speed: true, brightness: false };
    const base = {
      provider: "OpenRGB",
      product: "",
      leds: ["A", "B"],
      current: null,
      brightness: 50,
      native_dim: false,
      color: null,
      direct: true,
      zones: [],
    };
    const keyboard = {
      ...base,
      id: "rgb-0000000000000001",
      name: "Test keys",
      kind: "keyboard",
      effects: [solid, wave, off],
      native_dim: true,
    };
    const board = {
      ...base,
      id: "rgb-0000000000000002",
      name: "Test header",
      kind: "board",
      zones: [
        { name: "Addressable RGB Header 1", start: 0, count: 1 },
        { name: "Case fan 2", start: 1, count: 1 },
      ],
      effects: [solid, off],
    };
    const sent: unknown[] = [];
    Object.assign(window, {
      isTauri: true,
      sent,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: "main" } },
        invoke: async (cmd: string, args: { frames: unknown[] }) => {
          if (cmd === "discover")
            return { devices: [board, keyboard], hwmon: true, openrgb: true };
          if (cmd === "apply") {
            sent.push(args.frames);
            return args.frames.length;
          }
          if (cmd === "sample")
            return {
              sensors: [
                {
                  id: "one:t",
                  name: "coretemp · Package",
                  unit: "°C",
                  value: 51,
                },
                {
                  id: "two:fan",
                  name: "controller · shared",
                  unit: "RPM",
                  value: 0,
                },
                {
                  id: "two:temp",
                  name: "controller · fault",
                  unit: "°C",
                  value: null,
                },
                {
                  id: "three:fan5",
                  name: "tachometer · fan5",
                  unit: "RPM",
                  value: 490,
                },
              ],
              denied: 0,
            };
          if (cmd === "startup") return false;
          throw new Error(cmd);
        },
      },
    });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Test keys" })).toBeVisible();
}
const sent = (page: Page) =>
  page.evaluate(() => (window as unknown as { sent: unknown[][] }).sent);

test("no provider: three tabs, no synthetic devices, permissions reachable", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("nav button")).toHaveText([
    "Lighting",
    "Cooling",
    "Settings",
  ]);
  await expect(
    page.getByText("No compatible RGB devices detected."),
  ).toBeVisible();
  await page.getByText("Check hardware permissions").click();
  await expect(page.getByText(/udev rules/)).toBeVisible();
  await page.getByRole("button", { name: "Cooling" }).click();
  await expect(
    page.getByText("No temperature or fan channels available."),
  ).toBeVisible();
});
test("preview is local; Sync All respects modes and hardware brightness", async ({
  page,
}) => {
  await fixture(page);
  await expect(page.getByLabel("Speed")).toHaveCount(0);
  await page.getByLabel("HEX").fill("#224466");
  await page.getByLabel("Sync All").click();
  expect(await sent(page)).toEqual([]);
  await page.getByText("Apply to all").click();
  await expect(page.locator(".status")).toContainText("2 devices");
  expect((await sent(page))[0]).toMatchObject([
    {
      id: "rgb-0000000000000001",
      colors: [
        [34, 68, 102],
        [34, 68, 102],
      ],
      brightness: 50,
    },
    {
      id: "rgb-0000000000000002",
      colors: [
        [17, 34, 51],
        [17, 34, 51],
      ],
    },
  ]);
  await page.getByLabel("Effect", { exact: true }).selectOption("Wave");
  await expect(page.getByLabel("Speed")).toBeVisible();
  await expect(page.getByLabel("HEX")).toHaveCount(0);
  await expect(page.getByText(/Test header: Wave unavailable/)).toBeVisible();
  await page.getByText("Apply to all").click();
  await expect(page.locator(".status")).toContainText("1 device");
  expect((await sent(page))[1]).toMatchObject([
    { effect: "Wave", id: "rgb-0000000000000001" },
  ]);
});
test("global power can re-enable devices disabled with Sync All", async ({
  page,
}) => {
  await fixture(page);
  await page.getByLabel("Device lighting").click();
  await page.getByLabel("Sync All").click();
  await page.getByText("Apply to all").click();
  await expect(page.locator(".status")).toContainText("2 devices");
  await page.getByLabel("Global lighting").click();
  await expect(page.locator(".status")).toContainText("restored");
  expect((await sent(page))[1]).toMatchObject([
    { effect: "Static" },
    { effect: "Static" },
  ]);
});
test("channel scope survives refresh, power cycle and local profile restore", async ({
  page,
}) => {
  await fixture(page);
  await page.getByTitle("Test header").click();
  await page.getByRole("button", { name: "Addressable RGB Header 1" }).click();
  await expect(
    page.getByRole("img", { name: /motherboard lighting/ }),
  ).toBeVisible();
  await expect(page.getByRole("img", { name: /fan lighting/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Case fan 2" }).click();
  await expect(page.getByRole("img", { name: /fan lighting/ })).toBeVisible();
  expect(await sent(page)).toEqual([]);
  await page.getByText("Apply", { exact: true }).click();
  await expect(page.locator(".status")).toContainText("Profile saved");
  await page.getByLabel("Global lighting").click();
  await expect(page.locator(".status")).toContainText("Lighting off");
  await page.getByLabel("Refresh devices").click();
  await page.getByLabel("Global lighting").click();
  await expect(page.locator(".status")).toContainText("restored");
  const writes = await sent(page);
  expect(writes[0]).toMatchObject([{ zone: 1 }]);
  expect(writes[1]).toMatchObject([
    { effect: "Lights off" },
    { effect: "Lights off" },
  ]);
  expect(writes[2][1]).toMatchObject({ zone: 1, effect: "Static" });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Test header" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Case fan 2" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(await sent(page)).toEqual([]);
});
test("cooling preserves zero, missing channels and a shared tachometer", async ({
  page,
}) => {
  await fixture(page);
  await page.getByRole("button", { name: "Cooling" }).click();
  await expect(page.getByText(/Monitoring only/)).toBeVisible();
  await page.getByRole("button", { name: "controller", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(
    page.locator("tbody tr").filter({ hasText: "shared" }),
  ).toContainText("0 RPM");
  await expect(
    page.locator("tbody tr").filter({ hasText: "fault" }),
  ).toContainText("—");
  await expect(page.getByRole("slider")).toHaveCount(0);
  await page.getByRole("button", { name: "shared" }).click();
  await expect(page.getByAltText("Fan channel · category view")).toHaveCount(0);
  expect(await sent(page)).toEqual([]);
});
test("a live fan tachometer gets a read-only model without an RGB association", async ({
  page,
}) => {
  await fixture(page);
  await page.getByRole("button", { name: "Cooling" }).click();
  await page.getByRole("button", { name: "tachometer" }).click();
  const model = page.getByAltText("Fan channel · category view");
  await expect(model).toBeVisible();
  await expect
    .poll(() => model.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("490 RPM");
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Apply" })).toHaveCount(0);
  expect(await sent(page)).toEqual([]);
});
