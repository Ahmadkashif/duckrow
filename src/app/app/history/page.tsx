import type { Metadata } from "next";
import { dayText, stamp } from "@/client/words";
import { readCenter } from "@/product/center";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "History" };

const WORDS: Record<string, string> = {
  "center.made": "Set up the center", "center.changed": "Changed the center", "room.added": "Added a room", "room.changed": "Changed a room", "room.removed": "Removed a room",
  "staff.added": "Added staff", "staff.changed": "Changed staff", "staff.removed": "Removed staff", "day.changed": "Changed a day", "day.undone": "Undid a change", "day.approved": "Approved a day",
  "link.made": "Made a staff link", "link.stopped": "Switched off a staff link", "workspace.exported": "Downloaded everything",
};
const words = (a: string) => WORDS[a] ?? a[0].toUpperCase() + a.slice(1).replace(/[._]/g, " ");
const DAY = /^(\d{4}-\d\d-\d\d)(.*)$/;
/** "2026-12-30: Ana called out" becomes "Wednesday, December 30: Ana called out". */
const about = (s: string) => { const m = DAY.exec(s); return m ? dayText(m[1]) + m[2] : s; };

export default async function Page() {
  const ws = await pageWorkspace(), tz = readCenter(ws)?.tz ?? "America/New_York";
  return (
    <>
      <h1>History</h1>
      <p>The last 200 changes in this workspace. The full record is in the export.</p>
      <ul className="history">{history(ws.id, { count: 200 }).map((h) => (
        <li key={h.id}><strong>{words(h.action)}{h.subject && !h.action.startsWith("link.") && `: ${about(h.subject)}`}</strong><span>{h.user_name}, <time dateTime={h.at}>{stamp(h.at, tz)}</time></span></li>
      ))}</ul>
    </>
  );
}
