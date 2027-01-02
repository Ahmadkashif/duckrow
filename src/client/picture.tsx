import { hostOf, needs, type Day } from "@/engine";
import { TINTS } from "@/product/colors";
import { childText } from "./words";

const SKIN = ["#F6D3B3", "#8A5A3C", "#E3B083", "#5E3B28", "#C98F63"], HAIR = ["#3A2A1E", "#1F1714", "#7A4A22", "#15110F", "#4A2F1B"];
const SHIRT = ["#E4572E", "#2E86AB", "#F2B705", "#6A9F2B", "#A64AC9", "#E96FA0", "#1B998B"];

function Child({ x, y, k, rest }: { x: number; y: number; k: number; rest: boolean }) {
  const skin = SKIN[(k * 3 + 1) % 5], hair = HAIR[(k * 3 + 1) % 5], shirt = SHIRT[k % 7];
  if (rest) return <g transform={`translate(${x} ${y})`}><rect x="-13" y="-7" width="26" height="9" rx="3" fill="#B7C9E8" /><rect x="-6" y="-10" width="18" height="8" rx="4" fill={shirt} /><circle cx="-8" cy="-7" r="4.500" fill={skin} /><path d="M-12.500-7a4.500 4.500 0 0 1 4.500-4.500v4.500Z" fill={hair} /></g>;
  return <g transform={`translate(${x} ${y})`}><path d="M-3-6v6M3-6v6" stroke="#2B4A63" strokeWidth="3.500" strokeLinecap="round" /><path d="M-6-5v-7a6 6 0 0 1 12 0v7Z" fill={shirt} /><circle cy="-21" r="6" fill={skin} /><path d="M-6.300-20.500a6.300 6.300 0 0 1 12.600 0c-3-.5-4.500-2-5.500-3.500-1.500 2-4 3.300-7.100 3.500Z" fill={hair} /></g>;
}
/** A person of the staff, or the outline of one who is missing. */
export function Adult({ x, y, k, missing }: { x: number; y: number; k: number; missing?: boolean }) {
  const body = "M-11-14v-18a11 11 0 0 1 22 0v18Z";
  if (missing) return <g transform={`translate(${x} ${y})`} fill="#fff" stroke="#B3123C" strokeWidth="2.500" strokeDasharray="4 3"><path d={body} /><circle cy="-54" r="9" /></g>;
  return <g transform={`translate(${x} ${y})`}><path d="M-5-16v15M5-16v15" stroke="#12343B" strokeWidth="6" strokeLinecap="round" /><path d={body} fill="#0E5E6F" /><path d="M-6-14v-17h12v17Z" fill="#F28C28" /><circle cy="-54" r="9" fill={SKIN[k % 5]} /><path d="M-10-52a10 10 0 0 1 20 0c-4 0-8-2-10-6-2 4-6 6-10 6Z" fill={HAIR[(k + 1) % 5]} /></g>;
}
function Toys({ i }: { i: number }) {
  return [
    <g key="0"><path d="M16 88h44v26H16Z" fill="#fff" /><path d="M16 88h44M22 88v26M29 88v26M36 88v26M43 88v26M50 88v26M16 114h44M16 84v36M60 84v36" stroke="#B98A54" strokeWidth="3" fill="none" /></g>,
    <g key="1"><path d="M16 104h16v16H16Z" fill="#E4572E" /><path d="M34 104h16v16H34Z" fill="#2E86AB" /><path d="M25 88h16v16H25Z" fill="#F2B705" /></g>,
    <g key="2"><path d="M18 120 28 74h18l10 46" stroke="#B98A54" strokeWidth="4" fill="none" /><path d="M20 76h34v28H20Z" fill="#fff" stroke="#B98A54" strokeWidth="2" /><circle cx="31" cy="87" r="6" fill="#F2B705" /><path d="M24 100c6-8 14-8 26-2" stroke="#6A9F2B" strokeWidth="4" fill="none" /></g>,
    <g key="3"><path d="M14 72h44v48H14Z" fill="#B98A54" /><path d="M18 76h36v16H18ZM18 97h36v19H18Z" fill="#7A5430" /><path d="M21 78h5v14h-5ZM41 80h6v12h-6Z" fill="#E4572E" /><path d="M28 80h5v12h-5ZM22 101h7v15h-7Z" fill="#F2B705" /><path d="M35 78h4v14h-4ZM32 103h6v13h-6Z" fill="#2E86AB" /></g>,
    <g key="4"><path d="M12 74h52v30H12Z" fill="#22564B" stroke="#B98A54" strokeWidth="3" /><path d="m20 96 6-16 6 16M22 91h8M38 80v16h4a4 4 0 0 0 0-8 4 4 0 0 0 0-8Z" stroke="#fff" strokeWidth="2.200" fill="none" /></g>,
  ][i % 5];
}

