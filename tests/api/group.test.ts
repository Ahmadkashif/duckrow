import { strFromU8 } from "fflate";
import { expect, test } from "vitest";
import { center, day, teacher } from "./center";
import { signUp } from "./helpers";

test("a group over Virginia's limit needs a reason, and is in the spreadsheet; outdoors it does not count", async () => {
  const p = await signUp(), date = day(), all = [1, 2, 3, 4, 5];
  await p.ok("PUT", "/api/center", { ...center, state: "VA", lunch: { ...center.lunch, slots: 0 } });
  const room = (await p.ok("POST", "/api/rooms", { name: "Foxes", usual: [{ band: "3", count: 40, from: 32, to: 68, days: all }] })).room;
  await p.ok("POST", "/api/staff", { staff: ["Ana", "Bo", "Cy", "Di", "Flo"].map((n) => teacher(n, { home: room.id })) });
  const refused = await p.post("/api/days", { date, base: 0, ask: "approve" });
  expect([refused.status, (await refused.json()).code]).toEqual([400, "needs_reason"]);
  const proof = strFromU8(new Uint8Array(await (await p.get(`/api/sheet?as=proof&date=${date}`)).arrayBuffer()));
  expect(proof).toContain("Largest group,Children over the limit,Short");
  expect(proof).toMatch(/10:00 AM,Foxes,40,\d,4,10,30,10,0,/);
  const change = (base: number, more: object) => p.post("/api/days", { date, base, ask: "change", action: { do: "larger", room: room.id, from: 0, start: 32, end: 68, ...more } });
  expect((await change(0, { reason: "naptime" })).status).toBe(400);
  const { view } = await (await change(0, { reason: "outdoors" })).json();
  expect(view.steps[0].label).toBe("Foxes, 8:00 AM to 5:00 PM: outdoors");
  expect((await p.ok("POST", "/api/days", { date, base: view.version, ask: "approve" })).view.approved.reason).toBe("");
});
