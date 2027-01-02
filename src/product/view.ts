// What the screens and the server share. Nothing here may import zod.
import type { Center, Day, Larger, Staff, StateId } from "../engine/index.ts";
import { blocks, fitBreaks, show, STATES } from "../engine/index.ts";
import type { CenterFacts, Person, Room } from "./shapes.ts";

export type { CenterFacts, Person, Room };
export const ZONES: Record<StateId, { id: string; name: string }[]> = {
  FL: [{ id: "America/New_York", name: "Eastern time" }, { id: "America/Chicago", name: "Central time (west of the Apalachicola River)" }],
  VA: [{ id: "America/New_York", name: "Eastern time" }],
  IA: [{ id: "America/Chicago", name: "Central time" }],
};

/** When a group may be larger than the limit, in the words of the screen. */
export const LARGER: Record<Larger, string> = { outdoors: "Outdoors", meal: "Meal or snack", trip: "Trip or transport", special: "Special group activity" };

export type Approval = { id: string; number: number; by: string; at: string; reason: string; short: number };
export type DayView = {
  date: string; version: number; day: Day; approved: Approval | null;
  /** True when the plan on screen is the one that was approved last. */
  same: boolean;
  /** Whose day the last approval changed. */
  tell: string[];
  undo: string | null;
  steps: { label: string; by: string; at: string; undone: boolean }[];
  /** Where "now" is, for today only. */
  now: number | null;
  past: boolean;
};
export const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

/** One day of the usual week, ready to be planned. */
export function usualDay(c: CenterFacts, rooms: Room[], people: Person[], weekday: number): Center {
  const staff = people.flatMap((p): Staff[] => {
    const s = p.shifts.find((x) => x.days.includes(weekday));
    if (!s) return [];
    const long = s.to - s.from > c.lunch.over, slots = p.lunch ?? (long ? c.lunch.slots : 0);
    const wish: Staff["breaks"] = slots ? [{ slots, from: c.lunch.from, to: c.lunch.to }] : [];
    if (long && c.rests > 0) wish.push({ slots: 1, from: s.from + 6, to: Math.min(c.lunch.from, s.to) });
    if (long && c.rests > 1) wish.push({ slots: 1, from: Math.max(c.lunch.to, s.from), to: s.to - 4 });
    return [{ id: p.id, name: p.name, home: p.home, rooms: p.rooms, lead: p.lead, reserve: p.reserve, from: s.from, to: s.to, breaks: fitBreaks(wish, s.from, s.to) }];
  });
  return {
    state: c.state, open: c.open, close: c.close, breaksInside: c.breaksInside, staff,
    rooms: rooms.map((r) => ({ id: r.id, name: r.name, nap: r.nap, own: r.own, kids: r.usual.filter((u) => u.days.includes(weekday) && u.count > 0).map(({ band, count, from, to }) => ({ band, count, from, to })) })),
  };
}
export const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
export const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 86400_000).toISOString().slice(0, 10);
export const bandName = (state: StateId, band: string) => STATES[state].bands.find((b) => b.id === band)?.name ?? band;
/** The date and the slot at the center right now. */
export function clockAt(tz: string, at = new Date()): { date: string; slot: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, slot: Math.floor((Number(p.hour) * 60 + Number(p.minute)) / 15) };
}
/** Whose day is different from the one they were told, or was never told. */
export function whoChanged(before: Day | null, after: Day): string[] {
  const text = (d: Day, id: string) => JSON.stringify(blocks(d.plan, id).map((b) => [b.at, b.from, b.to]));
  return after.center.staff.filter((s) => !before || !!before.closed !== !!after.closed && !!blocks((before.closed ? after : before).plan, s.id).length || text(before, s.id) !== text(after, s.id)).map((s) => s.id);
}

export const placeName = (d: Day, at: string) => (at === "break" ? "Break" : at === "free" ? "Free to help" : d.center.rooms.find((r) => r.id === at)?.name ?? "Room");
export function messageFor(center: string, date: string, d: Day, id: string): string {
  const day = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(date));
  if (d.closed) return `${center}, ${day}: the center is closed.`;
  const all = blocks(d.plan, id);
  if (!all.length) return `${center}, ${day}: you are not on the plan.`;
  return `${center}, ${day}: ${all.map((b) => `${show(b.from)} ${placeName(d, b.at)}`).join(", ")}, until ${show(all.at(-1)!.to)}.`;
}
