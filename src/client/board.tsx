"use client";
import { useMemo } from "react";
import { blocks, check, needs, show, type Day } from "@/engine";
import { TINTS } from "@/product/colors";
import { placeName } from "@/product/view";
import { childText, short } from "./words";

export const frame = (d: Day) => ({ from: Math.min(d.center.open, ...d.center.staff.filter((s) => s.to > s.from).map((s) => s.from)), to: Math.max(d.center.close, ...d.center.staff.map((s) => s.to)) });

export function Hours({ from, to }: { from: number; to: number }) {
  return <div className="hours" aria-hidden="true">{Array.from({ length: Math.floor((to - from) / 4) + 1 }, (_, k) => Math.ceil(from / 4) * 4 + k * 4).filter((t) => t < to).map((t) => <span key={t} data-half={(t / 4) % 2 || undefined} style={{ left: `${(t - from) / (to - from) * 100}%` }}>{short(t)}</span>)}</div>;
}

/** The rooms over the day: one strip each, with what is short in red. */
export function RoomStrips({ day, at, onRoom }: { day: Day; at?: number; onRoom?: (id: string) => void }) {
  const { from, to } = frame(day), wide = to - from;
  const rows = useMemo(() => {
    const all = needs(day.center), { counts, shorts } = check(day.center, day.plan);
    return day.center.rooms.map((r, i) => {
      const parts: { from: number; to: number; text: string; bad: boolean; empty: boolean }[] = [];
      for (let t = from; t < to; t++) {
        const n = all[t].rooms.get(r.id), staff = counts[t].get(r.id) ?? 0, bad = shorts.some((s) => s.room === r.id && t >= s.from && t < s.to), over = !!n && n.groupMax !== null && n.children > n.groupMax, text = !n ? "" : over && staff >= n.staff ? `${n.children} children, limit ${n.groupMax}` : `${staff}/${n.staff}`;
        const last = parts.at(-1);
        if (last && last.text === text && last.bad === bad) last.to++; else parts.push({ from: t, to: t + 1, text, bad, empty: !n });
      }
      const mine = shorts.filter((s) => s.room === r.id), gaps = mine.filter((s) => s.kind !== "group"), large = mine.filter((s) => s.kind === "group"), times = (l: typeof mine) => l.map((g) => `${show(g.from)} to ${show(g.to)}`).join(", ");
      return { r, i, parts, say: mine.length ? [gaps.length && `Short ${times(gaps)}`, large.length && `Group too large ${times(large)}`].filter(Boolean).join(". ") : `Covered all day, up to ${childText(Math.max(0, ...all.map((n) => n.rooms.get(r.id)?.children ?? 0)))}` };
    });
  }, [day, from, to]);
  return (
    <div className="strips">
      <div className="strip-head"><span /><Hours from={from} to={to} /></div>
      <ul>{rows.map(({ r, i, parts, say }) => (
        <li key={r.id} className="strip">
          {onRoom ? <button type="button" className="strip-name" onClick={() => onRoom(r.id)}><i style={{ background: TINTS[i % 8].deep }} />{r.name}</button> : <span className="strip-name"><i style={{ background: TINTS[i % 8].deep }} />{r.name}</span>}
          <div className="strip-line">
            <span className="sr">{say}</span>
            {parts.map((p) => !p.empty && <span key={p.from} aria-hidden="true" data-bad={p.bad || undefined} data-tiny={p.to - p.from < 3 || undefined} style={{ left: `${(p.from - from) / wide * 100}%`, width: `${(p.to - p.from) / wide * 100}%`, background: p.bad ? undefined : TINTS[i % 8].pale }}>{p.text}</span>)}
            {at !== undefined && at >= from && at <= to && <b className="now" style={{ left: `${(at - from) / wide * 100}%` }} />}
          </div>
        </li>
      ))}</ul>
    </div>
  );
}

/** The staff over the day: each person's rooms, breaks and free time. */
export function StaffStrips({ day, at, onStaff }: { day: Day; at?: number; onStaff?: (id: string) => void }) {
  const { from, to } = frame(day), wide = to - from;
  const list = [...day.center.staff].sort((a, b) => Number(a.reserve) - Number(b.reserve) || a.from - b.from);
  return (
    <div className="strips staff-strips">
      <div className="strip-head"><span /><Hours from={from} to={to} /></div>
      <ul>{list.map((s) => {
        const all = blocks(day.plan, s.id), was = day.hours[s.id], out = s.to <= s.from;
        const say = out ? "Out today" : all.map((b) => `${show(b.from)} ${placeName(day, b.at)}`).join(", ");
        const missed = day.plan.missed.some((m) => m.staff === s.id);
        return (
          <li key={s.id} className="strip" data-out={out || undefined}>
            {onStaff ? <button type="button" className="strip-name" onClick={() => onStaff(s.id)}>{s.name}{missed && <em>No break</em>}</button> : <span className="strip-name">{s.name}</span>}
            <div className="strip-line">
              <span className="sr">{say}</span>
              {out && was && <span className="out" aria-hidden="true" style={{ left: `${(was.from - from) / wide * 100}%`, width: `${(was.to - was.from) / wide * 100}%` }}>Out</span>}
              {all.map((b) => {
                const i = day.center.rooms.findIndex((r) => r.id === b.at);
                return <span key={b.from} aria-hidden="true" title={`${placeName(day, b.at)}, ${show(b.from)} to ${show(b.to)}`} data-at={i < 0 ? b.at : "room"} data-tiny={b.to - b.from < 4 || undefined} style={{ left: `${(b.from - from) / wide * 100}%`, width: `${(b.to - b.from) / wide * 100}%`, ...(i >= 0 && { background: TINTS[i % 8].pale, borderLeftColor: TINTS[i % 8].deep }) }}>{b.at === "free" ? "Free" : placeName(day, b.at)}</span>;
              })}
              {at !== undefined && at >= from && at <= to && <b className="now" style={{ left: `${(at - from) / wide * 100}%` }} />}
            </div>
          </li>
        );
      })}</ul>
    </div>
  );
}
