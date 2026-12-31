import assert from "node:assert/strict";
import { test } from "node:test";
import { expect, headcount, minutes, readSignIns, readStaff, show } from "../../src/engine/index.ts";

test("times as people write them", () => {
  assert.deepEqual(["7", "7:30", "7.30am", "0730", "3p", "15:00", "12", "12am", "3:30 PM"].map((s) => minutes(s)), [420, 450, 450, 450, 900, 900, 720, 0, 930]);
  assert.deepEqual([minutes("5", 480), minutes("3:30", 420), minutes("9", 1080), minutes("25"), minutes("noon")], [1020, 930, 1260, null, null]);
  assert.deepEqual([show(32), show(48), show(53), show(62, "24")], ["8:00 AM", "12:00 PM", "1:15 PM", "15:30"]);
});
const rooms = [{ id: "a", name: "Ladybugs" }, { id: "b", name: "Otters" }];
test("a staff list in any order", () => {
  const { staff, skipped } = readStaff(`Name, Room, Shift
Ana Ruiz, Ladybugs, lead, 7-3:30
Bo Chen	Otters	9:00	5:30 pm
Cy Park; assistant; Otters room; 7:30am to 1pm; Mon-Wed
Flo Adams, floater, 10 - 6, Tue, Thu
Dana Fox (director), 8-5
Gus, 7-3, Pandas
Ivy, Otters
, 7-3`, rooms);
  assert.deepEqual(staff.map((s) => [s.name, s.room, s.from, s.to, s.lead, s.reserve, s.days]), [
    ["Ana Ruiz", "a", 28, 62, true, false, null], ["Bo Chen", "b", 36, 70, true, false, null], ["Cy Park", "b", 30, 52, false, false, [1, 2, 3]],
    ["Flo Adams", null, 40, 72, true, false, [2, 4]], ["Dana Fox", null, 32, 68, true, true, null],
  ]);
  assert.deepEqual(skipped.map((s) => [s.line, s.why]), [[7, 'There is no room called "Pandas"'], [8, "No start and end time was found"], [9, "No name was found"]]);
});
test("a sign-in export becomes the children to expect, and names are not kept", () => {
  const csv = `Child,Classroom,Date,Time In,Time Out
"Doe, Sam",Otters,12/07/2026,8:02 AM,5:01 PM
"Roe, Max",Otters,12/07/2026,8:31 AM,3:10 PM
"Doe, Sam",Otters,12/14/2026,7:55 AM,4:30 PM
"Poe, Lee",Otters,2026-12-14,9:00 AM,
"Doe, Sam",Otters,12/08/2026,2026-12-08 08:00,2026-12-08 16:00`;
  const r = readSignIns(csv);
  assert.equal(r.problem, null);
  assert.equal(r.signIns.length, 4);
  assert.deepEqual(r.skipped.map((s) => s.line), [5]);
  assert.doesNotMatch(JSON.stringify(r), /Doe|Poe|Sam|Lee/);
  const kids = expect(r.signIns, "Otters", 1);
  assert.deepEqual([31, 32, 34, 60, 61, 67, 69].map((t) => headcount(kids, t)), [1, 1, 2, 2, 1, 1, 0]);
  assert.match(readSignIns("a,b,c\n1,2,3").problem!, /room, date, in, out/);
});

test("a staff list from a spreadsheet, with hours in one cell and several things in another", () => {
  const { staff, skipped } = readStaff("Name\tShift\tRoom\nTanya Webb\t7:00-3:30\tAcorns\nLuis Ortega\t9 - 5:30\tAcorns assistant\nSam Pike\t8:30-5\tfloater\nMei Tran 7am-3pm Pond Mon-Wed\nCy Park (assistant)\t7-3\tPond", [{ id: "a", name: "Acorns" }, { id: "p", name: "Pond" }]);
  assert.deepEqual(skipped, []);
  assert.deepEqual(staff.map((s) => [s.name, s.from, s.to, s.room, s.lead, s.days]), [
    ["Tanya Webb", 28, 62, "a", true, null], ["Luis Ortega", 36, 70, "a", false, null], ["Sam Pike", 34, 68, null, true, null],
    ["Mei Tran", 28, 60, "p", true, [1, 2, 3]], ["Cy Park", 28, 60, "p", false, null],
  ]);
});
