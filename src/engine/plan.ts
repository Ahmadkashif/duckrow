import { assign } from "./match.ts";
import { need, onSite, total } from "./rules.ts";
import type { Center, Fixed, Group, Need, Place, Plan, Room, Short, Staff } from "./types.ts";

export const DAY = 96;
const inside = (s: { from: number; to: number }, t: number) => t >= s.from && t < s.to;
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

/** Which room a room's children are in at one time. */
export function hostOf(rooms: Room[], room: Room, t: number): string {
  const seen = new Set<string>();
  let r = room;
  while (!seen.has(r.id)) {
    seen.add(r.id);
    const j = r.joins?.find((x) => inside(x, t) && x.room !== r.id);
    const next = j && rooms.find((x) => x.id === j.room);
    if (!next) return r.id;
    r = next;
  }
  return room.id; // Two rooms that join each other: leave the children where they are.
}

export type Needs = { rooms: Map<string, Need>; building: number; buildingRules: string[]; children: number };
/** What the rules ask for in each slot. */
export function needs(c: Center): Needs[] {
  return range(0, DAY).map((t) => {
    const groups = new Map<string, { group: Group; nap: boolean; own: number | null; larger: boolean }>();
    for (const r of c.rooms) {
      const group = r.kids.filter((k) => inside(k, t) && k.count > 0).map((k) => ({ band: k.band, count: k.count }));
      if (!group.length) continue;
      const host = hostOf(c.rooms, r, t), room = c.rooms.find((x) => x.id === host)!;
      const g = groups.get(host) ?? { group: [], nap: !!room.nap && inside(room.nap, t), own: room.own ?? null, larger: !!room.larger?.some((x) => inside(x, t)) };
      g.group.push(...group);
      groups.set(host, g);
    }
    const children = [...groups.values()].reduce((n, g) => n + total(g.group), 0);
    const rooms = new Map([...groups].map(([id, g]) => [id, need(c.state, g.group, { nap: g.nap, slot: t, open: c.open, close: c.close, inCenter: children, own: g.own, larger: g.larger })]));
    const site = onSite(c.state, children, [...rooms.values()].reduce((n, x) => n + x.building, 0), [...rooms.values()].some((x) => x.rules.includes("nap")));
    return { rooms, building: site.staff, buildingRules: site.rules, children };
  });
}

const may = (s: Staff, room: string) => !s.rooms.length || s.rooms.includes(room);

// What one slot of each fault costs. A short room is worse than anything else.
const COST = { short: 1000, lead: 400, building: 900, missed: 260, reserve: 40, move: 12, away: 2, changed: 6 };

/** `lead` is what it costs when the person in this seat may not be in charge. */
type Seat = { room: string; lead: number };
type Slot = { seats: Seat[]; n: Needs };

/** Puts the people who are free into the seats of one slot. Returns the seat's room for each person, or "free". */
function fill(slot: Slot, people: Staff[], wish: (s: Staff, room: string) => number, pinned: Map<string, string>): { at: string[]; short: number; cost: number } {
  const { seats } = slot;
  // Rows are seats, columns are people and then "nobody" once for each seat.
  const cost = seats.map((seat, i) => [
    ...people.map((s) => {
      const pin = pinned.get(s.id);
      if (pin !== undefined && pin !== seat.room) return 1e6;
      if (pin === undefined && !may(s, seat.room)) return 1e6;
      return (s.lead ? 0 : seat.lead) + (s.reserve ? COST.reserve : 0) + wish(s, seat.room) - (pin === seat.room ? 5e3 : 0);
    }),
    ...seats.map((_, k) => (k === i ? COST.short : COST.short + 1e-6 * k)),
  ]);
  const at = people.map((s) => pinned.get(s.id) ?? "free");
  let short = 0, sum = 0;
  assign(cost).forEach((j, i) => {
    if (j >= people.length || cost[i][j] >= 1e6) { short++; sum += COST.short; } else { at[j] = seats[i].room; sum += cost[i][j] + (pinned.get(people[j].id) === seats[i].room ? 5e3 : 0); }
  });
  return { at, short, cost: sum };
}

export type Options = {
  /** Nothing before this slot may change. */
  from?: number;
  /** The plan in force. Needed with `from`, and used to change as little as possible. */
  before?: Plan | null;
  fixed?: Fixed[];
};

