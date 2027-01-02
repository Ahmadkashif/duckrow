import assert from "node:assert/strict";
import { test } from "node:test";
import { act, check, firstDay, fixes, needs, shortMinutes, shortsOf, STATES, type Center, type Kids, type Staff, type StateId } from "../../src/engine/index.ts";

const adult = (i: number, from: number, to: number): Staff => ({ id: `s${i}`, name: `Adult ${i}`, home: "a", rooms: [], lead: true, reserve: false, from, to, breaks: [] });
/** One room from 8 AM to 5 PM with more than enough adults. The center is open from 7 to 6. */
const day = (kids: [string, number][], more: Partial<Center["rooms"][0]> = {}, state: StateId = "VA", hours = [28, 72]): Center => ({
  state, open: hours[0], close: hours[1], breaksInside: false,
  rooms: [{ id: "a", name: "Foxes", nap: null, kids: kids.map(([band, count]): Kids => ({ band, count, from: 32, to: 68 })), ...more }],
  staff: Array.from({ length: 12 }, (_, i) => adult(i, hours[0], hours[1])),
});
const tooLarge = (c: Center) => shortsOf(firstDay(c)).filter((s) => s.kind === "group").map(({ from, to, room, why }) => ({ from, to, room, why }));

test("40 three-year-olds with four adults are not a covered room in Virginia", () => {
  const c = { ...day([["3", 40]]), staff: [0, 1, 2, 3].map((i) => adult(i, 32, 68)) }, d = firstDay(c);
  assert.deepEqual(tooLarge(c), [{ from: 32, to: 68, room: "a", why: "has 40 children, and the largest group allowed is 30" }]);
  assert.equal(shortMinutes(shortsOf(d)), 0); // there are enough adults: more of them would not help
  assert.deepEqual(fixes(d.center, d.plan), []);
});

test("every age group in every state: at the limit, one below and one above", () => {
  const limits = Object.values(STATES).flatMap((s) => s.bands.map((b) => [s.id, b.id, b.groupMax] as const));
  assert.deepEqual(limits.filter((x) => x[2]), [["VA", "0", 12], ["VA", "16", 15], ["VA", "2", 24], ["VA", "3", 30]]);
  for (const [state, band, max] of limits) {
    for (const n of max ? [max - 1, max] : [60]) assert.deepEqual(tooLarge(day([[band, n]], {}, state)), [], `${state} ${band} ${n}`);
    if (max) assert.equal(tooLarge(day([[band, max + 1]], {}, state)).length, 1, `${state} ${band} ${max + 1}`);
  }
  for (const [band, n] of [["2", 32], ["16", 20], ["0", 16]] as const) assert.equal(tooLarge(day([[band, n]])).length, 1, band);
});

test("the youngest child sets the limit of a mixed group, and of two groups put together", () => {
  assert.match(tooLarge(day([["2", 1], ["3", 24]]))[0].why, /25 children.* 24$/);
  assert.deepEqual(tooLarge(day([["2", 1], ["3", 23]])), []);
  const c = day([["3", 20]]);
  c.rooms.push({ id: "b", name: "Bears", nap: null, kids: [{ band: "3", count: 15, from: 32, to: 68 }] });
  const d = act(firstDay(c), { do: "join", room: "b", into: "a", from: 0, start: 40, end: 44 });
  assert.deepEqual(shortsOf(d).filter((s) => s.kind === "group").map((s) => [s.room, s.from, s.to]), [["a", 40, 44]]);
});

test("children who come and go make one line with the largest number", () => {
  const c = day([]);
  c.rooms[0].kids = [{ band: "3", count: 31, from: 36, to: 60 }, { band: "3", count: 4, from: 40, to: 50 }];
  assert.deepEqual(tooLarge(c), [{ from: 36, to: 60, room: "a", why: "has up to 35 children, and the largest group allowed is 30" }]);
});

test("the limit is off at rest time, but not for a group with a child under 16 months, whose rest the rule does not describe", () => {
  const nap = { from: 50, to: 58 };
  assert.deepEqual(tooLarge(day([["3", 40]], { nap })).map((s) => [s.from, s.to]), [[32, 50], [58, 68]]);
  assert.deepEqual(tooLarge(day([["0", 13]], { nap })).map((s) => [s.from, s.to]), [[32, 68]]);
});

test("the limit is off in the first and the last hour of a day longer than six hours only", () => {
  const all = (hours: number[]) => { const c = day([["3", 40]], {}, "VA", hours); c.rooms[0].kids[0] = { ...c.rooms[0].kids[0], from: hours[0], to: hours[1] }; return tooLarge(c).map((s) => [s.from, s.to]); };
  assert.deepEqual(all([32, 57]), [[36, 53]]);
  assert.deepEqual(all([32, 56]), [[32, 56]]); // six hours exactly
});

test("outdoors, a meal, a trip and a special activity take the limit away while the director says so, and no longer", () => {
  for (const reason of ["outdoors", "meal", "trip", "special"] as const) {
    const d = act(firstDay(day([["3", 40]])), { do: "larger", room: "a", from: 0, start: 40, end: 44, reason });
    assert.deepEqual(shortsOf(d).filter((s) => s.kind === "group").map((s) => [s.from, s.to]), [[32, 40], [44, 68]], reason);
    assert.equal(needs(d.center)[41].rooms.get("a")!.staff, 4); // the ratio stays
    const back = act(d, { do: "larger", room: "a", from: 0, start: 40, end: 44, reason: null });
    assert.deepEqual(check(back.center, back.plan).shorts.filter((s) => s.kind === "group").map((s) => [s.from, s.to]), [[32, 68]]);
  }
  assert.throws(() => act(firstDay(day([["3", 40]], {}, "FL")), { do: "larger", room: "a", from: 0, start: 40, end: 44, reason: "meal" }), /no limit/);
  const line = STATES.VA.lines.find((l) => l.id === "size")!.text;
  for (const word of [/rest/, /outdoors/, /meals and snacks/, /trips/, /special group activities/, /first and last hour/]) assert.match(line, word);
});
