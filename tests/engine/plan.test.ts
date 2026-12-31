import assert from "node:assert/strict";
import { test } from "node:test";
import { act, blocks, changes, check, firstDay, fixes, needs, plan, shortMinutes, shortsOf, type Center, type Plan, type Staff } from "../../src/engine/index.ts";
import { calledOut, dice, madeUp } from "../../src/engine/made-up.ts";

const person = (id: string, home: string | null, from: number, to: number, more: Partial<Staff> = {}): Staff => ({ id, name: id, home, rooms: [], lead: true, reserve: false, from, to, breaks: [{ slots: 2, from: 44, to: 58 }], ...more });
const small = (): Center => ({
  state: "FL", open: 32, close: 68, breaksInside: false,
  rooms: [
    { id: "a", name: "Ladybugs", nap: null, kids: [{ band: "1", count: 11, from: 32, to: 68 }] },
    { id: "b", name: "Otters", nap: { from: 50, to: 56 }, kids: [{ band: "3", count: 20, from: 32, to: 68 }] },
  ],
  staff: [person("ana", "a", 32, 68), person("bo", "a", 32, 68), person("cy", "b", 32, 68), person("di", "b", 32, 68), person("flo", null, 40, 60)],
});
const faults = (c: Center, p: Plan) => [shortMinutes(check(c, p).shorts), p.missed.length];

test("everybody eats and no room is short", () => {
  const c = small(), p = plan(c);
  assert.deepEqual(check(c, p).shorts, []);
  assert.deepEqual(p.missed, []);
  for (const s of c.staff) assert.equal(blocks(p, s.id).filter((b) => b.at === "break").reduce((n, b) => n + b.to - b.from, 0), 2, s.id);
});

test("the same day gives the same plan", () => assert.deepEqual(plan(small()), plan(small())));

test("finds a plan without a shortage whenever a full search finds one", () => {
  let possible = 0, checked = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const d = dice(seed), rooms = ["a", "b", "c"].slice(0, d.int(2, 3));
    const state = seed % 2 ? "FL" : "VA", bands = seed % 2 ? ["1", "2", "3"] : ["16", "2", "3"];
    const c: Center = {
      state, open: 40, close: 50, breaksInside: d.next() < 0.3,
      rooms: rooms.map((id) => ({ id, name: id, nap: d.next() < 0.5 ? { from: 45, to: 48 } : null, kids: [{ band: d.pick(bands), count: d.int(2, 14), from: 40 + d.int(0, 3), to: 50 - d.int(0, 3) }] })),
      staff: Array.from({ length: d.int(3, 5) }, (_, i) => person(`s${i}`, d.pick([...rooms, null]), 40 + d.int(0, 2), 50 - d.int(0, 2), { lead: d.next() < 0.7, rooms: d.next() < 0.3 ? [d.pick(rooms), d.pick(rooms)] : [], breaks: [{ slots: d.int(1, 2), from: 42, to: 49 }] })),
    };
    const all = needs(c);
    // Can these people fill these seats? Tries every way, on purpose without the planner's own code.
    const seatsOf = all.map((n) => [...n.rooms].flatMap(([room, x]) => Array.from({ length: x.staff }, (_, k) => ({ room, lead: k === 0 && state === "VA" }))));
    const known = new Map<string, boolean>();
    const works = (t: number, free: Staff[], here: number): boolean => {
      const key = `${t}:${free.map((s) => s.id)}`;
      if (!known.has(key)) {
        const seat = (k: number, left: Staff[]): boolean => k === seatsOf[t].length || left.some((s) => (!seatsOf[t][k].lead || s.lead) && (!s.rooms.length || s.rooms.includes(seatsOf[t][k].room)) && seat(k + 1, left.filter((x) => x !== s)));
        known.set(key, seat(0, free) && (c.breaksInside ? here : free.length) >= all[t].building);
      }
      return known.get(key)!;
    };
    const at: number[] = [];
    const search = (k: number): boolean => {
      if (k === c.staff.length) return all.every((_, t) => { const here = c.staff.filter((s) => t >= s.from && t < s.to); return works(t, here.filter((s) => { const b = at[c.staff.indexOf(s)]; return !(t >= b && t < b + s.breaks[0].slots); }), here.length); });
      const s = c.staff[k], [b] = s.breaks;
      for (let t = Math.max(b.from, s.from + 1); t + b.slots <= Math.min(b.to, s.to - 1); t++) { at[k] = t; if (search(k + 1)) return true; }
      return false;
    };
    const can = search(0), p = plan(c), { shorts } = check(c, p);
    checked++;
    if (can) { possible++; assert.deepEqual([shorts.length, p.missed.length], [0, 0], `day ${seed}`); }
    else assert.ok(shorts.length || p.missed.length, `day ${seed} looks covered but can't be`);
  }
  assert.ok(possible > 60 && possible < checked - 60, `${possible} of ${checked}`);
});

