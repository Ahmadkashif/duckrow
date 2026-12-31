import type { Metadata } from "next";
import Link from "next/link";
import { dayText, hoursText, stamp } from "@/client/words";
import { readCenter } from "@/product/center";
import type { ApprovalRow } from "@/product/days";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Approved plans" };

export default async function Page() {
  const ws = await pageWorkspace(), tz = readCenter(ws)?.tz ?? "America/New_York";
  const all = ws.data.list<ApprovalRow>("approval", { order: "date", desc: true, limit: 400 }).sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number);
  return (
    <>
      <h1>Approved plans</h1>
      <p>What was planned, who approved it and when. It is a record of the plan, not of who really came. Your sign-in and time records show that.</p>
      {all.length === 0 ? <section className="empty"><h2>No approved plans yet</h2><p>When you approve a day, it is kept here to open or download.</p><Link className="button" href="/app">Go to the day</Link></section> : (
        <ul className="record">{all.map((a) => <li key={a.id}>
          <div><strong><Link href={`/app?date=${a.date}`}>{dayText(a.date)}</Link></strong><span>Plan {a.number}, {a.by_name}, {stamp(a.created_at, tz)}</span>{a.state.endsWith("\"closed\":true}") && <span>Center closed</span>}{a.reason && <span>{a.short_minutes > 0 ? `Short for ${hoursText(a.short_minutes / 15)}. ` : ""}Reason: {a.reason}</span>}</div>
          <div className="buttons"><a href={`/api/sheet?as=pdf&approval=${a.id}`} target="_blank">Day sheet<span className="sr">, {dayText(a.date)}, plan {a.number}</span></a><a href={`/api/sheet?as=proof&approval=${a.id}`} download>Every 15 minutes<span className="sr">, {dayText(a.date)}, plan {a.number}</span></a></div>
        </li>)}</ul>)}
    </>
  );
}
