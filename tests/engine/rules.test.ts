import assert from "node:assert/strict";
import { test } from "node:test";
import { STATES, need, onSite } from "../../src/engine/index.ts";
import type { StateId } from "../../src/engine/index.ts";

const noon = { nap: false, slot: 48, open: 28, close: 72, inCenter: 80 };
const ask = (state: StateId, kids: Record<string, number>, m: Partial<typeof noon> & { own?: number } = {}) => need(state, Object.entries(kids).map(([band, count]) => ({ band, count })), { ...noon, ...m });
const staff = (state: StateId, kids: Record<string, number>, m = {}) => ask(state, kids, m).staff;

// Written from the official texts, not from the tables in the code.
const table: Record<StateId, [string, number][]> = {
  FL: [["0", 4], ["1", 6], ["2", 11], ["3", 15], ["4", 20], ["5", 25]],
  VA: [["0", 4], ["16", 5], ["2", 8], ["3", 10], ["s", 18], ["9", 20]],
  IA: [["0", 4], ["18", 4], ["2", 7], ["3", 10], ["4", 12], ["5", 15], ["10", 20]],
};
for (const state of ["FL", "VA", "IA"] as const) test(`${state}: each age, at the limit and one over`, () => {
  assert.deepEqual(STATES[state].bands.map((b) => b.id), table[state].map((x) => x[0]));
  for (const [band, n] of table[state]) assert.deepEqual([1, n, n + 1, 2 * n, 2 * n + 1].map((k) => staff(state, { [band]: k })), [1, 1, 2, 2, 3], `${state} ${band}`);
});

test("Florida: mixed ages", () => {
  assert.equal(staff("FL", { 0: 1, 4: 7 }), 2, "one baby makes it 1 to 4 for all");
  assert.equal(staff("FL", { 1: 1, 3: 11 }), 2, "one child aged 1 makes it 1 to 6 for all");
  assert.equal(staff("FL", { 2: 5, 3: 10 }), 1, "mostly 3s: 1 to 15");
  assert.equal(staff("FL", { 2: 8, 3: 7 }), 2, "mostly 2s: 1 to 11");
  assert.equal(staff("FL", { 2: 6, 3: 6 }), 2, "a tie takes the stricter");
});
test("Florida: nap time", () => {
  const n = ask("FL", { 2: 22 }, { nap: true });
  assert.deepEqual([n.staff, n.building], [1, 2]);
  assert.equal(staff("FL", { 1: 1, 2: 10 }, { nap: true }), 2, "not with a child under 24 months");
});
test("Virginia: the youngest sets the ratio and the size, and rest time has its own table", () => {
  assert.equal(staff("VA", { 2: 1, 3: 9 }), 2);
  assert.equal(ask("VA", { 2: 1, 3: 9 }).groupMax, 24);
  assert.equal(ask("VA", { 3: 9 }, { slot: 28 }).groupMax, null, "first hour of a long day");
  assert.equal(ask("VA", { 3: 9 }, { slot: 28, close: 50 }).groupMax, 30, "a day of under 6 hours has no such hour");
  assert.deepEqual([["16", 10], ["16", 11], ["2", 16], ["2", 17], ["3", 20], ["3", 21]].map(([b, n]) => staff("VA", { [b]: n as number }, { nap: true })), [1, 2, 1, 2, 1, 2]);
  assert.equal(staff("VA", { 0: 5 }, { nap: true }), 2, "babies keep 1 to 4");
  assert.equal(staff("VA", { s: 19 }, { nap: true }), 2, "school age has no rest table");
  assert.equal(onSite("VA", 30, 3, true).staff, 4);
  assert.equal(onSite("VA", 1, 1, false).staff, 2);
});
test("Iowa: mixed ages", () => {
  assert.equal(staff("IA", { 4: 3, 5: 12 }), 1, "majority 5 and up");
  assert.equal(staff("IA", { 4: 8, 5: 7 }), 2, "majority 4");
  assert.equal(staff("IA", { 4: 5, 5: 5, 10: 4 }), 2, "no majority: the youngest");
  assert.equal(staff("IA", { 3: 11, 4: 1 }), 1, "3s and 4s: 1 to 12");
  assert.equal(staff("IA", { 18: 1, 2: 7 }), 2, "18 months to 3 years: 1 to 7");
  assert.equal(staff("IA", { 18: 3, 2: 4 }), 1);
  const odd = ask("IA", { 0: 1, 3: 4 });
  assert.equal(odd.staff, 2); assert.match(odd.ask!, /consultant/);
  assert.equal(ask("IA", { 0: 2, 18: 2 }).ask, undefined);
});
test("Iowa: nap time, the ends of the day, and two on the premises", () => {
  assert.deepEqual([ask("IA", { 3: 20 }, { nap: true })].map((n) => [n.staff, n.building])[0], [1, 2]);
  assert.equal(staff("IA", { 18: 1, 2: 13 }, { nap: true }), 2);
  assert.equal(staff("IA", { 0: 4, 3: 4 }, { slot: 28, inCenter: 8 }), 1);
  assert.equal(staff("IA", { 0: 5, 3: 3 }, { slot: 28, inCenter: 8 }), 2, "no more than 4 under 2");
  assert.equal(staff("IA", { 0: 4, 3: 4 }, { slot: 40, inCenter: 8 }), 2, "only in the first and last two hours");
  assert.equal(staff("IA", { 0: 4, 3: 4 }, { slot: 28, inCenter: 9 }), 2, "only with 8 children in the center");
  assert.deepEqual([onSite("IA", 8, 1, false).staff, onSite("IA", 9, 1, false).staff], [1, 2]);
});
test("a center's own limit can only make it stricter", () => {
  assert.equal(staff("FL", { 3: 15 }, { own: 10 }), 2);
  assert.equal(staff("FL", { 3: 15 }, { own: 99 }), 1);
});
test("every rule used has a text and a source with a link", () => {
  for (const s of Object.values(STATES)) for (const l of s.lines) assert.ok(s.sources.find((x) => x.id === l.source)?.url.startsWith("https://"), l.id);
  assert.throws(() => need("FL", [{ band: "16", count: 1 }], noon), /no age group/);
});
