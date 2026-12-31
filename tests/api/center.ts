import type { Person } from "./helpers";

/** A small center for the tests. Days are far enough ahead that the clock does not matter. */
export const center = { name: "Alpha", state: "FL", tz: "America/New_York", open: 28, close: 72, lunch: { slots: 2, from: 44, to: 58, over: 24 }, rests: 0, breaksInside: false };
const all = [1, 2, 3, 4, 5];
export const teacher = (name: string, more = {}) => ({ name, home: null, rooms: [], lead: true, reserve: false, shifts: [{ from: 32, to: 68, days: all }], lunch: null, ...more });
/** The next Tuesday that is at least a week away. */
export const day = (plus = 0) => { const d = new Date(Date.now() + 7 * 86400_000); while (d.getUTCDay() !== 2) d.setUTCDate(d.getUTCDate() + 1); d.setUTCDate(d.getUTCDate() + plus); return d.toISOString().slice(0, 10); };

/** Two rooms and three teachers: enough to give everybody lunch, and not enough when one is out. */
export async function setUp(p: Person) {
  await p.ok("PUT", "/api/center", center);
  const kids = (band: string, count: number) => [{ band, count, from: 32, to: 68, days: all }];
  const a = (await p.ok("POST", "/api/rooms", { name: "Turtles", usual: kids("1", 6) })).room;
  const b = (await p.ok("POST", "/api/rooms", { name: "Foxes", usual: kids("3", 14), nap: { from: 50, to: 58 } })).room;
  const { staff } = await p.ok("POST", "/api/staff", { staff: [teacher("Ana Ruiz", { home: a.id }), teacher("Bo Chen", { home: b.id }), teacher("Flo Adams", { email: "flo@example.com" })] });
  return { a, b, ana: staff[0], bo: staff[1], flo: staff[2] };
}
export async function approvedDay(p: Person) {
  const made = await setUp(p), date = day();
  const { view } = await p.ok("POST", "/api/days", { date, base: 0, ask: "approve" });
  return { ...made, date, view };
}