/** One room at one time, drawn from the plan: the children, the staff who are there, and the gap when somebody is missing. */
export function RoomPicture({ children, staff, need, rest, i, label }: { children: number; staff: number; need: number; rest: boolean; i: number; label: string }) {
  const lines = children > 16 ? 3 : children > 6 ? 2 : 1, wide = Math.ceil(children / lines), missing = Math.max(0, need - staff), all = staff + missing;
  const short = missing > 0, wall = short ? "#F7C6D0" : TINTS[i % TINTS.length].pale;
  return (
    <svg aria-hidden={!label || undefined} viewBox="0 0 240 176" role="img" aria-label={label} className="room-svg">
      <path d="M0 0h240v122H0Z" fill={wall} /><path d="M0 118h240v58H0Z" fill="#F1E2C9" /><path d="M0 116h240v4H0Z" fill="#fff" />
      <path d="M168 16h56v46h-56Z" fill={rest ? "#37577E" : "#D8F1FA"} stroke="#fff" strokeWidth="5" />{rest ? <path d="M200 27a11 11 0 1 0 8 19 13 13 0 0 1-8-19Z" fill="#FFF3C4" /> : <circle cx="208" cy="32" r="7" fill="#F2B705" />}
      <Toys i={i} />
      {Array.from({ length: all }, (_, k) => <Adult key={k} x={(all > 3 ? 70 : 96) + k * (all > 3 ? 27 : 38)} y={130} k={k + i * 2} missing={k >= staff} />)}
      {Array.from({ length: children }, (_, k) => { const line = Math.floor(k / wide), n = Math.min(wide, children - line * wide); return <Child key={k} x={120 + (k % wide - (n - 1) / 2) * Math.min(rest ? 30 : 24, 216 / wide) + (line % 2) * 5} y={(lines === 1 ? 160 : 146) + line * (lines === 3 ? 13 : 18)} k={k + i * 5} rest={rest} />; })}
    </svg>
  );
}

export type RoomNow = { id: string; name: string; children: number; staff: string[]; need: number; rest: boolean; i: number; joined: string | null;
  /** The largest group allowed, when there are more children than that. */
  over: number | null };
/** Who is in each room at one time. */
export function roomsAt(d: Day, t: number): RoomNow[] {
  const n = needs(d.center)[t];
  return d.center.rooms.map((r, i) => {
    const x = n.rooms.get(r.id), host = r.kids.some((k) => t >= k.from && t < k.to) ? hostOf(d.center.rooms, r, t) : r.id;
    return { id: r.id, name: r.name, i, children: x?.children ?? 0, need: x?.staff ?? 0, over: x && x.groupMax !== null && x.children > x.groupMax ? x.groupMax : null, rest: !!r.nap && t >= r.nap.from && t < r.nap.to, staff: d.center.staff.filter((s) => d.plan.place[s.id]?.[t] === r.id && t >= s.from && t < s.to).map((s) => s.name), joined: host === r.id ? null : d.center.rooms.find((y) => y.id === host)!.name };
  });
}
export const roomLabel = (r: RoomNow) => `${r.name}: ${childText(r.children)}, ${r.staff.length} staff, ${r.need} needed`;
