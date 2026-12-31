import type { Metadata } from "next";
import { CenterForm } from "@/client/setup";
import { readCenter, readRooms } from "@/product/center";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Your center" };

export default async function Page() {
  const ws = await pageWorkspace(), center = readCenter(ws);
  return <div className="narrow"><h1>{center ? "Your center" : "Tell us about your center"}</h1>{!center && <p>Three short steps: the center, its rooms, its staff. Then the first day is planned.</p>}<CenterForm center={center} name={ws.name} next={center && readRooms(ws).length ? undefined : "/app/rooms"} /></div>;
}
