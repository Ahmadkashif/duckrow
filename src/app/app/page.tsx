import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DayBoard } from "@/client/day-board";
import { dayShort, dayText } from "@/client/words";
import { shortsOf } from "@/engine";
import { readCenter, readPeople, readRooms } from "@/product/center";
import { nowAt, readDay } from "@/product/days";
import { addDays, DateText, WEEK, weekdayOf } from "@/product/shapes";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "The day" };

export default async function Page({ searchParams }: PageProps<"/app">) {
  const ws = await pageWorkspace(), center = readCenter(ws);
  if (!center) redirect("/app/center");
  const rooms = readRooms(ws), people = readPeople(ws);
  if (!rooms.length || !people.length) return (
    <section className="empty"><h1>{rooms.length ? "Now add your staff" : "Add your rooms"}</h1>
      <ol className="steps"><li data-done>Center and state</li><li data-done={rooms.length > 0 || undefined}>Rooms, with the children you expect</li><li>Staff, with their usual hours</li></ol>
      <p>Then you see the plan for {WEEK[weekdayOf(nowAt(ws).first) - 1]} straight away.</p>
      <Link className="button big" href={rooms.length ? "/app/staff" : "/app/rooms"}>{rooms.length ? "Add staff" : "Add rooms"}</Link></section>
  );
  const now = nowAt(ws), asked = DateText.safeParse((await searchParams).date);
  const date = asked.success && ![0, 6].includes(weekdayOf(asked.data)) ? asked.data : now.first;
  const monday = addDays(date, 1 - weekdayOf(date)), view = readDay(ws, date);
  const week = WEEK.map((name, i) => { const d = addDays(monday, i), v = d === date ? view : readDay(ws, d); return { name, date: d, bad: !v.past && (shortsOf(v.day, v.now ?? 0).length > 0 || v.day.plan.missed.length > 0), approved: !!v.approved, same: v.same, closed: !!v.day.closed }; });
  return (
    <>
      <div className="title-row"><h1>{dayText(date)}</h1>{date === now.date && <p className="today">Today</p>}</div>
      <nav aria-label="Days" className="week">
        <Link href={`/app?date=${addDays(date, -7)}`} className="week-move" aria-label="Week before">‹</Link>
        <ul>{week.map((w) => <li key={w.date}><Link href={`/app?date=${w.date}`} aria-current={w.date === date ? "date" : undefined} data-tone={w.same ? "ok" : w.bad ? "bad" : undefined}><strong>{w.name.slice(0, 3)}</strong><span>{dayShort(w.date)}</span><small>{w.closed ? "Closed" : w.same ? "Approved" : w.approved ? "Changed" : w.bad ? "Problem" : "Draft"}</small></Link></li>)}</ul>
        <Link href={`/app?date=${addDays(date, 7)}`} className="week-move" aria-label="Week after">›</Link>
      </nav>
      <DayBoard key={date} first={view} center={ws.name} tz={center.tz} canEmail={!ws.sample} people={people.map(({ id, phone, email }) => ({ id, phone, email }))} />
    </>
  );
}
