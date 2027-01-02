import { check, hostOf, needs, plan, shortMinutes, type Options } from "./plan.ts";
import { STATES } from "./rules.ts";
import type { Center, Plan, Staff } from "./types.ts";

/** One change by a person that would help. It is only a suggestion: the director asks, and decides. */
export type Fix = {
  kind: "stay" | "early" | "extra" | "join";
  staff?: string; room?: string; into?: string; from: number; to: number;
  /** Minutes short that are left when only this change is made. */
  left: number;
  center: Center;
};

/** Looks for single changes that end or cut the shortage of a day that can't be covered. Best first. */
export function fixes(c: Center, p: Plan, o: Options = {}, max = 4): Fix[] {
  const now = check(c, p).shorts.filter((s) => s.kind !== "lead" && s.kind !== "group");
  const start = o.from ?? 0;
  if (!now.length) return [];
  const from = Math.max(start, Math.min(...now.map((s) => s.from))), to = Math.max(...now.map((s) => s.to));
  if (to <= from) return [];
  const minutes = shortMinutes(now);
  const tries: Omit<Fix, "left">[] = [];
  const swap = (id: string, change: Partial<Staff>): Center => ({ ...c, staff: c.staff.map((s) => (s.id === id ? { ...s, ...change } : s)) });
  // Up to two hours more, before or after a shift.
  for (const s of c.staff) {
    if (s.to <= s.from) continue;
    if (s.to < to && s.to >= from - 1 && to - s.to <= 8) tries.push({ kind: "stay", staff: s.id, from: s.to, to, center: swap(s.id, { to }) });
    if (s.from > from && s.from <= to && s.from - from <= 8) tries.push({ kind: "early", staff: s.id, from, to: s.from, center: swap(s.id, { from }) });
  }
  // Two groups in one room, only where the rule for the mix needs no approval and the group is not too large.
  const all = needs(c);
  for (const a of c.rooms) for (const b of c.rooms) {
    if (a.id === b.id || a.joins?.some((j) => j.from < to && j.to > from) || b.joins?.some((j) => j.from < to && j.to > from)) continue;
    const joined: Center = { ...c, rooms: c.rooms.map((r) => (r.id === a.id ? { ...r, joins: [...(r.joins ?? []), { from, to, room: b.id }] } : r)) };
    const after = needs(joined);
    let fits = true, together = false;
    for (let t = from; t < to; t++) {
      const n = after[t].rooms.get(b.id), before = all[t].rooms;
      if (before.get(a.id) && before.get(b.id)) together = true;
      if (n && (n.ask || (n.groupMax !== null && n.children > n.groupMax) || hostOf(joined.rooms, joined.rooms.find((r) => r.id === a.id)!, t) !== b.id)) fits = false;
      if (after[t].building > all[t].building) fits = false;
    }
    if (fits && together) tries.push({ kind: "join", room: a.id, into: b.id, from, to, center: joined });
  }
  tries.push({ kind: "extra", from, to, center: { ...c, staff: [...c.staff, { id: "extra", name: "Extra person", home: null, rooms: [], lead: true, reserve: false, from, to, breaks: [] }] } });
  const cost = { stay: 0, early: 1, join: 2, extra: 3 };
  const done = tries.map((t) => ({ ...t, left: shortMinutes(check(t.center, plan(t.center, o)).shorts) }))
    .filter((f) => f.left < minutes)
    .sort((a, b) => a.left - b.left || cost[a.kind] - cost[b.kind] || (a.to - a.from) - (b.to - b.from));
  // Show different kinds of change before more of the same.
  const out: Fix[] = [];
  for (const f of done) if (out.filter((x) => x.kind === f.kind).length < (f.kind === "extra" ? 1 : 2)) out.push(f);
  return out.slice(0, max);
}

/** A person's day as blocks: where, from, to. */
export type Block = { at: string; from: number; to: number };
export function blocks(p: Plan, staff: string): Block[] {
  const out: Block[] = [];
  (p.place[staff] ?? []).forEach((at, t) => {
    if (at === null) return;
    const last = out.at(-1);
    if (last && last.to === t && last.at === at) last.to++; else out.push({ at, from: t, to: t + 1 });
  });
  return out;
}

export type Change = { staff: string; from: number; to: number; was: string | null; now: string | null };
/** What differs between two plans, from one time on. */
export function changes(before: Plan, after: Plan, from = 0): Change[] {
  const out: Change[] = [];
  for (const staff of new Set([...Object.keys(before.place), ...Object.keys(after.place)])) {
    let last: Change | undefined;
    for (let t = from; t < 96; t++) {
      const was = before.place[staff]?.[t] ?? null, now = after.place[staff]?.[t] ?? null;
      if (was === now) { last = undefined; continue; }
      if (last && last.was === was && last.now === now) last.to++;
      else out.push(last = { staff, from: t, to: t + 1, was, now });
    }
  }
  return out.sort((a, b) => a.from - b.from);
}

/** Why a room needs this many adults, in words, with the rule lines and their sources. */
export function why(c: Center, room: string, t: number) {
  const n = needs(c)[t].rooms.get(room);
  if (!n) return null;
  const s = STATES[c.state];
  return { ...n, lines: n.rules.map((id) => s.lines.find((l) => l.id === id)!).map((l) => ({ ...l, source: s.sources.find((x) => x.id === l.source)! })) };
}
