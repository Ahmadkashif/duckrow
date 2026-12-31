import { strFromU8 } from "fflate";
import { expect, test } from "vitest";
import { STATES } from "@/engine";
import { staffDays } from "@/product/days";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { approvedDay, center, day, setUp, teacher } from "./center";
import { join, signUp } from "./helpers";

const lunches = (v: { day: { plan: { place: Record<string, (string | null)[]> } } }) => Object.values(v.day.plan.place).map((p) => p.filter((x) => x === "break").length);

test("a day is planned from the usual week, and nothing is stored by looking", async () => {
  const p = await signUp();
  await setUp(p);
  const { view } = await p.ok("GET", `/api/days?date=${day()}`);
  expect(lunches(view)).toEqual([2, 2, 2]);
  expect([view.version, view.approved, view.undo, view.past]).toEqual([0, null, null, false]);
  expect(db().prepare("select count(*) n from day where workspace_id = ?").get(p.ws)).toEqual({ n: 0 });
  expect((await p.get("/api/days?date=2030-01-05")).status).toBe(400); // a Saturday
});

test("a call-out plans the day again, shows the gap, can be undone, and an old screen can't overwrite it", async () => {
  const p = await signUp();
  const { ana, a } = await setUp(p), date = day();
  const out = { date, base: 0, ask: "change", action: { do: "out", staff: ana.id, from: 28 } };
  const { view } = await p.ok("POST", "/api/days", out);
  expect(view.steps[0]).toMatchObject({ label: "Ana Ruiz called out", undone: false });
  expect(view.day.plan.place[ana.id]).toBeUndefined();
  const again = await p.post("/api/days", out);
  expect([again.status, (await again.json()).code]).toEqual([409, "changed"]);
  const refused = await p.post("/api/days", { date, base: 1, ask: "approve" });
  expect([refused.status, (await refused.json()).code]).toEqual([400, "needs_reason"]);
  const { view: ok } = await p.ok("POST", "/api/days", { date, base: 1, ask: "approve", reason: "I cover lunch myself" });
  expect(ok.approved).toMatchObject({ number: 1, reason: "I cover lunch myself" });
  expect(ok.day.plan.missed).toHaveLength(2); // two people, two rooms: nobody can cover lunch
  const { view: back } = await p.ok("POST", "/api/days", { date, base: ok.version, ask: "undo" });
  expect([back.same, back.undo, lunches(back)]).toEqual([false, null, [2, 2, 2]]);
  expect(back.day.center.rooms[0].id).toBe(a.id);
});

test("a move by hand is kept when the rest is planned again", async () => {
  const p = await signUp();
  const { bo, flo, b } = await setUp(p), date = day();
  let { view } = await p.ok("POST", "/api/days", { date, base: 0, ask: "change", action: { do: "put", staff: bo.id, at: "break", from: 28, start: 46, end: 48 } });
  ({ view } = await p.ok("POST", "/api/days", { date, base: view.version, ask: "change", action: { do: "plan", from: 28 } }));
  expect(view.day.plan.place[bo.id].slice(46, 48)).toEqual(["break", "break"]);
  expect(view.day.plan.place[bo.id].filter((x: string) => x === "break")).toHaveLength(2);
  expect(view.day.plan.place[flo.id].slice(46, 48)).toEqual([b.id, b.id]);
  const bad = await p.post("/api/days", { date, base: view.version, ask: "change", action: { do: "put", staff: bo.id, at: "nowhere", from: 28, start: 40, end: 44 } });
  expect(bad.status).toBe(400);
});

test("an approved plan stays as it was when the usual week changes, and only changed people get an email", async () => {
  const p = await signUp();
  const { date, flo, ana, view } = await approvedDay(p);
  await p.ok("DELETE", `/api/staff/${ana.id}`);
  expect((await p.ok("GET", `/api/days?date=${date}`)).view.day).toEqual(view.day);
  const mails = () => (db().prepare("select count(*) n from outbox where to_address = 'flo@example.com'").get() as { n: number }).n;
  const first = mails();
  await p.ok("POST", "/api/days", { date: day(1), base: 0, ask: "approve", email: true, reason: "one person short" });
  expect(mails()).toBe(first + 1);
  const { days } = staffDays(scoped(p.ws), "Alpha", flo.id);
  expect(days.map((d) => d.date)).toEqual([date, day(1)]);
  expect(JSON.stringify(days)).not.toMatch(/Ruiz|Chen/); // first names only
});

