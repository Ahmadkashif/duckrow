import { db } from "../server/db.ts";
import { sendMail } from "../server/email.ts";
import { Oops } from "../server/errors.ts";
import { makeShare } from "../server/share.ts";
import type { Workspace } from "../server/workspace.ts";
import { act, BadAction, blocks, firstDay, shortMinutes, shortsOf, show, STATES, type Action, type Block, type Day } from "../engine/index.ts";
import { needCenter, readCenter, readPeople, readRooms } from "./center.ts";
import { addDays, type Approval, clockAt, type DayView, LARGER, messageFor, placeName, usualDay, whoChanged, weekdayOf } from "./shapes.ts";

type Ws = Pick<Workspace, "id" | "name" | "data">;
type DayRow = { id: string; date: string; version: number; state: string };
type StepRow = { id: string; version: number; label: string; by_name: string; state: string | null; undone: number; created_at: string };
export type ApprovalRow = { id: string; date: string; number: number; by_name: string; reason: string; short_minutes: number; state: string; created_at: string };

const toApproval = (a: ApprovalRow): Approval => ({ id: a.id, number: a.number, by: a.by_name, at: a.created_at, reason: a.reason, short: a.short_minutes });
export const lastApproval = (ws: Pick<Ws, "data">, date: string) => ws.data.list<ApprovalRow>("approval", { where: { date }, order: "number", desc: true, limit: 1 })[0];

/** The center's date and slot now, and the day a director wants to see first: today until closing time, then the next one. */
export function nowAt(ws: Pick<Ws, "name" | "data">) {
  const c = needCenter(ws), now = clockAt(c.tz);
  let first = now.slot >= c.close ? addDays(now.date, 1) : now.date;
  for (let k = 0; k < 21; k++) {
    const [row] = ws.data.list<DayRow>("day", { where: { date: first } });
    if (![0, 6].includes(weekdayOf(first)) && !(row && (JSON.parse(row.state) as Day).closed)) break;
    first = addDays(first, 1);
  }
  return { ...now, first };
}

const kept = new Map<string, Day>();
/** The usual week's plan for a weekday, worked out once for each set of facts. */
function usualPlan(ws: Pick<Ws, "name" | "data">, weekday: number): Day {
  const center = usualDay(needCenter(ws), readRooms(ws), readPeople(ws), weekday), key = JSON.stringify(center);
  let day = kept.get(key);
  if (!day) {
    day = firstDay(center);
    if (kept.size > 200) kept.delete(kept.keys().next().value!);
    kept.set(key, day);
  }
  return day;
}

export function readDay(ws: Pick<Ws, "name" | "data">, date: string): DayView {
  const weekday = weekdayOf(date);
  if (weekday === 0 || weekday === 6) throw new Oops(400, "Duckrow plans Monday to Friday.");
  const now = nowAt(ws);
  const [row] = ws.data.list<DayRow>("day", { where: { date } });
  const [last, prior] = ws.data.list<ApprovalRow>("approval", { where: { date }, order: "number", desc: true, limit: 2 });
  const steps = row ? ws.data.list<StepRow>("day_step", { where: { day_id: row.id }, order: "version", desc: true, limit: 60 }) : [];
  const day = row ? JSON.parse(row.state) as Day : usualPlan(ws, weekday);
  return {
    date, version: row?.version ?? 0, day, approved: last ? toApproval(last) : null, same: !!last && last.state === JSON.stringify(day),
    tell: last ? whoChanged(prior ? JSON.parse(prior.state) : null, JSON.parse(last.state)) : [],
    undo: steps.find((s) => !s.undone && s.state)?.label ?? null,
    steps: steps.map((s) => ({ label: s.label, by: s.by_name, at: s.created_at, undone: !!s.undone })),
    now: date === now.date ? now.slot : null, past: date < now.date,
  };
}

