import assert from "node:assert/strict";
import { test } from "node:test";
import { readStaff } from "../../src/engine/index.ts";

const rooms = [{ id: "t", name: "Turtles" }, { id: "o", name: "Otters" }];
const one = (line: string) => { const r = readStaff(line, rooms); return r.staff.length ? r.staff[0] : r.skipped[0]?.why ?? null; };
const days = (words: string) => { const r = one(`Bo Sample, 8:00 to 5:00, Turtles, lead, ${words}`); return r && typeof r === "object" ? r.days : r; };

test("a day off is a day off", () => {
  for (const w of ["off Friday", "no Fridays", "not Fri", "Friday off", "Fridays off", "every day except Fri", "all week but Friday", "Mon-Fri except Friday", "doesn't work Fridays", "never on Friday"]) assert.deepEqual(days(w), [1, 2, 3, 4], w);
  assert.deepEqual([days("not Mon"), days("every day except Wed"), days("off Mon and Fri"), days("off Mon to Wed"), days("Mon-Fri, off Wed")], [[2, 3, 4, 5], [1, 2, 4, 5], [2, 3, 4], [4, 5], [1, 2, 4, 5]]);
  // Two readings are possible, so the director is asked.
  for (const w of ["off Mon, Fri", "Mon, Tue, off Fri", "Mon Tue off", "off Mon-Fri"]) assert.equal(typeof days(w), "string", w);
});

test("days as people write them", () => {
  for (const [w, want] of [["M W F", [1, 3, 5]], ["MWF", [1, 3, 5]], ["M/W/F", [1, 3, 5]], ["T Th", [2, 4]], ["TTh", [2, 4]], ["M-F", [1, 2, 3, 4, 5]], ["M-Th", [1, 2, 3, 4]], ["Mon-Wed", [1, 2, 3]], ["Tues and Thurs", [2, 4]], ["Monday through Thursday", [1, 2, 3, 4]], ["Fridays only", [5]], ["only Fri", [5]], ["weekdays", null], ["every day", null], ["Mon, Wed", [1, 3]], ["Tue, Thu, Fri", [2, 4, 5]]] as const) assert.deepEqual(days(w), want, w);
  for (const w of ["Mon-Sat", "Sundays", "every other Friday", "Fri-Mon", "T-F or so"]) assert.equal(typeof days(w), "string", w);
});

test("a person whose line holds words we do not know stays out, with the words shown", () => {
  for (const w of ["on leave until May", "sick", "maternity leave", "in training", "not Otters", "no lead", "not a lead", "on call", "starts March 1", "M W until June", "only mornings", "out", "4 days", "vacation Mon-Wed", "temp"]) {
    const why = days(w);
    assert.equal(typeof why, "string", w);
    assert.ok((why as string).includes(w.split(" ").at(-1)!), `${w}: ${why}`);
  }
  for (const line of ["Gus Sample on leave, 8-5, Turtles", "Gus Sample (on leave), 8-5, Turtles", "Gus Sample off Friday 8-5 Turtles", "Ana, 7-11 and 1-5, Turtles", "Ana, 7-11, 1-5, Turtles", "Ana\t7:00\t11:00\t1:00\t5:00\tTurtles", "Ana, 8-5, Turtles, Otters", "Ana, 8-5, Turtles or Otters"]) assert.equal(typeof one(line), "string", line);
  assert.match(one("Gus Sample, 8:10 to 5:00, Turtles, on leave until May") as string, /on leave until May/);
});

test("staff times are rounded inward, and the typed time is kept", () => {
  for (const [line, from, to, typed] of [["8:10 to 5:00", 33, 68, [490, 1020]], ["7:00 to 3:16", 28, 61, [420, 916]], ["8:00 to 5:00", 32, 68, [480, 1020]], ["8:14-3:31", 33, 62, [494, 931]], ["8:01\t4:59", 33, 67, [481, 1019]]] as const) {
    const s = readStaff(line.includes("\t") ? `Gus\t${line}\tTurtles` : `Gus, ${line}, Turtles`, rooms).staff[0];
    assert.deepEqual([s.from, s.to, s.typed], [from, to, typed], line);
  }
  assert.match(one("Gus, 8:05 to 8:20, Turtles") as string, /quarter/);
});

test("words that say nothing about the plan do no harm", () => {
  for (const line of ["Ana Ruiz, 8-5, Turtles room, lead teacher", "Ana Ruiz, 8-5, in the Turtles classroom, teacher", "Ana Ruiz, 8:00 AM to 5:00 PM, Turtles, full time", "Ana Ruiz, works 8 to 5 in Turtles"]) assert.equal(typeof one(line), "object", `${line}: ${one(line)}`);
});
