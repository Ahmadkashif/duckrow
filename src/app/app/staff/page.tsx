import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShareLink } from "@/client/account-forms";
import { StaffCard, StaffForm, StaffPaste } from "@/client/setup";
import { stamp } from "@/client/words";
import { readCenter, readPeople, readRooms } from "@/product/center";
import { pageWorkspace } from "@/server/page";
import { getShare } from "@/server/share";

export const metadata: Metadata = { title: "Staff" };

export default async function Page() {
  const ws = await pageWorkspace(), center = readCenter(ws);
  if (!center) redirect("/app/center");
  const rooms = readRooms(ws).map(({ id, name }) => ({ id, name })), people = readPeople(ws);
  const seen = new Map(ws.data.list<{ id: string; seen_at: string | null }>("staff").map((s) => [s.id, s.seen_at]));
  return (
    <>
      <div className="title-row"><h1>Staff</h1>{people.length > 0 && rooms.length > 0 && <Link className="button" href="/app">See the plan</Link>}</div>
      {people.length > 0 && <ul className="people">{people.map((p) => (
        <li key={p.id} id={p.id}><StaffCard center={center} rooms={rooms} person={p}>
          <p>{p.rooms.length ? `Works in ${p.rooms.map((id) => rooms.find((r) => r.id === id)?.name).join(", ")}` : "Works in all rooms"}. {p.lead ? "May lead a group." : "Assistant."} {[p.phone, p.email].filter(Boolean).join(", ")}</p>
          <h3>Their own page</h3><p>Shows {p.name.split(" ")[0]} their approved days, without an account. {seen.get(p.id) ? `Last said "seen" ${stamp(seen.get(p.id)!, center.tz)}.` : ""}</p>
          <ShareLink kind="staff" id={p.id} link={getShare(ws, "staff", p.id)} />
        </StaffCard></li>
      ))}</ul>}
      <div className="two">
        <section aria-labelledby="paste-h"><h2 id="paste-h">Paste a list</h2><StaffPaste center={center} rooms={rooms} /></section>
        <section aria-labelledby="one"><h2 id="one">Add one person</h2><StaffForm center={center} rooms={rooms} /></section>
      </div>
    </>
  );
}
