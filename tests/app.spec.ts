import { test, expect, type Page } from "@playwright/test";
const tab = (p: Page, s: string) =>
  p.locator("nav").getByText(s, { exact: true }).click();
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (err) => {
    throw err;
  });
  page.on("console", (m) => {
    if (["warning", "error"].includes(m.type())) console.log(m.text());
  });
  await page.clock.setFixedTime(new Date("2026-12-28T10:00:00Z"));
  await page.goto("./");
  await expect(page).toHaveTitle("Spending App");
  await expect(page.locator(".grid")).toBeVisible();
});
test("focus highlights the underline without framing amount or comment", async ({
  page,
}) => {
  for (const scope of ["section:visible", "dialog"]) {
    const form = page.locator(scope);
    for (const [field, line] of [
      [".amount", ".amount > span"],
      [".details > label", ".details > label"],
    ]) {
      const input = form.locator(field + " input");
      await input.tap();
      await expect(input).toBeFocused();
      await expect(form.locator(field)).toHaveCSS("outline-style", "none");
      await expect(input).toHaveCSS("outline-style", "none");
      await expect(form.locator(line)).not.toHaveCSS("box-shadow", "none");
      if (process.env.CAPTURES && scope === "section:visible") {
        await form
          .locator("main")
          .screenshot({
            path:
              "/tmp/focus-" +
              (field === ".amount" ? "amount" : "comment") +
              ".png",
          });
      }
      await input.blur();
      await expect(form.locator(line)).toHaveCSS("box-shadow", "none");
    }
    if (scope === "section:visible") {
      await page.getByLabel("Expense amount").fill("12");
      await page.getByText("Cafe").click();
      await page.getByText("Save expense").click();
      await expect(page.getByText("Expense saved.")).toBeVisible();
      await tab(page, "History");
      await page.locator(".days .row").click();
    }
  }
});
test("purchase, offline, edit, deletion", async ({
  page: p,
  context,
  browserName,
}) => {
  await p.getByLabel("Expense amount").fill("12,5");
  await p.getByText("Cafe").click();
  await p.getByPlaceholder("Add tag").fill("  Quick   lunch ");
  await tab(p, "Settings");
  await tab(p, "Add");
  await p.getByText("Save expense").click();
  await expect(p.getByText("Expense saved.")).toBeVisible();
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await p.reload();
  await tab(p, "History");
  await expect(p.locator(".summary")).toContainText("12,50");
  await p.locator(".days").getByText("Quick lunch").click();
  await p.getByRole("dialog").getByLabel("Expense amount").fill("34");
  await p.getByText("Save changes").click();
  await expect(p.locator(".summary")).toContainText("34,00");
  await p.locator(".days .row").click();
  await p.getByText("Delete expense").click();
  await p.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(p.getByText("No expenses this month").first()).toBeVisible();
});
const stamp = "2026-12-28T10:00:00.000123Z";
const entries = [
  ...[412300, 526000, 351700, 743200, 619000].map((v, i) => [
    "groceries",
    v,
    "Groceries",
    12,
    "",
    i + 7,
  ]),
  ["groceries", 125050, "Weekly groceries", 28, "Пятёрочка"],
  ["cafe", 43000, "Coffee with the team", 28, "С коллегами"],
  ["transport", 21500, "Metro top-up", 27, "Тройка"],
  ["kids", 89900, "School supplies", 27],
  ["health", 312000, "Dentist appointment", 25],
  ["groceries", 56000, "Farmers market", 24, "Магнит"],
  ["cafe", 18700, "Bakery", 22],
];
const expenses = entries.map(
  ([categoryId, amountKopecks, comment, d, tag, m = 12], i) => ({
    categoryId,
    amountKopecks,
    comment,
    id: String(i),
    spentAt:
      "2026-" +
      String(m).padStart(2, "0") +
      "-" +
      d +
      "T" +
      (i === 6 ? "11" : "09") +
      ":00:00Z",
    createdAt: stamp,
    updatedAt: stamp,
    tagIds: tag ? [String(tag)] : [],
  }),
);
const backup = {
  format: "spending-app-expenses",
  schemaVersion: 2,
  currency: "RUB",
  expenses,
  tags: expenses.flatMap((e) => e.tagIds.map((id) => ({ id, name: id }))),
};
const file = (currency: string) => ({
  name: "fixture.json",
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify({ ...backup, currency })),
});
test("restore, totals, categories and currency", async ({
  page: p,
  browserName,
}) => {
  await p.addStyleTag({ content: ":root{--safe:60px;--bottom:34px}" });
  const shot = async (name: string) => {
    if (process.env.CAPTURES && browserName === "chromium") {
      await p.waitForTimeout(230);
      await p.screenshot({ path: "/tmp/spending-" + name + ".png" });
    }
  };
  await tab(p, "Settings");
  await p.locator("[type=file]").setInputFiles(file("RUB"));
  await p.getByText("Merge safely").click();
  await p.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(p.getByText(/Added: 12/)).toBeVisible();
  await expect(p.locator(".toast")).toBeHidden();
  for (const currency of ["RUB", "USD"]) {
    await tab(p, "Add");
    await shot(currency + "01");
    await p.locator(".grid").getByText("Groceries").click();
    await shot(currency + "01b");
    await p.locator(".grid").getByText("Health").click();
    if (currency === "USD") {
      await shot(currency + "01c");
      await p.locator(".caption button").click();
      await shot(currency + "01d");
    }
    await tab(p, "History");
    await expect(p.locator(".summary")).toContainText("6 661,50");
    await shot(currency + "02");
    await p.locator(".days .row").first().click();
    await shot(currency + "02b");
    await p.getByRole("dialog").getByLabel("Cancel").click();
    await tab(p, "Statistics");
    await expect(p.locator(".hero")).toContainText("237,91");
    await expect(p.locator(".chart button")).toHaveCount(6);
    await shot(currency + "03");
    await p.locator(".stats .row").filter({ hasText: "Groceries" }).click();
    await p.locator(".stats").evaluate((e) => (e.scrollTop = e.scrollHeight));
    await expect(p.locator(".operations")).toContainText("Weekly groceries");
    await shot(currency + "03b");
    await p.locator(".stats .row").filter({ hasText: "Groceries" }).click();
    await p.locator(".stats").evaluate((e) => (e.scrollTop = 0));
    await tab(p, "Settings");
    await shot(currency + "04");
    await p
      .locator("[type=file]")
      .setInputFiles(file(currency === "USD" ? "RUB" : "USD"));
    await expect(
      p.getByRole("button", { name: /Merge safely/ }),
    ).toBeDisabled();
    await shot(currency + "04b");
    await p.keyboard.press("Escape");
    await p.getByText("Expense categories").click();
    await shot(currency + "05");
    await p.locator(".manager .row").filter({ hasText: "Groceries" }).click();
    await shot(currency + "06");
    await p.keyboard.press("Escape");
    await expect(p.locator(".manager")).toBeVisible();
    await p.getByLabel("Add category").click();
    await shot(currency + "07");
    await p.getByLabel("#76628D").click();
    await shot(currency + "07b");
    await p.getByLabel("Name", { exact: true }).fill("Pets " + currency);
    await p.getByLabel("pets", { exact: true }).click();
    await p.locator(".sheet footer button").click();
    await expect(
      p.locator(".manager .row").filter({ hasText: "Pets " + currency }),
    ).toBeVisible();
    await p.keyboard.press("Escape");
    if (currency === "RUB") {
      await p.getByText("Base currency").click();
      await p.getByText("USD ($)").click();
      await p.getByText("Apply").click();
      await expect(p.getByText("USD ($)")).toBeVisible();
    }
  }
});
test("language persistence and responsive widths", async ({
  page: p,
  browserName,
}) => {
  for (const [index, code] of ["ru", "en", "de", "es"].entries()) {
    await p.locator("nav button").last().click();
    await p.locator(".settings button.row").first().click();
    await p
      .locator(".choices button")
      .nth(index + 1)
      .click();
    await expect(p.locator("html")).toHaveAttribute("lang", code);
    await p.reload();
    await expect(p.locator("html")).toHaveAttribute("lang", code);
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [430, 932],
      [844, 390],
      [1280, 800],
    ]) {
      await p.setViewportSize({ width, height });
      await expect(p.locator(".grid")).toBeVisible();
      expect(
        await p
          .locator("section:visible main")
          .evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThan(2);
      if (process.env.CAPTURES && code === "ru" && browserName === "chromium")
        await p.screenshot({ path: "/tmp/spending-ru" + width + ".png" });
    }
  }
});
test("filter, change month, select bar, export file", async ({ page: p }) => {
  await tab(p, "Settings");
  await p.locator("[type=file]").setInputFiles(file("RUB"));
  await p.getByText("Replace everything").click();
  await p.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(p.locator("dialog")).toHaveCount(0);
  await tab(p, "History");
  await p.locator(".filters").getByText("Магнит").click();
  await expect(p.locator(".summary")).toContainText("560,00");
  await p.locator(".wheel:visible").getByText("November").click();
  await expect(p.locator(".summary")).toContainText("6 190,00");
  await tab(p, "Statistics");
  await p.locator(".chart button").first().click();
  await expect(p.locator(".legend")).toContainText("4 123,00");
  await expect(p.locator(".hero")).toContainText("6 661,50");
  await tab(p, "Settings");
  await p.getByText("Export expenses").click();
  // Exercise the download fallback even when WebKit supports native file sharing.
  await p.evaluate(() =>
    Object.defineProperty(navigator, "canShare", { value: () => false }),
  );
  const download = p.waitForEvent("download");
  await p.getByRole("dialog").getByText("JSON backup").click();
  const stream = await (await download).createReadStream();
  let text = "";
  for await (const part of stream) text += part.toString();
  expect(JSON.parse(text).expenses).toEqual(expect.arrayContaining(expenses));
});
for (const currency of ["RUB", "USD"])
  test(
    "long history and category grid " + currency,
    async ({ page: p, browserName }) => {
      const extra = Array.from({ length: 36 }, (_, i) => ({
        ...expenses[5],
        id: "extra" + i,
        amountKopecks: 10500 + i * 1200,
        categoryId: i % 2 ? "groceries" : "cafe",
        tagIds: [],
        comment: "",
        spentAt: "2026-12-01T08:" + String(i).padStart(2, "0") + ":00Z",
      }));
      const categories = [
        {
          id: "a",
          name: "Pets",
          icon: "pets",
          colorHex: "#A27B3D",
          archived: false,
        },
        {
          id: "b",
          name: "Streaming",
          icon: "games",
          colorHex: "#617A9C",
          archived: false,
        },
      ];
      const shot = async (name: string) => {
        if (process.env.CAPTURES && browserName === "chromium")
          await p.screenshot({
            path: "/tmp/spending-" + currency + name + ".png",
          });
      };
      await p.addStyleTag({ content: ":root{--safe:60px;--bottom:34px}" });
      await tab(p, "Settings");
      await p.locator("[type=file]").setInputFiles({
        ...file(currency),
        buffer: Buffer.from(
          JSON.stringify({
            ...backup,
            currency,
            categories,
            expenses: [...expenses, ...extra],
          }),
        ),
      });
      await p.getByText("Merge safely").click();
      await p.getByRole("button", { name: "Restore", exact: true }).click();
      await expect(p.locator(".toast")).toBeVisible();
      await expect(p.locator(".toast")).toBeHidden();
      await tab(p, "Add");
      await expect(p.locator(".grid").getByRole("button")).toHaveCount(4);
      await shot("01c");
      await p.locator(".caption button").click();
      await expect(p.locator(".grid").getByRole("button")).toHaveCount(10);
      await shot("01d");
      await tab(p, "History");
      await expect(p.locator(".days .row")).toHaveCount(43);
      await p
        .locator("section:visible main")
        .evaluate((el) => (el.scrollTop = 1150));
      await expect(p.locator(".top")).toBeVisible();
      await shot("02c");
      await tab(p, "Settings");
      await tab(p, "History");
      await expect(p.locator(".top")).toBeVisible();
      await p.locator(".top").click();
      const swipe = p.locator(".swipe").first();
      const touch = (type: string, clientX: number, clientY: number) =>
        swipe.dispatchEvent(type, {
          touches: [{ clientX, clientY, identifier: 1 }],
        });
      const idle = async () => {
        await expect(swipe).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        await expect(swipe.locator(":scope > div")).toHaveCSS(
          "transform",
          "none",
        );
      };
      await idle();
      await touch("touchstart", 260, 350);
      await touch("touchmove", 253, 345);
      await idle();
      await touch("touchmove", 245, 321);
      await idle();
      await touch("touchmove", 120, 320);
      await swipe.dispatchEvent("touchend");
      await idle();
      await expect(p.locator(".days .row")).toHaveCount(43);
      await touch("touchstart", 260, 350);
      await touch("touchmove", 140, 350);
      await expect(swipe).toHaveCSS("background-color", "rgb(168, 68, 59)");
      await swipe.dispatchEvent("touchcancel");
      await idle();
      await expect(p.locator(".days .row")).toHaveCount(43);
      await touch("touchstart", 260, 350);
      await touch("touchmove", 60, 350);
      await swipe.dispatchEvent("touchend");
      await expect(p.locator(".days .row")).toHaveCount(42);
      await p.getByText("Undo").click();
      await expect(p.locator(".days .row")).toHaveCount(43);
      await expect(p.locator(".days .row").first()).toContainText(
        "С коллегами",
      );
    },
  );