test("the past, the far future and other states are refused in plain words", async () => {
  const p = await signUp();
  await setUp(p);
  expect(await (await p.post("/api/days", { date: "2026-01-06", base: 0, ask: "approve" })).json()).toMatchObject({ error: "That day is over. Its record can't be changed." });
  expect((await p.post("/api/days", { date: day(140), base: 0, ask: "approve" })).status).toBe(400);
  const q = await signUp();
  expect(await (await q.call("PUT", "/api/center", { ...center, state: "TX" })).json()).toMatchObject({ error: expect.stringContaining("can't plan for other states") });
  expect((await q.get(`/api/days?date=${day()}`)).status).toBe(409);
});

test("rooms and staff are checked", async () => {
  const p = await signUp(), other = await signUp();
  const { a } = await setUp(p), theirs = await setUp(other);
  const say = async (r: Response) => (await r.json()).error;
  expect(await say(await p.post("/api/rooms", { name: "turtles" }))).toBe("There is already a room called turtles.");
  expect(await say(await p.post("/api/rooms", { name: "Owls", usual: [{ band: "16", count: 2, from: 32, to: 40, days: [1] }] }))).toContain("no such age group");
  expect((await p.post("/api/staff", { staff: [teacher("Zed", { home: theirs.a.id })] })).status).toBe(404);
  expect((await p.post("/api/staff", { staff: [teacher("Zed"), teacher("Ana Ruiz")] })).status).toBe(409);
  expect((await p.ok("GET", "/api/staff")).staff).toHaveLength(3); // all or nothing
  await p.ok("DELETE", `/api/rooms/${a.id}`);
  expect((await p.ok("GET", "/api/staff")).staff[0].home).toBeNull();
  expect(await say(await p.call("PUT", "/api/center", { ...center, state: "IA", tz: "America/Chicago" }))).toContain("The state can't change");
});

test("the day downloads as PDF and as two spreadsheets, for members of this center only", async () => {
  const p = await signUp(), other = await signUp();
  const { date } = await approvedDay(p);
  await setUp(other);
  const { id } = db().prepare("select id from approval where workspace_id = ?").get(p.ws) as { id: string };
  const read = async (q: string, who = p) => new Uint8Array(await (await who.get(`/api/sheet?${q}`)).arrayBuffer());
  expect(strFromU8((await read(`as=pdf&approval=${id}`)).slice(0, 5))).toBe("%PDF-");
  expect(strFromU8(await read(`as=csv&date=${date}`))).toContain(`${date},Ana Ruiz,8:00 AM,`);
  const proof = strFromU8(await read(`as=proof&approval=${id}`));
  expect(proof).toContain(`${date},12:45 PM,Foxes,14,`);
  expect(proof).toContain(STATES.FL.sources[1].name);
  expect((await other.get(`/api/sheet?as=pdf&approval=${id}`)).status).toBe(404);
  const mate = await join(p);
  expect((await mate.get(`/api/sheet?as=csv&approval=${id}`)).status).toBe(200);
});

test("a holiday can be closed, approved and opened again", async () => {
  const p = await signUp();
  const { ana } = await setUp(p), date = day();
  let { view } = await p.ok("POST", "/api/days", { date, base: 0, ask: "change", action: { do: "close", from: 0 } });
  expect(view.day.closed).toBe(true);
  expect((await p.post("/api/days", { date, base: view.version, ask: "change", action: { do: "out", staff: ana.id, from: 28 } })).status).toBe(400);
  ({ view } = await p.ok("POST", "/api/days", { date, base: view.version, ask: "approve" }));
  expect([view.same, view.tell.length]).toEqual([true, 3]);
  expect(staffDays(scoped(p.ws), "Alpha", ana.id).days).toMatchObject([{ date, closed: true, blocks: [] }]);
  ({ view } = await p.ok("POST", "/api/days", { date, base: view.version, ask: "reset" }));
  expect([view.day.closed, lunches(view)]).toEqual([undefined, [2, 2, 2]]);
});