/** Plans breaks, covers and moves for one day. The same input always gives the same plan. */
export function plan(c: Center, o: Options = {}): Plan {
  const start = o.from ?? 0;
  const all = needs(c);
  const staff = c.staff.filter((s) => s.to > s.from);
  const slots: Slot[] = all.map((n) => ({ n, seats: [...n.rooms].flatMap(([room, x]) => range(0, x.staff).map((k) => ({ room, lead: k ? 0 : c.state === "VA" ? COST.lead : COST.move }))) }));
  const pins: Map<string, string>[] = range(0, DAY).map(() => new Map());
  for (const f of o.fixed ?? []) for (const t of range(f.from, f.to)) pins[t].set(f.staff, f.at);
  const old = (id: string, t: number): Place => o.before?.place[id]?.[t] ?? null;

  // Breaks already taken, begun, or set by a person are not planned again.
  type Break = { s: number; slots: number; from: number; to: number; at: number };
  const breaks: Break[] = [];
  const held = staff.map((s) => new Set(range(s.from, s.to).filter((t) => (t < start && old(s.id, t) === "break") || pins[t].get(s.id) === "break")));
  staff.forEach((s, i) => {
    let t = start;
    while (t > 0 && t < s.to && old(s.id, t - 1) === "break" && old(s.id, t) === "break") held[i].add(t++);
    const taken: number[] = [];
    for (const x of [...held[i]].sort((a, b) => a - b)) if (held[i].has(x - 1)) taken[taken.length - 1]++; else taken.push(1);
    for (const b of [...s.breaks].sort((a, b) => b.slots - a.slots)) {
      const k = taken.findIndex((x) => x >= b.slots);
      if (k >= 0) { taken.splice(k, 1); continue; }
      breaks.push({ s: i, slots: b.slots, from: Math.max(b.from, s.from + 1, start), to: Math.min(b.to, s.to - 1), at: -1 });
    }
  });

  // Who is away in each slot, as a sum of powers of two: a fast key for what was worked out before. Good for 50 people.
  const bit = staff.map((_, i) => 2 ** i);
  const off = range(0, DAY).map((t) => new Uint8Array(staff.map((_, i) => Number(held[i].has(t)))));
  const key = off.map((row) => row.reduce((n, x, i) => n + (x ? bit[i] : 0), 0));
  const here = range(0, DAY).map((t) => staff.map((_, i) => i).filter((i) => inside(staff[i], t)));
  const set = (b: Break, at: number) => {
    if (b.at >= 0) for (let t = b.at; t < b.at + b.slots; t++) { off[t][b.s] = 0; key[t] -= bit[b.s]; }
    b.at = at;
    if (at >= 0) for (let t = at; t < at + b.slots; t++) { off[t][b.s] = 1; key[t] += bit[b.s]; }
  };
  const memo = range(0, DAY).map(() => new Map<number, number>());
  /** The cost of one slot with these people away, and `also` one more. */
  const fault = (t: number, also = -1): number => {
    const slot = slots[t];
    if (!slot.seats.length && !slot.n.building) return 0;
    const k = key[t] + (also >= 0 ? bit[also] : 0);
    const known = memo[t].get(k);
    if (known !== undefined) return known;
    const free = here[t].filter((i) => !off[t][i] && i !== also);
    const inBuilding = c.breaksInside ? here[t].length : free.length;
    const value = fill(slot, free.map((i) => staff[i]), () => 0, pins[t]).cost + Math.max(0, slot.n.building - inBuilding) * COST.building;
    memo[t].set(k, value);
    return value;
  };

  const place = (b: Break) => {
    set(b, -1);
    const s = staff[b.s];
    let best = COST.missed * b.slots, at = -1;
    const added = new Map<number, number>();
    for (let t = b.from; t <= b.to - b.slots; t++) {
      if (off[t - 1]?.[b.s] || off[t + b.slots]?.[b.s]) continue;
      // Near the middle of the allowed time, and where it was before if there is a plan already.
      let v = 0.2 * Math.abs(t + b.slots / 2 - (b.from + b.to) / 2);
      for (let x = t; x < t + b.slots && v < best; x++) {
        if (off[x][b.s] || pins[x].has(s.id)) { v = Infinity; break; }
        let a = added.get(x);
        if (a === undefined) added.set(x, a = fault(x, b.s) - fault(x));
        v += a + (o.before && old(s.id, x) !== "break" ? COST.changed : 0);
      }
      if (v < best - 1e-9) { best = v; at = t; }
    }
    set(b, at);
    return best;
  };
  const cost = () => { let n = 0; for (let t = start; t < DAY; t++) n += fault(t); for (const b of breaks) if (b.at < 0) n += COST.missed * b.slots; return n; };
  // Nothing can be better than a day on which nobody takes a break.
  const least = cost() - breaks.reduce((n, b) => n + COST.missed * b.slots, 0);
  const settle = () => {
    let last = Infinity;
    for (let round = 0; round < 8; round++) {
      let sum = 0;
      for (const b of breaks) sum += place(b);
      if (sum >= last - 1e-9) break;
      last = sum;
    }
  };
  // Start from the old plan where there is one, then from several other orders, and keep the best.
  let best = Infinity, keep: number[] = [];
  const orders = [breaks.slice(), [...breaks].sort((a, b) => (a.to - a.from - a.slots) - (b.to - b.from - b.slots)), breaks.slice().reverse()];
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  while (orders.length < 10) orders.push(breaks.map((b) => [random(), b] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]));
  const own = breaks.slice();
  for (const order of orders) {
    for (const b of own) set(b, -1);
    breaks.splice(0, breaks.length, ...order);
    settle();
    // Two people may have to swap: take one who has no good place out together with each other one.
    for (let k = 0; k < 3 && cost() >= least + COST.missed; k++) {
      let better = false;
      for (const a of own) {
        const bad = a.at < 0 || range(a.at, a.at + a.slots).some((t) => fault(t) >= COST.missed);
        if (!bad) continue;
        for (const b of own) {
          if (a === b) continue;
          const was = [a.at, b.at], c0 = cost();
          set(a, -1); set(b, -1); place(a); place(b);
          if (cost() < c0 - 1e-9) better = true; else { set(a, -1); set(b, was[1]); set(a, was[0]); }
        }
      }
      if (!better) break;
    }
    const now = cost();
    if (now < best - 1e-9) { best = now; keep = own.map((b) => b.at); }
    if (best < least + COST.reserve) break;
  }
  breaks.splice(0, breaks.length, ...own);
  own.forEach((b) => set(b, -1));
  own.forEach((b, i) => set(b, keep[i] ?? -1));
  // Last try: a break that is missed or leaves a gap pushes another one away, which may push a third.
  let tries = 2500;
  const push = (a: Break, depth: number, chain: Break[], aim: number): boolean => {
    const was = a.at;
    for (let t = a.from; t <= a.to - a.slots; t++) {
      if (tries-- <= 0) break;
      set(a, -1);
      if (off[t - 1]?.[a.s] || off[t + a.slots]?.[a.s] || range(t, t + a.slots).some((x) => off[x][a.s] || pins[x].has(staff[a.s].id))) continue;
      set(a, t);
      if (cost() < aim - 1e-9) return true;
      if (depth) for (const b of own) {
        if (chain.includes(b) || b.at < 0 || b.at >= t + a.slots || b.at + b.slots <= t) continue;
        if (push(b, depth - 1, [...chain, b], aim)) return true;
      }
    }
    set(a, was);
    return false;
  };
  for (let again = best >= least + COST.missed; again && tries > 0;) {
    again = false;
    for (const a of own) {
      const bad = a.at < 0 || range(a.at, a.at + a.slots).some((t) => fault(t) >= COST.missed);
      if (bad && push(a, 2, [a], cost())) { again = true; break; }
    }
  }

  // Who is in which room: walk through the day, and again with both neighbours known, so that people move little.
  const places: Place[][] = staff.map((s) => range(0, DAY).map((t) => (t < start ? old(s.id, t) : inside(s, t) ? "free" : null)));
  const roomNear = (i: number, t: number, step: 1 | -1): string | null => {
    for (let x = t + step; x >= 0 && x < DAY; x += step) { const p = places[i][x]; if (p === null) return null; if (p !== "break" && p !== "free") return p; }
    return null;
  };
  const free = range(0, DAY).map((t) => (t < start ? [] : here[t].filter((i) => !off[t][i])));
  for (let round = 0; round < 4; round++) {
    let changed = false;
    for (const t of round % 2 ? range(start, DAY).reverse() : range(start, DAY)) {
      const who = free[t];
      if (!who.length) continue;
      const near = who.map((i) => [roomNear(i, t, -1), round ? roomNear(i, t, 1) : null]);
      const { at } = fill(slots[t], who.map((i) => staff[i]), (s, room) => {
        const k = who.findIndex((i) => staff[i] === s);
        return near[k].reduce((n, r) => n + (r && r !== room ? COST.move : 0), 0) + (s.home && s.home !== room ? COST.away : 0) + (!s.home ? 1 : 0) + (o.before && old(s.id, t) !== room ? COST.changed : 0);
      }, pins[t]);
      who.forEach((i, k) => {
        // People who are not needed stay with their own group when it is there.
        const s = staff[i], home = s.home && !s.reserve && may(s, s.home) && slots[t].n.rooms.has(s.home) ? s.home : "free";
        const next = at[k] === "free" ? home : at[k];
        if (places[i][t] !== next) { places[i][t] = next; changed = true; }
      });
    }
    if (!changed) break;
  }
  staff.forEach((_, i) => { for (const t of range(start, DAY)) if (inside(staff[i], t) && off[t][i]) places[i][t] = "break"; });
  return {
    place: Object.fromEntries(staff.map((s, i) => [s.id, places[i]])),
    missed: breaks.filter((b) => b.at < 0).map((b) => ({ staff: staff[b.s].id, slots: b.slots })),
  };
}

