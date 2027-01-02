import { changes, type Change } from "./fix.ts";
import { check, plan } from "./plan.ts";
import { STATES } from "./rules.ts";
import type { Center, Fixed, Kids, Larger, Plan, Short, Span, Staff } from "./types.ts";

/** One day at the center: the facts, what a person decided, and the plan. */
export type Day = { center: Center; fixed: Fixed[]; plan: Plan; hours: Record<string, Span>; closed?: true };
export type Action =
  | { do: "plan"; from: number }
  | { do: "out"; staff: string; from: number }
  | { do: "hours"; staff: string; from: number; start: number; end: number }
  | { do: "kids"; room: string; from: number; kids: Kids[] }
  | { do: "join"; room: string; into: string; from: number; start: number; end: number }
  | { do: "apart"; room: string; from: number }
  | { do: "nap"; room: string; from: number; nap: Span | null }
  | { do: "larger"; room: string; from: number; start: number; end: number; reason: Larger | null }
  | { do: "extra"; name: string; id: string; lead: boolean; from: number; start: number; end: number }
  | { do: "put"; staff: string; at: string; from: number; start: number; end: number }
  | { do: "release"; staff: string; from: number }
  | { do: "close"; from: number };

export class BadAction extends Error {}
const bad = (text: string): never => { throw new BadAction(text); };

export function firstDay(center: Center): Day {
  return { center, fixed: [], plan: plan(center), hours: Object.fromEntries(center.staff.map((s) => [s.id, { from: s.from, to: s.to }])) };
}
const replan = (d: Day, from: number): Day => ({ ...d, plan: plan(d.center, { from, before: d.plan, fixed: d.fixed }) });

/** One change to the day. Facts are changed first, then breaks and covers are planned again from `from` on.
 *  Moving a person by hand changes only that person: the rest is checked, not planned. */
