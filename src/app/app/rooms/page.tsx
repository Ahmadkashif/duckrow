import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RoomCard, RoomForm, SignInReader } from "@/client/setup";
import { childText, daysText } from "@/client/words";
import { show } from "@/engine";
import { readCenter, readPeople, readRooms } from "@/product/center";
import { TINTS } from "@/product/colors";
import { bandName } from "@/product/shapes";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Rooms" };

export default async function Page() {
  const ws = await pageWorkspace(), center = readCenter(ws);
  if (!center) redirect("/app/center");
  const rooms = readRooms(ws), staff = readPeople(ws).length;
  return (
    <>
      <div className="title-row"><h1>Rooms</h1>{rooms.length > 0 && !staff && <Link className="button" href="/app/staff">Next: add staff</Link>}</div>
      <p>The children you expect in a usual week. A change here changes the days ahead that you have not touched yet.</p>
      {rooms.length > 0 && <ul className="room-cards">{rooms.map((r, i) => (
        <li key={r.id} style={{ borderTopColor: TINTS[i % 8].deep }}><RoomCard center={center} room={r}><h2>{r.name}</h2>
          <ul>{r.usual.map((u, k) => <li key={k}>{childText(u.count)}, {bandName(center.state, u.band).toLowerCase()}, {show(u.from)} to {show(u.to)}, {daysText(u.days)}</li>)}{!r.usual.length && <li>No children yet. Choose Change to add them.</li>}</ul>
          <p>{r.nap ? `Nap ${show(r.nap.from)} to ${show(r.nap.to)}` : "No nap time"}{r.own && `. Your own limit: one adult for ${childText(r.own)}`}</p></RoomCard></li>
      ))}</ul>}
      <div className="two">
        <section aria-labelledby="add"><h2 id="add">Add a room</h2><RoomForm center={center} /></section>
        {rooms.length > 0 && <section aria-labelledby="signs"><h2 id="signs">Fill in from your sign-in times</h2><SignInReader center={center} rooms={rooms} /></section>}
      </div>
    </>
  );
}
