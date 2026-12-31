// Compares the planner with the simple way on made-up center days. Usage: node scripts/study.ts
import { writeFileSync } from "node:fs";
import { check, plan, shortMinutes, type Center, type Plan } from "../src/engine/index.ts";
import { calledOut, madeUp } from "../src/engine/made-up.ts";
import { simplePlan } from "../src/engine/simple.ts";

const DAYS = 300;
const row = () => ({ daysShort: 0, minutesShort: 0, breaksMissed: 0, moves: 0 });
const add = (r: ReturnType<typeof row>, c: Center, p: Plan) => {
  const m = shortMinutes(check(c, p).shorts);
  r.minutesShort += m; r.breaksMissed += p.missed.length;
  if (m || p.missed.length) r.daysShort++;
  for (const places of Object.values(p.place)) { let last: string | null = null; for (const x of places) { if (!x || x === "break" || x === "free") continue; if (last && x !== last) r.moves++; last = x; } }
};
const out = { days: DAYS, usual: { simple: row(), ours: row() }, calledOut: { simple: row(), ours: row(), couldNotBeCovered: 0 }, slowestMs: 0 };
for (let seed = 1; seed <= DAYS; seed++) {
  const day = madeUp(seed), less = calledOut(day, seed);
  const timed = (c: Center) => { const t = performance.now(), p = plan(c); out.slowestMs = Math.max(out.slowestMs, Math.round(performance.now() - t)); return p; };
  add(out.usual.simple, day, simplePlan(day)); add(out.usual.ours, day, timed(day));
  add(out.calledOut.simple, less, simplePlan(less)); add(out.calledOut.ours, less, timed(less));
  // Short even if nobody took a break: no plan can cover that day with these people.
  const none = { ...less, staff: less.staff.map((s) => ({ ...s, breaks: [] })) };
  if (shortMinutes(check(none, plan(none)).shorts)) out.calledOut.couldNotBeCovered++;
}
writeFileSync("src/engine/study.json", `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify(out, null, 2));
