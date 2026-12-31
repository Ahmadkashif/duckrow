"use client";
import { useMemo, useState } from "react";
import { act, type Center, type Day, firstDay, moves, shortsOf, show, type Staff } from "@/engine";
import { placeName } from "@/product/view";
import { roomLabel, RoomPicture, roomsAt } from "./picture";
import { childText } from "./words";

const s = (id: string, home: string | null, from: number, to: number, more: Partial<Staff> = {}): Staff => ({ id, name: id, home, rooms: [], lead: true, reserve: false, from, to, breaks: [{ slots: 2, from: 44, to: 58 }], ...more });
const nap = { from: 50, to: 58 };
/** A small made-up center in Florida, planned by the same code as the product. */
const CENTER: Center = {
  state: "FL", open: 28, close: 72, breaksInside: false,
  rooms: [
    { id: "a", name: "Ducklings", nap: null, kids: [{ band: "1", count: 6, from: 32, to: 66 }] },
    { id: "b", name: "Turtles", nap, kids: [{ band: "2", count: 10, from: 30, to: 68 }] },
    { id: "c", name: "Foxes", nap, kids: [{ band: "3", count: 14, from: 31, to: 67 }] },
    { id: "d", name: "Bears", nap, kids: [{ band: "4", count: 17, from: 32, to: 66 }] },
  ],
  staff: [s("Ana", "a", 30, 66), s("Ben", "b", 28, 62), s("Sofia", "c", 30, 68), s("Caleb", "d", 30, 66), s("Flo", null, 32, 70), s("Jun", null, 28, 68, { lead: false }), s("Dana", null, 32, 66, { reserve: true, breaks: [] })],
};
const usual = firstDay(CENTER);
const FROM = 30, TO = 68;

/** The day with somebody missing and nothing planned again: what a director finds at the door. */
const without = (d: Day, id: string): Day => ({ ...d, center: { ...d.center, staff: d.center.staff.map((x) => (x.id === id ? { ...x, to: x.from } : x)) }, plan: { ...d.plan, place: { ...d.plan.place, [id]: (d.plan.place[id] ?? []).map(() => null) } } });

export function Hero() {
  const [out, setOut] = useState<string | null>(null), [again, setAgain] = useState(false), [at, setAt] = useState(40);
  const planned = useMemo(() => (out ? act(usual, { do: "out", staff: out, from: 0 }) : usual), [out]);
  const day = !out ? usual : again ? planned : without(usual, out);
  const rooms = roomsAt(day, at), short = shortsOf(day), first = short[0];
  const changed = again && out ? moves(usual, planned).filter((m) => m.staff !== out && m.now !== null && m.now !== "free") : [];
  const people = CENTER.staff.filter((x) => !x.reserve);
  return (
    <section className="hero-play" aria-label="Try it on a made-up center">
      <div className="sun-row"><label htmlFor="sun">{show(at)}</label><input id="sun" className="sun" type="range" min={FROM} max={TO} value={at} aria-valuetext={show(at)} onChange={(e) => setAt(Number(e.target.value))} /></div>
      <div className="house">
        <svg className="roof" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true"><path d="M70 0h1060l70 60H0Z" fill="#0E5E6F" /><path d="M52 16h1096M33 32h1134M14 48h1172" stroke="#0A4A58" strokeWidth="2" /></svg>
        <ul className="house-rooms">{rooms.map((r) => (
          <li key={r.id} data-short={r.staff.length < r.need || undefined}>
            <RoomPicture children={r.children} staff={r.staff.length} need={r.need} rest={r.rest} i={r.i} label={roomLabel(r)} />
            <p><strong>{r.name}</strong><span>{r.children ? `${childText(r.children)}, ${r.staff.length} of ${r.need} staff` : "Empty"}</span></p>
          </li>
        ))}</ul>
      </div>
      <div className="callout">
        <div className="callout-ask" role="group" aria-labelledby="who-out"><p id="who-out">Who called out this morning?</p>
          <div className="chips">{people.map((p) => <button key={p.id} type="button" aria-pressed={out === p.id} onClick={() => { setAgain(false); if (out === p.id) setOut(null); else { setOut(p.id); const t = shortsOf(without(usual, p.id))[0]; if (t) setAt(Math.min(TO, t.from + 1)); } }}>{p.name}</button>)}</div></div>
        <div className="callout-say" aria-live="polite" data-tone={!out ? undefined : first ? "bad" : "ok"}>
          {!out && <p>Everyone is in, every room is covered, and everyone gets lunch. Choose a name.</p>}
          {out && !again && first && <><p><strong>{first.room ? CENTER.rooms.find((r) => r.id === first.room)!.name : "The center"} is short from {show(first.from)}.</strong></p><button type="button" className="big" onClick={() => setAgain(true)}>Plan the day again</button></>}
          {out && !again && !first && <><p>No room is short, but {out} was there to cover lunches.</p><button type="button" className="big" onClick={() => setAgain(true)}>Plan the day again</button></>}
          {out && again && <><p><strong>{first ? `Still short from ${show(first.from)}. Duckrow says so, and shows who to ask.` : "Every room is covered again, lunches too."}</strong></p>{changed.length > 0 && <ul>{changed.slice(0, 3).map((m, i) => <li key={i}>{m.staff}: {placeName(planned, m.now!)} at {show(m.from)}</li>)}{changed.length > 3 && <li>and {changed.length - 3} more small moves</li>}</ul>}</>}
        </div>
      </div>
    </section>
  );
}