export function act(d: Day, a: Action): Day {
  const c = d.center;
  if (d.closed) bad("The center is closed this day. Open it again first.");
  const person = (id: string) => c.staff.find((s) => s.id === id) ?? bad("That person is not on this day.");
  const room = (id: string) => c.rooms.find((r) => r.id === id) ?? bad("That room is not on this day.");
  const staff = (id: string, change: Partial<Staff>): Center => ({ ...c, staff: c.staff.map((s) => (s.id === id ? { ...s, ...change } : s)) });
  const span = (x: { start: number; end: number }) => { if (x.end <= x.start) bad("The end must be after the start."); };
  switch (a.do) {
    case "plan": return replan(d, a.from);
    case "out": {
      const s = person(a.staff);
      if (s.to <= s.from) bad(`${s.name} is already out.`);
      if (a.from >= s.to) bad(`${s.name} has already gone home by then.`);
      return replan({ ...d, center: staff(s.id, { to: Math.max(s.from, a.from) }), fixed: d.fixed.filter((f) => f.staff !== s.id || f.from < a.from) }, a.from);
    }
    case "hours": {
      const s = person(a.staff);
      span(a);
      const breaks = s.breaks.length ? fitBreaks(s.breaks, a.start, a.end) : s.breaks;
      return replan({ ...d, center: staff(s.id, { from: a.start, to: a.end, breaks }) }, a.from);
    }
    case "kids": room(a.room); return replan({ ...d, center: { ...c, rooms: c.rooms.map((r) => (r.id === a.room ? { ...r, kids: a.kids } : r)) } }, a.from);
    case "nap": room(a.room); if (a.nap && a.nap.to <= a.nap.from) bad("The end must be after the start."); return replan({ ...d, center: { ...c, rooms: c.rooms.map((r) => (r.id === a.room ? { ...r, nap: a.nap } : r)) } }, a.from);
    case "join": {
      room(a.room); room(a.into); span(a);
      if (a.room === a.into) bad("Choose another room to join.");
      return replan({ ...d, center: { ...c, rooms: c.rooms.map((r) => (r.id === a.room ? { ...r, joins: [...(r.joins ?? []).filter((j) => j.to <= a.start || j.from >= a.end), { from: a.start, to: a.end, room: a.into }] } : r)) } }, a.from);
    }
    case "apart": room(a.room); return replan({ ...d, center: { ...c, rooms: c.rooms.map((r) => (r.id === a.room ? { ...r, joins: (r.joins ?? []).flatMap((j) => (j.from >= a.from ? [] : [{ ...j, to: Math.min(j.to, a.from) }])) } : r)) } }, a.from);
    // Only the check changes, so nobody is planned again. Without a reason the limit counts again.
    case "larger": {
      room(a.room); span(a);
      if (!STATES[c.state].bands.some((b) => b.groupMax)) bad("There is no limit on the size of a group in the rules for this state.");
      const cut = (x: { from: number; to: number; reason: Larger }) => [{ ...x, to: a.start }, { ...x, from: a.end }].filter((y) => y.to > y.from);
      const rooms = c.rooms.map((r) => (r.id === a.room ? { ...r, larger: [...(r.larger ?? []).flatMap((x) => (x.to <= a.start || x.from >= a.end ? [x] : cut(x))), ...(a.reason ? [{ from: a.start, to: a.end, reason: a.reason }] : [])].sort((x, y) => x.from - y.from) } : r));
      return { ...d, center: { ...c, rooms } };
    }
    case "extra": {
      span(a);
      if (c.staff.some((s) => s.id === a.id)) bad("That person is already on this day.");
      return replan({ ...d, center: { ...c, staff: [...c.staff, { id: a.id, name: a.name, home: null, rooms: [], lead: a.lead, reserve: false, from: a.start, to: a.end, breaks: [] }] } }, a.from);
    }
    case "put": {
      const s = person(a.staff);
      span(a);
      if (a.at !== "break" && a.at !== "free") room(a.at);
      const from = Math.max(a.start, s.from, a.from), to = Math.min(a.end, s.to);
      if (to <= from) bad(`${s.name} is not at work then, or that time has passed.`);
      const place = [...(d.plan.place[s.id] ?? [])];
      for (let t = from; t < to; t++) place[t] = a.at;
      // A new decision replaces an older one for the same time.
      const fixed = d.fixed.flatMap((f) => (f.staff !== s.id || f.to <= from || f.from >= to ? [f] : [{ ...f, to: from }, { ...f, from: to }].filter((x) => x.to > x.from)));
      return { ...d, fixed: [...fixed, { staff: s.id, at: a.at, from, to }], plan: { ...d.plan, place: { ...d.plan.place, [s.id]: place } } };
    }
    case "close": {
      if (a.from > c.open) bad("The day has begun, so the center can't be closed for the whole day.");
      const center: Center = { ...c, rooms: c.rooms.map((r) => ({ ...r, kids: [], joins: [] })), staff: c.staff.map((s) => ({ ...s, to: s.from })) };
      return { ...d, center, fixed: [], plan: plan(center), closed: true };
    }
    case "release": person(a.staff); return replan({ ...d, fixed: d.fixed.flatMap((f) => (f.staff !== a.staff || f.to <= a.from ? [f] : f.from < a.from ? [{ ...f, to: a.from }] : [])) }, a.from);
  }
}

/** Break windows that lie inside a shift. A window that no longer fits moves to the middle of the shift. */
export function fitBreaks(breaks: Staff["breaks"], from: number, to: number): Staff["breaks"] {
  return breaks.flatMap((b) => {
    const a = Math.max(b.from, from + 1), z = Math.min(b.to, to - 1);
    if (z - a >= b.slots) return [{ slots: b.slots, from: a, to: z }];
    const mid = Math.round((from + to) / 2), half = Math.max(b.slots, 4);
    const x = Math.max(from + 1, mid - half), y = Math.min(to - 1, mid + half);
    return y - x >= b.slots ? [{ slots: b.slots, from: x, to: y }] : [];
  });
}

export const shortsOf = (d: Day, from = 0): Short[] => check(d.center, d.plan).shorts.filter((s) => s.to > from).map((s) => ({ ...s, from: Math.max(s.from, from) }));
/** What changed for the people, leaving out moves that only say "not needed anywhere". */
export const moves = (before: Day, after: Day, from = 0): Change[] => changes(before.plan, after.plan, from);