const nameOf = (d: Day, id: string) => d.center.staff.find((s) => s.id === id)?.name ?? "Someone";
const roomOf = (d: Day, id: string) => (id === "break" ? "on a break" : id === "free" ? "free" : `in ${d.center.rooms.find((r) => r.id === id)?.name ?? "a room"}`);
export function labelOf(d: Day, a: Action): string {
  const span = (x: { start: number; end: number }) => `${show(x.start)} to ${show(x.end)}`;
  switch (a.do) {
    case "plan": return "Planned the breaks and covers again";
    case "out": { const s = d.center.staff.find((x) => x.id === a.staff); return s && a.from > s.from ? `${s.name} left at ${show(a.from)}` : `${nameOf(d, a.staff)} called out`; }
    case "hours": return `${nameOf(d, a.staff)} works ${span(a)}`;
    case "kids": return `Changed the children in ${roomOf(d, a.room).slice(3)}`;
    case "nap": return `Changed nap time in ${roomOf(d, a.room).slice(3)}`;
    case "join": return `${roomOf(d, a.room).slice(3)} joins ${roomOf(d, a.into).slice(3)}, ${span(a)}`;
    case "apart": return `${roomOf(d, a.room).slice(3)} is back in its own room`;
    case "larger": return `${roomOf(d, a.room).slice(3)}, ${span(a)}: ${a.reason ? LARGER[a.reason].toLowerCase() : "the limit on the group counts again"}`;
    case "extra": return `${a.name} comes in, ${span(a)}`;
    case "put": return `Put ${nameOf(d, a.staff)} ${roomOf(d, a.at)}, ${span(a)}`;
    case "close": return "Closed the center for the day";
    case "release": return `Let the planner place ${nameOf(d, a.staff)}`;
  }
}

function open(ws: Workspace, date: string, base: number): { v: DayView; from: number } {
  const v = readDay(ws, date);
  if (v.past) throw new Oops(409, "That day is over. Its record can't be changed.");
  if (date > addDays(clockAt(needCenter(ws).tz).date, 60)) throw new Oops(400, "You can plan up to 60 days ahead.");
  if (v.version !== base) throw new Oops(409, "Somebody else changed this day a moment ago. Here is the newest plan. Please look, then make your change again.", "changed");
  return { v, from: v.now ?? 0 };
}
function store(ws: Workspace, v: DayView, next: Day, step: { label: string; state: string | null }) {
  const state = JSON.stringify(next);
  const [row] = ws.data.list<DayRow>("day", { where: { date: v.date } });
  const id = row ? row.id : ws.data.insert<DayRow>("day", { date: v.date, version: 1, state }).id;
  if (row) ws.data.update("day", id, { version: v.version + 1, state });
  ws.data.insert("day_step", { day_id: id, version: v.version + 1, label: step.label, by_name: ws.userName, state: step.state });
  // Undo goes back 20 steps. Older ones keep their label only.
  db().prepare("update day_step set state = null where day_id = ? and workspace_id = ? and version <= ?").run(id, ws.id, v.version - 20);
  ws.record("day.changed", `${v.date}: ${step.label}`);
}

export function changeDay(ws: Workspace, date: string, base: number, a: Action): DayView {
  return db().transaction(() => {
    const { v, from } = open(ws, date, base);
    // What is over stays as it was. A change may be written down up to an hour late.
    const action = { ...a, from: v.now === null ? a.from : Math.max(a.from, from - 4) };
    if (action.do === "kids" && !action.kids.every((k) => STATES[v.day.center.state].bands.some((b) => b.id === k.band))) throw new Oops(400, "Choose an age group from the list.");
    if (action.do === "extra" && v.day.center.staff.length >= 50) throw new Oops(400, "A day can have up to 50 staff.");
    let next: Day;
    try { next = act(v.day, action); } catch (e) { if (e instanceof BadAction) throw new Oops(400, e.message); throw e; }
    store(ws, v, next, { label: labelOf(v.day, action), state: JSON.stringify(v.day) });
    return readDay(ws, date);
  })();
}

