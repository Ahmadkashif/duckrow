// Takes the pictures on the website, in docs/screenshots and for sharing, from a running server.
// Usage: npm run build && npm start, then: node scripts/pictures.ts
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import sharp from "sharp";

const base = process.env.APP_URL ?? "http://127.0.0.1:5215";
mkdirSync("public/shots", { recursive: true });
mkdirSync("docs/screenshots", { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
const phone = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
const laptop = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
const shot = async (page: Page, name: string, site: string | null, full = false) => {
  if (full) await page.evaluate(async () => { for (const i of document.images) i.loading = "eager"; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
  await page.waitForTimeout(600);
  const png = await page.screenshot({ fullPage: full, path: `docs/screenshots/${name}.png` });
  if (site) await sharp(png).resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 82 }).toFile(`public/shots/${site}.webp`);
};
const sample = async (page: Page) => { await page.goto(base); await page.getByRole("button", { name: "Open the sample center" }).click(); await page.waitForURL("**/app"); };
/** A weekday a few days ahead, so that the pictures do not depend on the hour. */
const ahead = () => { const d = new Date(Date.now() + 3 * 86400_000); while ([0, 1, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const date = ahead();

const l = await laptop.newPage();
await l.goto(base); await shot(l, "home-laptop", null, true);
await l.getByRole("button", { name: "Ana", exact: true }).click(); await shot(l, "home-out-laptop", null);
await l.getByRole("button", { name: "Plan the day again" }).click(); await shot(l, "home-again-laptop", null);
await sample(l); await l.goto(`${base}/app?date=${date}`); await shot(l, "day-laptop", "day"); await shot(l, "day-laptop-full", null, true);
await l.goto(`${base}/app/rooms`); await shot(l, "rooms-laptop", "rooms"); await shot(l, "rooms-laptop-full", null, true);
await l.goto(`${base}/app/staff`); await shot(l, "staff-laptop", null, true);
await l.goto(`${base}/app?date=${date}`); await l.getByRole("button", { name: "Approve plan" }).click(); await l.getByRole("dialog").getByRole("button", { name: "Approve plan" }).click();
await l.getByRole("heading", { name: /^Tell/ }).waitFor(); await shot(l, "approved-laptop", null, true); await l.getByRole("heading", { name: /^Tell/ }).scrollIntoViewIfNeeded(); await shot(l, "approve-laptop", "approve");
const pdf = await l.request.get(`${base}/api/sheet?as=pdf&date=${date}`);
(await import("node:fs")).writeFileSync("docs/screenshots/day-sheet.pdf", await pdf.body());
await l.goto(`${base}/app/staff`); await l.getByText("Flo Adams", { exact: true }).click();
await l.locator("li", { hasText: "Flo Adams" }).getByRole("button", { name: "Make a link" }).click();
const link = await l.locator("li", { hasText: "Flo Adams" }).locator("code").innerText();
const p = await phone.newPage(); await p.setViewportSize({ width: 390, height: 760 }); await p.goto(link); await shot(p, "staff-link-phone", "staff"); await p.setViewportSize({ width: 360, height: 740 });
await l.goto(`${base}/app?date=${date}`); await l.getByRole("button", { name: "Someone is out" }).click(); await shot(l, "who-laptop", null); await l.getByRole("dialog").getByRole("button", { name: /Marcus Reid/ }).click();
await l.locator(".fixes").waitFor({ timeout: 30_000 }); await shot(l, "out-laptop", "out"); await shot(l, "out-laptop-full", null, true);
await l.getByRole("button", { name: "Otters", exact: true }).click(); await shot(l, "room-panel-laptop", null);
for (const [path, name] of [["app/record", "record"], ["app/history", "history"], ["app/center", "center"], ["pricing", "pricing"], ["how-it-works", "how"], ["method", "method"], ["help", "help"], ["sign-up", "sign-up"]]) { await l.goto(`${base}/${path}`); await shot(l, `${name}-laptop`, null, true); }

await p.goto(base); await shot(p, "home-phone", null, true); await shot(p, "home-phone-first", null);
await sample(p); await p.goto(`${base}/app?date=${date}`); await shot(p, "day-phone", null, true); await shot(p, "day-phone-first", null);
await p.getByRole("button", { name: "Someone is out" }).click(); await shot(p, "who-phone", null);
await p.goto(`${base}/how-it-works`); await shot(p, "how-phone", null, true);
const share = await (await browser.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
await share.goto(base); await share.waitForTimeout(500); await share.screenshot({ path: "public/share.png" });
for (const size of [192, 512]) await sharp("brand/favicon.svg", { density: 600 }).resize(size).png().toFile(`public/icon-${size}.png`);
await browser.close();
