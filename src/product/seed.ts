import { randomUUID } from "node:crypto";
import { db } from "../server/db.ts";
import type { Scoped } from "../server/scoped.ts";
import { act, shortMinutes, shortsOf, show, type Action, type Day } from "../engine/index.ts";
import { firstDay } from "../engine/index.ts";
import { sampleCenter, samplePeople, sampleRooms } from "./sample.ts";
import { addDays, clockAt, type Person, type Room, usualDay, weekdayOf } from "./shapes.ts";

const HOLIDAY = /-(01-01|07-04|12-25)$/;

/** Fills a sample workspace: a center, its staff, and two weeks of plans that were approved. Every name is made up. */
export function seedSample({ id, data }: { id: string; data: Scoped }) {
  db().prepare("update organization set name = ? where id = ?").run(sampleCenter.name, id);
  const { name: _, breaksInside, ...rest } = sampleCenter;
  data.insert("center", { ...rest, breaks_inside: breaksInside });
  const at = (k: number) => new Date(Date.UTC(2026, 0, 1) + k * 1000).toISOString(); // keeps the order of the lists
  const rooms: Room[] = sampleRooms.map((r, i) => ({ ...r, id: data.insert<{ id: string }>("room", { ...r, created_at: at(i) }).id }));
  const real = new Map(sampleRooms.map((r, i) => [r.name, rooms[i].id]));
  const people: Person[] = samplePeople.map((p, i) => {
    const row = { ...p, home: p.home ? real.get(p.home)! : null, rooms: p.rooms.map((r) => real.get(r)!) };
    return { ...row, id: data.insert<{ id: string }>("staff", { ...row, created_at: at(i) }).id };
  });
  const who = (name: string) => people.find((p) => p.name === name)!.id, room = (name: string) => real.get(name)!;
  const today = clockAt(sampleCenter.tz).date, director = "Dana Whitlock";
  const log = (when: string, by: string, action: string, subject: string, after: string | null = null) =>
    db().prepare("insert into audit (workspace_id, user_id, user_name, action, subject, after, at) values (?, null, ?, ?, ?, ?, ?)").run(id, by, action, subject, after, when);

  const past: string[] = [];
  for (let d = addDays(today, -1); past.length < 8; d = addDays(d, -1)) if (![0, 6].includes(weekdayOf(d))) past.unshift(d);
  log(`${addDays(past[0], -2)}T15:00:00.000Z`, director, "center.made", sampleCenter.name);
  const story: Record<number, { at: string; label: string; a: (d: Day) => Action; reason?: string }[]> = {
    2: [{ at: "11:42", label: "Teresa Nolan called out", a: () => ({ do: "out", staff: who("Teresa Nolan"), from: 26 }) }],
    5: [
      { at: "11:20", label: "Ben Okafor called out", a: () => ({ do: "out", staff: who("Ben Okafor"), from: 25 }) },
      { at: "11:31", label: "Priya Sethi called out", a: () => ({ do: "out", staff: who("Priya Sethi"), from: 25 }) },
      { at: "11:34", label: "Joan Mercer (sub) comes in, 8:00 AM to 4:00 PM", a: () => ({ do: "extra", id: randomUUID(), name: "Joan Mercer (sub)", lead: true, from: 26, start: 32, end: 64 }) },
    ],
    6: [{ at: "17:05", label: `Marcus Reid left at ${show(49)}`, a: () => ({ do: "out", staff: who("Marcus Reid"), from: 49 }) }],
    7: [{ at: "11:50", label: "Changed the children in Ducklings", a: (d) => ({ do: "kids", room: room("Ducklings"), from: 27, kids: d.center.rooms.find((r) => r.id === room("Ducklings"))!.kids.map((k, i) => (i ? k : { ...k, count: Math.max(1, k.count - 2) })) }) }],
  };
  /** A holiday: closed, and approved the day before. */
  const closed = (date: string) => {
    const state = JSON.stringify(act(firstDay(usualDay(sampleCenter, rooms, people, weekdayOf(date))), { do: "close", from: 0 })), when = `${addDays(past[0], -2)}T15:30:00.000Z`;
    const row = data.insert<{ id: string }>("day", { date, version: 1, state });
    data.insert("day_step", { day_id: row.id, version: 1, label: "Closed the center for the day", by_name: director, created_at: when });
    data.insert("approval", { date, number: 1, by_name: director, reason: "", short_minutes: 0, state, created_at: when });
    log(when, director, "day.approved", `${date}, plan 1`);
  };
  for (let k = 0; k < 14; k++) { const date = addDays(today, k); if (HOLIDAY.test(date) && ![0, 6].includes(weekdayOf(date))) closed(date); }
  past.forEach((date, i) => {
    if (HOLIDAY.test(date)) return closed(date);
    let day = firstDay(usualDay(sampleCenter, rooms, people, weekdayOf(date))), number = 0;
    const approve = (when: string) => {
      const shorts = shortsOf(day), reason = shorts.length ? "Nobody else was free. I covered the room myself." : "";
      data.insert("approval", { date, number: ++number, by_name: director, reason, short_minutes: shortMinutes(shorts), state: JSON.stringify(day), created_at: when });
      log(when, director, "day.approved", `${date}, plan ${number}`, reason || null);
    };
    approve(`${addDays(date, -1)}T21:${10 + i * 3}:00.000Z`);
    if (!story[i]) return;
    const row = data.insert<{ id: string }>("day", { date, version: 1, state: "{}" });
    story[i].forEach((s, k) => {
      day = act(day, s.a(day));
      data.insert("day_step", { day_id: row.id, version: k + 1, label: s.label, by_name: director, created_at: `${date}T${s.at}:00.000Z` });
      log(`${date}T${s.at}:00.000Z`, director, "day.changed", `${date}: ${s.label}`);
    });
    data.update("day", row.id, { version: story[i].length, state: JSON.stringify(day) });
    approve(`${date}T${story[i].at(-1)!.at}:40.000Z`);
  });
}