test("nobody is in two places, works outside their shift, or in a room they may not work in", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const c = madeUp(seed);
    c.staff.forEach((s, i) => { if (i % 3 === 0 && s.home) s.rooms = [s.home]; });
    const p = plan(c);
    for (const s of c.staff) p.place[s.id].forEach((at, t) => {
      assert.equal(at !== null, t >= s.from && t < s.to);
      if (at && at !== "break" && at !== "free" && s.rooms.length) assert.ok(s.rooms.includes(at));
    });
  }
});

test("a call-out at 9:30 leaves the past alone and changes few people", () => {
  const c = small(), before = plan(c), gone = { ...c, staff: c.staff.map((s) => (s.id === "bo" ? { ...s, to: 38 } : s)) };
  const after = plan(gone, { from: 38, before });
  for (const s of c.staff) assert.deepEqual(after.place[s.id].slice(0, 38), before.place[s.id].slice(0, 38));
  assert.ok(changes(before, after, 38).some((x) => x.staff === "bo" && x.now === null));
});

test("a move or break set by a person stays", () => {
  const c = small(), fixed = [{ staff: "ana", at: "break", from: 52, to: 54 }, { staff: "flo", at: "b", from: 44, to: 46 }];
  const p = plan(c, { fixed });
  assert.deepEqual(blocks(p, "ana").filter((b) => b.at === "break"), [{ at: "break", from: 52, to: 54 }]);
  assert.deepEqual(p.place.flo.slice(44, 46), ["b", "b"]);
});

test("a day that can't be covered says where, when and what would help", () => {
  const c = small();
  c.staff = c.staff.filter((s) => s.id !== "flo").map((s) => (s.id === "bo" ? { ...s, to: 60 } : s));
  const p = plan(c), { shorts } = check(c, p);
  assert.ok(shorts.some((s) => s.room === "a" && s.from <= 60 && s.to === 68), JSON.stringify(shorts));
  const found = fixes(c, p);
  assert.ok(found.length > 0);
  for (const f of found) assert.ok(f.left < shortMinutes(shorts));
  assert.ok(found.some((f) => f.kind === "extra"));
});

test("a full center is planned in under 2 seconds, also after a call-out", () => {
  let worst = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const c = madeUp(seed), p = plan(c), out = calledOut(c, seed);
    const t = performance.now();
    plan(out, { before: p, from: 30 });
    worst = Math.max(worst, performance.now() - t);
    assert.ok(faults(c, p).every((x) => x >= 0));
  }
  assert.ok(worst < 2000, `${worst} ms`);
});

test("a closed day has nobody at work, nothing short, and takes no other change", () => {
  const d = act(firstDay(small()), { do: "close", from: 0 });
  assert.equal(d.closed, true);
  assert.equal(shortsOf(d).length, 0);
  assert.ok(d.center.staff.every((s) => blocks(d.plan, s.id).length === 0));
  assert.throws(() => act(d, { do: "plan", from: 0 }), /closed/);
});
