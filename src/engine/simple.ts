import { needs } from "./plan.ts";
import type { Center, Place, Plan } from "./types.ts";

/** The simple way, to compare with: lunches in turn (11:30, 12:00, 12:30 and so on, one person from a room at a time),
 *  everybody else in their own room, and whoever is free goes to the room that is shortest at that moment. */
export function simplePlan(c: Center): Plan {
  const all = needs(c), place: Record<string, Place[]> = {}, missed: Plan["missed"] = [], turn = new Map<string, number>();
  for (const s of c.staff) {
    const row: Place[] = all.map((_, t) => (t >= s.from && t < s.to ? s.home ?? "free" : null));
    for (const b of s.breaks) {
      const key = s.home ?? "none", k = turn.get(key) ?? 0;
      turn.set(key, k + 1);
      const first = Math.max(b.from + 2, s.from + 1), at = first + ((k * 2 + ([...turn.keys()].indexOf(key) % 3) * 2) % Math.max(2, b.to - b.slots - first + 1));
      for (let t = at; t < at + b.slots; t++) row[t] = "break";
    }
    place[s.id] = row;
  }
  all.forEach((n, t) => {
    const count = new Map<string, number>();
    for (const s of c.staff) { const at = place[s.id][t]; if (at && at !== "break" && at !== "free") count.set(at, (count.get(at) ?? 0) + 1); }
    const gap = (r: string) => (n.rooms.get(r)?.staff ?? 0) - (count.get(r) ?? 0);
    for (const s of [...c.staff].sort((a, b) => Number(a.reserve) - Number(b.reserve))) {
      const at = place[s.id][t];
      if (at === null || at === "break" || (at !== "free" && gap(at) >= 0 && n.rooms.has(at))) continue;
      const [worst] = c.rooms.map((r) => r.id).filter((r) => !s.rooms.length || s.rooms.includes(r)).sort((a, b) => gap(b) - gap(a));
      if (worst && gap(worst) > 0) { place[s.id][t] = worst; count.set(worst, (count.get(worst) ?? 0) + 1); if (at !== "free") count.set(at, count.get(at)! - 1); }
    }
  });
  return { place, missed };
}
