import { chromium } from "playwright";
import assert from "node:assert/strict";
import { compatible, groups } from "./src/utils/bloodCompatibility.js";
import { km } from "./src/utils/distance.js";
assert.deepEqual(
  groups.map((g) => compatible(g).length),
  [4, 2, 4, 2, 8, 4, 2, 1],
);
groups.forEach((g) => assert.equal(compatible(g)[0], g));
assert(Math.abs(km([0, 0], [0, 1]) - 111.195) < 0.01);
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
});
const ctx = await browser.newContext({
  baseURL: process.env.BASE_URL || "http://localhost:5173",
});
const errors = [];
ctx.on("page", (p) => {
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  p.setDefaultTimeout(30000);
});
await ctx.route(/overpass-api|tile.openstreetmap/, (r) => r.abort());
const a = await ctx.newPage(),
  b = await ctx.newPage();
const click = (p, t) => p.getByText(t, { exact: true }).first().click();
try {
  await a.goto("/");
  await click(a, "Explore as Patient");
  await a.getByRole("button",{name:"O+",exact:true}).click();
  await click(a, "Find Available Blood");
  await a.getByText("Rainbow Blood Centre Guntur").waitFor();
  await a
    .getByText(/Data sourced from e-RaktKosh/)
    .first()
    .waitFor();

  const searchResponse = a.waitForResponse(
    (r) =>
      r.url().includes("/api/blood-banks?district=Guntur") &&
      r.status() === 200,
  );
  await click(a, "Find Available Blood");
  const body = await (await searchResponse).json();
  assert.equal(body.liveIds.length, 0);
  assert.equal(ctx.pages().length, 2);
  assert.equal(new URL(a.url()).pathname, "/find-blood");
  await a
    .getByText(/Current availability unknown/)
    .first()
    .waitFor();
  await a.locator('a[href^="tel:"]').first().waitFor();
  await a.locator(".leaflet-container").waitFor();
  await a.getByLabel("City", { exact: true }).selectOption("Tenali");
  await a
    .getByText("District Hospital Blood Center Tenali", { exact: true })
    .waitFor();
  await a.getByLabel("City", { exact: true }).selectOption("Guntur");
  await a.getByText("Rainbow Blood Centre Guntur").waitFor();
  await a.route("**/api/blood-banks*", (r) => r.abort(), { times: 1 });
  await click(a, "Refresh reports");
  await a.getByText(/Server unavailable/).waitFor();
  const retry = a.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      r.url().includes("/api/blood-banks") &&
      r.ok(),
  );
  await click(a, "Retry");
  await retry;
  await a.getByText(/Server unavailable/).waitFor({ state: "hidden" });
  await a.getByLabel("Only reports").check();
  await a
    .getByText(/Previously reported units: [1-9]/)
    .first()
    .waitFor();
  await a.getByLabel("Only reports").uncheck();
  await a.getByLabel("Blood component").selectOption("Platelets");
  await a
    .getByText(/No report for this selection/)
    .first()
    .waitFor();
  await a.getByLabel("District").selectOption("NTR");
  await a
    .getByText("Vijayasri Blood Centre Vijayawada", { exact: true })
    .waitFor();
  await a.getByLabel("District").selectOption("Guntur");
  await a.getByText("Rainbow Blood Centre Guntur").waitFor();
  await a.getByText(/Unable to find blood/).click();
  await a
    .getByText(/Donor 1 ·/)
    .first()
    .waitFor();
  await click(a, "Create emergency request");
  async function send() {
    await click(a, "Send emergency request");
    assert(await a.locator("input:invalid").count());
    await a.locator("input[type=checkbox]").check();
    await click(a, "Send emergency request");
    await a.locator("h1").filter({ hasText: "Request created" }).waitFor();
  }
  await send();
  await b.goto("/");
  await click(b, "Explore as Donor");
  await click(b, "Accept");
  for (let i = 0; i < 4; i++)
    await b
      .locator("select")
      .nth(i)
      .selectOption(i < 2 ? "No" : "Yes");
  await b.locator("input[type=checkbox]").check();
  await click(b, "Confirm acceptance");
  await a.getByText("Call donor").waitFor();
  await a.locator("input[type=checkbox]").check();
  await click(a, "Mark fulfilled");
  await b.getByText(/Requester reported/).waitFor();
  await a.goto("/request-blood");
  await send();
  await click(b, "Decline");
  await a.getByText("1 responses · 0 accepted").waitFor();
  await click(a, "Cancel request");
  await a.getByText("Request cancelled").waitFor();
  await click(b, "Reset demo data");
  await b.waitForURL("**/");
  await b.goto("/donate");
  await click(b, "Save profile");
  await b.waitForURL("**/donor/dashboard");
  await a.setViewportSize({ width: 375, height: 812 });
  for (const s of [
    "",
    "find-blood",
    "blood-banks",
    "request-blood",
    "about",
    "login",
    "forgot-password",
    "register",
    "donate",
    "donor/dashboard",
    "inbox",
  ]) {
    await a.goto("/" + s);
    await a.locator("main,.hero").first().waitFor();
    assert(
      await a.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      s + " overflow",
    );
  }
  await a.goto("/blood-banks");
  await a.getByLabel("State").selectOption("Telangana");
  await a.getByText("Central Blood Centre").waitFor();
  assert.equal(await a.getByText(/Data sourced from e-RaktKosh/).count(), 0);
  await click(a, "Use my location");
  await a.getByText(/Location unavailable/).waitFor();

  await ctx.grantPermissions(["geolocation"]);
  await ctx.setGeolocation({ latitude: 16.31, longitude: 80.44 });
  await click(a, "Use my location");
  await a
    .getByText(/Current location.*16.310/)
    .first()
    .waitFor();
  await a.getByLabel("City", { exact: true }).selectOption("Vijayawada");
  await a
    .getByText("Vijayasri Blood Centre Vijayawada", { exact: true })
    .waitFor();
  assert.equal(
    await a.getByLabel("District", { exact: true }).inputValue(),
    "NTR",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Two-tab demo, validation, mobile routes, fallback, denial and math passed",
  );
} catch (e) {
  console.log(
    errors,
    (await a.locator("body").innerText()).slice(0, 700),
    (await b.locator("body").innerText()).slice(0, 400),
  );
  throw e;
} finally {
  await browser.close();
}
