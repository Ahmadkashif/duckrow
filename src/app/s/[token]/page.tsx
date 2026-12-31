import type { Metadata } from "next";
import { Seen } from "@/client/seen";
import { dayText } from "@/client/words";
import { show } from "@/engine";
import { lastApproval, staffDays, type StaffRow } from "@/product/days";
import { pageShare } from "@/server/page";
import { scoped } from "@/server/scoped";

export const metadata: Metadata = { title: "Your days", robots: "noindex" };

export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params;
  const { row, workspaceName, workspaceId } = await pageShare<StaffRow & { seen: string | null }>("staff", token);
  const data = scoped(workspaceId), { days, today, now } = staffDays(data, workspaceName, row.id);
  return (
    <main className="mine">
      <p>{workspaceName}</p><h1>{row.name}</h1>
      {days.length === 0 && <p className="note">No approved days yet. This page shows your day as soon as it is approved, so keep the link.</p>}
      {days.map((d) => { const last = lastApproval({ data }, d.date); return (
        <section key={d.date} aria-label={dayText(d.date)}><h2>{dayText(d.date)}{d.date === today && ", today"}</h2>
          {d.blocks.length ? <ol className="mine-blocks">{d.blocks.map((b) => <li key={b.from} data-at={b.at === "break" ? "break" : undefined} aria-current={d.date === today && now >= b.from && now < b.to ? "time" : undefined}><span>{show(b.from)}<small>to {show(b.to)}</small></span><div><strong>{b.name}</strong>{b.with.length > 0 && <small>With {b.with.join(", ")}</small>}</div></li>)}</ol> : <p>{d.closed ? "The center is closed this day." : "You are not on the plan this day."}</p>}
          <Seen token={token} date={d.date} seen={row.seen === last?.id} />
        </section>); })}
      <p className="hint">If something is wrong, tell your director. Only they can change the plan.</p>
    </main>
  );
}
