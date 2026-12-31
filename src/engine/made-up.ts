import { check, plan } from "./plan.ts";
import { STATES } from "./rules.ts";
import type { Center, Kids, Room, Staff, StateId } from "./types.ts";

/** Made-up center days for the tests and the study. No real center, child or teacher is in them. */
export function dice(seed: number) {
  let x = (seed * 2654435761) >>> 0 || 1;
  const next = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  return { next, int: (a: number, b: number) => a + Math.floor(next() * (b - a + 1)), pick: <T>(l: T[]) => l[Math.floor(next() * l.length)] };
}

export function madeUp(seed: number): Center {
  const d = dice(seed);
  const state: StateId = d.pick(["FL", "VA", "IA"]);
  const bands = STATES[state].bands.filter((b) => !["s", "9", "5", "10"].includes(b.id));
  const open = 28, close = 72, size = d.int(4, 8);
  const rooms: Room[] = Array.from({ length: size }, (_, i) => {
    const band = bands[Math.min(bands.length - 1, Math.floor((i * bands.length) / size))];
    const adults = band.ratio <= 6 ? 2 : d.int(1, 2);
    const room = Math.min(band.groupMax ?? 40, band.ratio * adults);
    const count = Math.max(2, room - d.int(0, Math.ceil(band.ratio / 2)));
    // Children come between 7:00 and 9:30 and go between 3:30 and 6:00.
    const spans = new Map<string, Kids>();
    for (let k = 0; k < count; k++) {
      const from = open + Math.min(d.int(0, 10), d.int(2, 10)), to = close - d.int(1, 10);
      const key = `${from}-${to}`, old = spans.get(key);
      if (old) old.count++; else spans.set(key, { band: band.id, count: 1, from, to });
    }
    return { id: `r${i}`, name: `Room ${i + 1}`, kids: [...spans.values()], nap: band.nap === null ? null : { from: 50, to: 58 } };
  });
  const lunch = (from: number, to: number): Staff["breaks"] => (to - from >= 24 ? [{ slots: 2, from: 44, to: 60 }] : []);
  const staff: Staff[] = [];
  const add = (name: string, home: string | null, from: number, to: number, reserve = false, lead = true) => staff.push({ id: `s${staff.length}`, name, home, rooms: [], lead, reserve, from, to, breaks: reserve ? [] : lunch(from, to) });
  rooms.forEach((r, i) => {
    const peak = r.kids.reduce((n, k) => n + k.count, 0), ratio = STATES[state].bands.find((b) => b.id === r.kids[0].band)!.ratio;
    const adults = Math.ceil(peak / ratio);
    add(`Lead ${i + 1}`, r.id, open + (i % 2) * 2, open + (i % 2) * 2 + 34);
    for (let k = 1; k < adults; k++) add(`Second ${i + 1}`, r.id, close - 36, close, false, false);
    if (adults === 1 && i % 2 === 0) add(`Late ${i + 1}`, r.id, 48, close);
  });
  for (let k = 0; k < Math.ceil(size / 4); k++) add(`Floater ${k + 1}`, null, 36 - k * 4, 68 + k * 2);
  add("Director", null, 32, 68, true);
  const day: Center = { state, open, close, breaksInside: d.next() < 0.5, rooms, staff };
  // A director hires until the shifts cover the day. Lunches are still to be solved.
  for (let k = 0; k < 20; k++) {
    const bare = { ...day, staff: staff.map((s) => ({ ...s, breaks: [] })) };
    const { shorts } = check(bare, plan(bare));
    if (!shorts.length) break;
    const first = shorts[0], from = Math.min(first.from, close - 16), end = Math.max(...shorts.filter((s) => s.from < from + 16).map((s) => s.to));
    add(`Part-time ${k + 1}`, null, from, Math.min(close, Math.max(from + 16, Math.min(end, from + 32))));
  }
  return day;
}
/** The same day after one or two people have called out. */
export function calledOut(c: Center, seed: number): Center {
  const d = dice(seed + 9001), gone = new Set<string>();
  const teachers = c.staff.filter((s) => !s.reserve);
  for (let k = 0; k < d.int(1, 2); k++) gone.add(d.pick(teachers).id);
  return { ...c, staff: c.staff.filter((s) => !gone.has(s.id)) };
}