const tooMany = (n: number, max: number, most: boolean) => `has ${most ? "up to " : ""}${n} children, and the largest group allowed is ${max}`;
const more = (n: number) => `${n} more adult${n === 1 ? "" : "s"}`;
/** Checks any plan against the rules. It shares no code with the planning above, only the rule for one group. */
export function check(c: Center, p: Plan): { shorts: Short[]; counts: Map<string, number>[] } {
  const all = needs(c);
  const found: (Omit<Short, "from" | "to"> & { t: number; group?: [children: number, max: number] })[] = [];
  const counts = all.map((n, t) => {
    const count = new Map<string, number>(), leads = new Set<string>();
    let building = 0;
    for (const s of c.staff) {
      const at = p.place[s.id]?.[t];
      if (!at || !inside(s, t)) continue;
      if (at === "break") { if (c.breaksInside) building++; continue; }
      building++;
      if (at === "free") continue;
      count.set(at, (count.get(at) ?? 0) + 1);
      if (s.lead) leads.add(at);
    }
    let missing = 0;
    for (const [room, x] of n.rooms) {
      // More adults don't help here, so nobody is counted as missing.
      if (x.groupMax !== null && x.children > x.groupMax) found.push({ t, room, missing: 0, kind: "group", why: tooMany(x.children, x.groupMax, false), group: [x.children, x.groupMax] });
      const gap = x.staff - (count.get(room) ?? 0);
      if (gap > 0) { missing += gap; found.push({ t, room, missing: gap, kind: "ratio", why: `needs ${more(gap)}` }); }
      // Only a rule we have read may be reported: Virginia asks for a program leader in each group.
      else if (c.state === "VA" && !leads.has(room)) found.push({ t, room, missing: 1, kind: "lead", why: "has nobody qualified as a program leader" });
    }
    if (n.building - building > missing) found.push({ t, room: null, missing: n.building - building, kind: "building", why: `needs ${more(n.building - building - missing)} in the building` });
    return count;
  });
  const shorts: Short[] = [], groups = new Map<Short, [children: number, max: number]>();
  for (const f of found) {
    const last = shorts.find((s) => s.to === f.t && s.room === f.room && s.kind === f.kind && s.missing === f.missing && groups.get(s)?.[1] === f.group?.[1]);
    if (!last) { const s: Short = { from: f.t, to: f.t + 1, room: f.room, missing: f.missing, kind: f.kind, why: f.why }; shorts.push(s); if (f.group) groups.set(s, f.group); continue; }
    last.to++;
    const was = groups.get(last);
    // A group that grows and shrinks is one line, with its largest number.
    if (was && was[0] !== f.group![0]) { was[0] = Math.max(was[0], f.group![0]); last.why = tooMany(was[0], was[1], true); }
  }
  return { shorts: shorts.sort((a, b) => a.from - b.from), counts };
}
/** One number to compare plans: people missing, times 15 minutes. */
export const shortMinutes = (shorts: Short[]) => shorts.filter((s) => s.kind !== "lead").reduce((n, s) => n + s.missing * (s.to - s.from) * 15, 0);
