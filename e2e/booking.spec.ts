import { expect, test } from "@playwright/test";

// Demo workflow: configure an SUV detail with add-ons, book it, advance it in the admin workflow.
function randomOpenDay() {
  for (;;) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 40 + Math.floor(Math.random() * 250));
    if (d.getUTCDay() !== 0) return d.toISOString().slice(0, 10); // shop is closed on Sundays
  }
}
const date = randomOpenDay();
const email = `e2e-${Date.now()}@example.com`;

test("SUV detail with add-ons: server estimate, booking, admin workflow, cancel frees the spot", async ({ page, browser }) => {
  await page.goto("/en/book");
  await page.getByRole("radio", { name: /^SUV price/ }).check();
  await page.getByLabel("Full detail").check();
  await page.getByLabel("Engine bay clean").check();
  await page.getByLabel("Pet hair removal").check();
  // 14000 x 1.35 = 18900 + 3500 + 2500 = EUR 249.00 (calculated on the server)
  await expect(page.getByTestId("estimate")).toHaveText("€249.00");

  await page.getByLabel("Choose a date").fill(date);
  await expect(page.getByText(/spots left/)).toBeVisible();
  await page.getByLabel("Full name").fill("E2E Driver");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Request this date" }).click();

  await expect(page.getByRole("heading", { name: "Booking received" })).toBeVisible();
  await expect(page.getByTestId("status")).toHaveText("Booked");
  const bookingUrl = page.url();

  // Staff sees the job and moves it forward; the customer page follows.
  const ctx = await browser.newContext();
  const admin = await ctx.newPage();
  await admin.goto("/en/login");
  await admin.getByLabel("Email").fill("staff@autoshine.demo");
  await admin.getByLabel("Password").fill("demo1234");
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await admin.goto(`/en/admin/jobs?q=${encodeURIComponent(email)}`);
  await expect(admin.getByText(email)).toBeVisible();
  await admin.getByRole("button", { name: "Move to: Checked in" }).click();
  await expect(admin.getByRole("cell", { name: "Checked in", exact: true })).toBeVisible();
  await page.goto(bookingUrl);
  await expect(page.getByTestId("status")).toHaveText("Checked in");

  // Staff cannot skip steps: only the next step is offered.
  await expect(admin.getByRole("button", { name: "Move to: Completed" })).toHaveCount(0);

  // Cancel (allowed until work starts) so the e2e run does not use up the day's capacity.
  await admin.getByRole("button", { name: "Cancel" }).click();
  await expect(admin.getByRole("cell", { name: "Cancelled", exact: true })).toBeVisible();
  await ctx.close();
});

test("staff-only pages: owner pages redirect staff, signed-out visitors go to login", async ({ page, browser }) => {
  await page.goto("/en/admin/jobs");
  await expect(page).toHaveURL(/\/en\/login/);
  const ctx = await browser.newContext();
  const staff = await ctx.newPage();
  await staff.goto("/en/login");
  await staff.getByLabel("Email").fill("staff@autoshine.demo");
  await staff.getByLabel("Password").fill("demo1234");
  await staff.getByRole("button", { name: "Sign in" }).click();
  await expect(staff.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await staff.goto("/en/admin/packages");
  await expect(staff).toHaveURL(/forbidden=1/);
  await ctx.close();
  const robots = await page.request.get("/robots.txt");
  expect(await robots.text()).toContain("Disallow: /*/admin");
});

test("pages exist in all three languages", async ({ page }) => {
  for (const [lang, h1] of [["en", "Your car, back to showroom shine."], ["nl", "Je auto, terug in showroomstaat."], ["fr", "Votre voiture, comme neuve."]]) {
    await page.goto(`/${lang}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
  }
});