export function undoDay(ws: Workspace, date: string, base: number): DayView {
  return db().transaction(() => {
    const { v } = open(ws, date, base);
    const [row] = ws.data.list<DayRow>("day", { where: { date } });
    const last = row && ws.data.list<StepRow>("day_step", { where: { day_id: row.id }, order: "version", desc: true }).find((s) => !s.undone && s.state);
    if (!last) throw new Oops(409, "There is nothing to undo.");
    ws.data.update("day_step", last.id, { undone: 1 });
    ws.data.update("day", row.id, { version: v.version + 1, state: last.state });
    ws.record("day.undone", `${date}: ${last.label}`);
    return readDay(ws, date);
  })();
}

/** Forgets the changes of a day, so that it follows the usual week again. */
export function resetDay(ws: Workspace, date: string, base: number): DayView {
  return db().transaction(() => {
    const { v } = open(ws, date, base);
    if (v.now !== null && v.now > v.day.center.open) throw new Oops(409, "This day has begun, so it can't start again from the usual week.");
    store(ws, v, usualPlan(ws, weekdayOf(date)), { label: "Started again from the usual week", state: JSON.stringify(v.day) });
    return readDay(ws, date);
  })();
}

export async function approveDay(ws: Workspace, date: string, base: number, reason: string, email: boolean): Promise<DayView> {
  const { v, before } = db().transaction(() => {
    const { v } = open(ws, date, base);
    if (!v.day.closed && !v.day.center.rooms.some((r) => r.kids.length)) throw new Oops(400, "There are no children on this day, so there is nothing to approve.");
    const short = shortsOf(v.day, v.now ?? 0);
    const problem = short.length > 0 || v.day.plan.missed.length > 0;
    if (problem && !reason) throw new Oops(400, "This plan still has a problem. Write down why you approve it, or fix it first.", "needs_reason");
    const last = lastApproval(ws, date), state = JSON.stringify(v.day);
    if (last?.state === state) throw new Oops(409, "This plan is approved already.");
    ws.data.insert("approval", { date, number: (last?.number ?? 0) + 1, by_name: ws.userName, reason: problem ? reason : "", short_minutes: shortMinutes(short), state });
    // Keep the day as it is now, so that a later change to the usual week does not touch it.
    if (!v.version) store(ws, v, v.day, { label: "Kept the plan", state: null });
    ws.record("day.approved", `${date}, plan ${(last?.number ?? 0) + 1}`, undefined, problem ? reason : undefined);
    return { v, before: last ? JSON.parse(last.state) as Day : null };
  })();
  if (email && !ws.sample) {
    const people = readPeople(ws).filter((p) => p.email);
    for (const id of whoChanged(before, v.day)) {
      const p = people.find((x) => x.id === id);
      if (p) await sendMail({ to: p.email, subject: `Your day at ${ws.name}, ${date}`, text: `${messageFor(ws.name, date, v.day, id)}\n\nYour own page: ${makeShare(ws, "staff", id, { days: 120 }).url}` });
    }
  }
  return readDay(ws, date);
}

export type StaffRow = { id: string; name: string };
export type StaffDay = { date: string; closed: boolean; approvedAt: string; blocks: (Block & { name: string; with: string[] })[] };
/** What one member of staff sees by link: their own approved days, from today on. Nobody else's hours, and no phone numbers. */
export function staffDays(data: Ws["data"], centerName: string, id: string): { days: StaffDay[]; today: string; now: number } {
  const c = readCenter({ name: centerName, data });
  if (!c) return { days: [], today: "", now: 0 };
  const now = clockAt(c.tz), days: StaffDay[] = [];
  for (let k = 0, date = now.date; k < 14; k++, date = addDays(date, 1)) {
    const a = lastApproval({ data }, date);
    if (!a) continue;
    const d = JSON.parse(a.state) as Day;
    if (!d.center.staff.some((s) => s.id === id)) continue;
    days.push({ date, closed: !!d.closed, approvedAt: a.created_at, blocks: blocks(d.plan, id).map((b) => ({ ...b, name: placeName(d, b.at), with: b.at === "break" || b.at === "free" ? [] : d.center.staff.filter((s) => s.id !== id && d.plan.place[s.id]?.slice(b.from, b.to).includes(b.at)).map((s) => s.name.split(" ")[0]) })) });
  }
  return { days, today: now.date, now: now.slot };
}
