import { expect, test, type Page } from "@playwright/test";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, quietLink, signIn, signUp } from "./helpers";

// Each run has its own address, so the sign-up limit does not stop the tests.
let n = 0;
test.beforeEach(async ({ context }, info) => { await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.${info.project.name === "phone" ? 2 : 1}.${info.workerIndex % 250}.${++n}` }); });

/** A Tuesday to Thursday next week, so that the tests do not depend on the hour. */
function ahead() { const d = new Date(Date.now() + 7 * 86400_000); while (![2, 3, 4].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
const verdict = (page: Page) => page.locator("#verdict");
const COVERED = "Every room is covered, and everyone gets a break";

async function go(page: Page, name: string) { await openMenu(page); await page.locator("header").getByRole("link", { name, exact: true }).click(); }

async function addRoom(page: Page, name: string, count: number, age: string) {
  const add = page.locator("section", { has: page.getByRole("heading", { name: "Add a room" }) });
  await add.getByLabel("Room name").fill(name);
  await add.getByRole("spinbutton", { name: "Children" }).fill(String(count));
  await add.getByRole("combobox", { name: "Age" }).selectOption({ label: age });
  await add.getByRole("button", { name: "Add room" }).click();
  await expect(page.locator(".room-cards").getByRole("heading", { name })).toBeVisible();
}
async function setUp(page: Page) {
  await page.getByLabel("Name of the center").fill("Corner Care");
  await page.getByRole("combobox", { name: "State" }).selectOption({ label: "Florida" });
  await page.getByRole("button", { name: "Save and add rooms" }).click();
  await page.waitForURL("**/app/rooms");
  await addRoom(page, "Turtles", 6, "1 year");
  await addRoom(page, "Foxes", 14, "3 years");
  await go(page, "Staff");
  await page.getByLabel(/Paste your staff list/).fill("Ana Ruiz, 8:00 to 5:00, Turtles, lead\nBo Chen, 8:00 to 5:00, Foxes, lead\nFlo Adams, 9:00 to 5:00, floater\nhello there");
  await page.getByRole("button", { name: "Read the list" }).click();
  await expect(page.getByText('"hello there"')).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Add 3 people" }).click();
  await expect(page.locator(".people > li")).toHaveCount(3);
  await expect(page.getByLabel(/Paste your staff list/)).toHaveValue("hello there");
}

test("set up a center, see the day, lose a teacher, fix it, approve it and tell the staff", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await signUp(page);
  await checkPage(page);
  await setUp(page);

  const date = ahead();
  await page.goto(`/app?date=${date}`);
  await expect(verdict(page)).toHaveText(COVERED);
  await checkPage(page);

  // The rule behind a number, with its source.
  await page.getByRole("button", { name: "Turtles", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Section 402.305(4), Florida Statutes" })).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Close", exact: true }).click();

  // Bo calls out. The gap is shown, a person comes in, and the day is whole again.
  await page.getByRole("button", { name: "Someone is out" }).click();
  await checkPage(page);
  await page.getByRole("dialog").getByRole("button", { name: /Bo Chen/ }).click();
  await expect(verdict(page)).toHaveText(/Short of staff|can't be fitted in/);
  await expect(page.getByRole("heading", { name: "Bo Chen called out" })).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Add a person for this day" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Joan Mercer");
  await page.getByRole("dialog").getByRole("combobox", { name: "From" }).selectOption({ label: "8:00 AM" });
  await page.getByRole("dialog").getByRole("combobox", { name: "Until" }).selectOption({ label: "5:00 PM" });
  await page.getByRole("dialog").getByLabel("May lead a group").check();
  await page.getByRole("button", { name: "Add and plan again" }).click();
  await expect(verdict(page)).toHaveText(COVERED);

  // Undo, look, and put the same change back by hand.
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(verdict(page)).not.toHaveText(COVERED);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(verdict(page)).toHaveText(COVERED);

  await page.getByRole("button", { name: "Approve plan" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Approve plan" }).click();
  await expect(page.getByRole("heading", { name: "Tell 3 people" })).toBeVisible();
  await expect(page.getByText(/^Approved by Owner/)).toBeVisible();
  await checkPage(page);
  const got = page.waitForEvent("download");
  await page.getByRole("link", { name: "Each person's day (CSV)" }).click();
  expect((await got).suggestedFilename()).toMatch(/\.csv$/);
  const pdf = await page.request.get(`/api/sheet?as=pdf&date=${date}`);
  expect([pdf.status(), (await pdf.body()).subarray(0, 5).toString()]).toEqual([200, "%PDF-"]);

  // Flo reads the approved day by link, without an account, and says so.
  await go(page, "Staff");
  const flo = page.locator(".people > li", { hasText: "Flo Adams" });
  await flo.locator("summary").click();
  await flo.getByRole("button", { name: "Make a link" }).click();
  const link = await flo.locator("code").innerText();
  const other = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const theirs = await other.newPage();
  await theirs.goto(link); await quietLink(theirs.request, link);
  await expect(theirs.getByRole("heading", { name: "Flo Adams" })).toBeVisible();
  await expect(theirs.getByText("Ruiz")).toHaveCount(0);
  await checkPage(theirs);
  const seen = theirs.getByRole("button", { name: "I have seen this" });
  await seen.click();
  await expect(seen).toHaveCount(0);
  await flo.getByRole("button", { name: "Switch off" }).click();
  await expect(flo.getByRole("button", { name: "Make a link" })).toBeVisible();
  expect((await theirs.goto(link))!.status()).toBe(404);
  await other.close();

  await go(page, "Approved plans");
  await expect(page.locator(".record li")).toHaveCount(1);
  await checkPage(page);
  await go(page, "History");
  await expect(page.getByText(/Approved a day/)).toBeVisible();
  await checkPage(page);
  expect(errors).toEqual([]);
});

test("a plan that is short asks for a reason, and a holiday can be closed", async ({ page }) => {
  await signUp(page);
  await setUp(page);
  await page.goto(`/app?date=${ahead()}`);
  for (const who of ["Bo Chen", "Flo Adams"]) {
    await page.getByRole("button", { name: "Someone is out" }).click();
    await page.getByRole("dialog").getByRole("button", { name: new RegExp(who) }).click();
    await expect(page.getByRole("heading", { name: `${who} called out` })).toBeVisible();
  }
  await expect(page.getByText(/Foxes needs 1 more adult/).first()).toBeVisible();
  await page.getByRole("button", { name: "Approve plan" }).click();
  await checkPage(page);
  await page.getByLabel("Why do you approve it as it is?").fill("The director covers Foxes");
  await page.getByRole("dialog").getByRole("button", { name: "Approve plan" }).click();
  await expect(page.getByText(/Reason given: The director covers Foxes/)).toBeVisible();
  await page.getByRole("button", { name: "Close the center this day" }).click();
  await expect(verdict(page)).toHaveText("The center is closed this day");
  await checkPage(page);
  await page.getByRole("button", { name: "Open again with the usual week" }).click();
  await expect(verdict(page)).toHaveText(COVERED);
});

test("a group that is too large in Virginia is not covered, and doubtful staff lines stay out", async ({ page }) => {
  await signUp(page);
  await page.getByLabel("Name of the center").fill("Hill Street Care");
  await page.getByRole("combobox", { name: "State" }).selectOption({ label: "Virginia" });
  await page.getByRole("button", { name: "Save and add rooms" }).click();
  await page.waitForURL("**/app/rooms");
  await addRoom(page, "Foxes", 40, "3 years to school age");
  await go(page, "Staff");
  await page.getByLabel(/Paste your staff list/).fill([...["Ana", "Bo", "Cy", "Di", "Flo"].map((n) => `${n} Sample, 7:00 to 6:00, Foxes, lead`), "Hal Sample, 8:10 to 5:00, Foxes, off Friday", "Gus Sample, 8:10 to 5:00, Foxes, on leave until May"].join("\n"));
  await page.getByRole("button", { name: "Read the list" }).click();
  await expect(page.getByText('"on leave until May" was not understood')).toBeVisible();
  await expect(page.locator(".read li", { hasText: "Hal Sample" })).toContainText("8:10 AM to 5:00 PM (planned 8:15 AM to 5:00 PM), Mon, Tue, Wed, Thu");
  await checkPage(page);
  await page.getByRole("button", { name: "Add 6 people" }).click();
  await expect(page.locator(".people > li")).toHaveCount(6);
  await expect(page.locator(".people > li", { hasText: "Gus" })).toHaveCount(0);

  await page.goto(`/app?date=${ahead()}`);
  await expect(verdict(page)).toHaveText("A group is too large");
  await expect(page.getByText(/Foxes has 40 children, and the largest group allowed is 30/).first()).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Open Foxes" }).click();
  const room = page.getByRole("dialog");
  await room.getByRole("combobox", { name: "The group is" }).selectOption({ label: "Meal or snack" });
  await checkPage(page);
  await room.getByRole("button", { name: "Save this time" }).click();
  await expect(page.getByRole("heading", { name: /Foxes, .*: meal or snack/ })).toBeVisible();
  await expect(verdict(page)).toHaveText("A group is too large");
  await page.getByRole("button", { name: "Approve plan" }).click();
  await expect(page.getByLabel("Why do you approve it as it is?")).toBeVisible();
});

test("sign-in times fill the usual week, without names", async ({ page }) => {
  await signUp(page);
  await setUp(page);
  await go(page, "Rooms");
  const day = ahead();
  await page.getByLabel("Or paste the lines").fill(`Child,Room,Date,In,Out\n${["Kit Vale", "Lou Marsh", "Max Hale"].map((c) => `${c},Turtles,${day},8:00 AM,4:00 PM`).join("\n")}`);
  await page.getByRole("button", { name: "Read the lines" }).click();
  await expect(page.getByRole("heading", { name: "3 stays read" })).toBeVisible();
  await checkPage(page);
  let sent = "";
  page.on("request", (r) => { sent += r.postData() ?? ""; });
  await page.getByRole("button", { name: "Fill in the usual week" }).click();
  await expect(page.getByText("The usual week of 1 room was filled in.")).toBeVisible();
  expect(sent).toContain('"count":3');
  expect(sent).not.toMatch(/Vale|Marsh|Hale/);
});

test("invite a colleague, reset the password, export and delete", async ({ page, browser }) => {
  const email = await signUp(page);
  await setUp(page);
  const guest = newEmail("guest");
  await page.goto("/app/settings");
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest");
  await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await expect(verdict(theirs)).toBeVisible();
  await theirs.goto("/app/settings");
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await other.close();

  await page.goto("/app");
  await openMenu(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/:\d+\/$/);
  await page.goto("/forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  await expect(verdict(page)).toBeVisible();
  await page.goto("/app/settings");
  const zip = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download everything" }).click();
  expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
});

test("play with the picture on the home page, then open the sample", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ana", exact: true }).click();
  await expect(page.getByText(/Ducklings is short from/)).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Plan the day again" }).click();
  await expect(page.getByText(/is short from/)).toHaveCount(0);
  await page.getByRole("button", { name: "Open the sample center" }).first().click();
  await page.waitForURL("**/app");
  await expect(page.getByText("This is a made-up center.")).toBeVisible();
  for (const path of ["/app", "/app/rooms", "/app/staff", "/app/record", "/app/center"]) { await page.goto(path); await checkPage(page); }
  expect(await page.goto("/app/record").then(() => page.locator(".record li").count())).toBeGreaterThan(8);
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  for (const path of ["/", "/how-it-works", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page", "/s/AAAAAAAAAAAAAAAAAAAAAA"]) { await page.goto(path); await checkPage(page); }
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Visitor");
  await page.getByLabel("Email").fill("visitor@example.com");
  await page.getByLabel("Message").fill("A question");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/Your message/).first()).toBeVisible();
  await signUp(page);
  for (const path of ["/app/center", "/app/history", "/app/settings", "/app/account"]) { await page.goto(path); await checkPage(page); }
});
