"use client";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { DAYS } from "./words";
import { type Kids, show, STATES, type StateId } from "@/engine";

/** A choice of times in steps of 15 minutes. */
export function Time({ label, value, set, from = 20, to = 88, hide }: { label: string; value: number; set: (t: number) => void; from?: number; to?: number; hide?: boolean }) {
  const a = Math.min(from, value), z = Math.max(to, value);
  return <label className="time"><span className={hide ? "sr" : undefined}>{label}</span><select value={value} onChange={(e) => set(Number(e.target.value))}>{Array.from({ length: z - a + 1 }, (_, k) => <option key={k} value={a + k}>{show(a + k)}</option>)}</select></label>;
}

export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={box} className="sheet" aria-labelledby="sheet-title" onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === box.current) close(); }}>
      <div className="sheet-in">
        <div className="sheet-head"><h2 id="sheet-title" tabIndex={-1}>{title}</h2><button type="button" className="quiet" onClick={close}>Close</button></div>
        {children}
      </div>
    </dialog>
  );
}

export function Days({ value, set, of }: { value: number[]; set: (d: number[]) => void; of: string }) {
  return <div className="days" role="group" aria-label={`Days for ${of}`}>{DAYS.map((d, i) => <label key={d}><input type="checkbox" checked={value.includes(i + 1)} onChange={(e) => set(e.target.checked ? [...value, i + 1].sort() : value.filter((x) => x !== i + 1))} /><span>{d}</span></label>)}</div>;
}

export type KidsLine = Kids & { days?: number[] };
/** Children of a room: how many, how old, from when to when. */
export function KidsRows({ state, value, set, open, close, days }: { state: StateId; value: KidsLine[]; set: (v: KidsLine[]) => void; open: number; close: number; days?: boolean }) {
  const change = (i: number, x: Partial<KidsLine>) => set(value.map((v, k) => (k === i ? { ...v, ...x } : v)));
  const last = value.at(-1);
  return (
    <div className="lines">
      {value.map((v, i) => (
        <fieldset key={i} className="line">
          <legend className="sr">Children, line {i + 1}</legend>
          <label className="time"><span>Children</span><input type="number" inputMode="numeric" min={0} max={200} value={v.count} onChange={(e) => change(i, { count: Math.max(0, Math.min(200, Math.round(Number(e.target.value)))) })} /></label>
          <label className="time"><span>Age</span><select value={v.band} onChange={(e) => change(i, { band: e.target.value })}>{STATES[state].bands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <Time label="From" value={v.from} set={(from) => change(i, { from })} from={open} to={close} />
          <Time label="Until" value={v.to} set={(to) => change(i, { to })} from={open} to={close} />
          {days && v.days && <Days of={`line ${i + 1}`} value={v.days} set={(d) => change(i, { days: d })} />}
          <button type="button" className="quiet" onClick={() => set(value.filter((_, k) => k !== i))}>Remove<span className="sr"> line {i + 1}</span></button>
        </fieldset>
      ))}
      <button type="button" className="secondary small" onClick={() => set([...value, { band: last?.band ?? STATES[state].bands[3].id, count: 1, from: last?.from ?? open, to: last?.to ?? close, ...(days && { days: last?.days ?? [1, 2, 3, 4, 5] }) }])}>Add children{value.length > 0 && " with another age or time"}</button>
    </div>
  );
}

export function Copy({ text, children = "Copy", label }: { text: string; children?: string; label?: string }) {
  const [say, setSay] = useState("");
  return <span className="copy"><button type="button" className="secondary small" aria-label={label} onClick={async () => { try { await navigator.clipboard.writeText(text); setSay("Copied"); } catch { setSay("Select the text and copy it"); } }}>{children}</button><span role="status">{say}</span></span>;
}
