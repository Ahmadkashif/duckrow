"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { expect as expected, readSignIns, readStaff, show, showMinutes, type SignIns, STATES, type StateId } from "@/engine";
import { type CenterFacts, type Person, type Room, ZONES } from "@/product/view";
import { Days, KidsRows, Time } from "./bits";
import { send } from "./send";
import { childText, daysText, plural } from "./words";

const all = [1, 2, 3, 4, 5];
const LUNCH = [0, 2, 3, 4];
const lunchText = (n: number) => (n ? `${n * 15} minutes` : "None");

/** Runs a change, then loads the page's data again. */
function useSave() {
  const router = useRouter(), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const run = async (what: () => Promise<unknown>, then?: () => void) => {
    setBusy(true); setError("");
    try { await what(); then?.(); router.refresh(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return { busy, error, run, router };
}

export function CenterForm({ center, name, next }: { center: CenterFacts | null; name: string; next?: string }) {
  const [c, setC] = useState<CenterFacts>(center ?? { name, state: "FL", tz: "America/New_York", open: 26, close: 72, lunch: { slots: 2, from: 44, to: 58, over: 24 }, rests: 0, breaksInside: false });
  const { busy, error, run, router } = useSave(), [say, setSay] = useState(""), [picked, setPicked] = useState(!!center);
  const set = (x: Partial<CenterFacts>) => { setSay(""); setC({ ...c, ...x }); }, s = STATES[c.state];
  return (
    <form className="facts" onSubmit={(e) => { e.preventDefault(); void run(() => send("/api/center", c, "PUT"), () => { setSay("Saved."); if (next) router.push(next); }); }}>
      <p data-part="field"><label htmlFor="c-name">Name of the center</label><input id="c-name" required maxLength={120} value={c.name} onChange={(e) => set({ name: e.target.value })} /></p>
      <div className="pair">
        <label className="time"><span>State</span><select required value={picked ? c.state : ""} onChange={(e) => { const state = e.target.value as StateId; setPicked(true); set({ state, tz: ZONES[state][0].id as CenterFacts["tz"] }); }}>{!picked && <option value="" disabled>Choose</option>}{Object.values(STATES).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label className="time"><span>Time zone</span><select disabled={!picked} value={picked ? c.tz : ""} onChange={(e) => set({ tz: e.target.value as CenterFacts["tz"] })}>{!picked && <option value="">State first</option>}{ZONES[c.state].map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
      </div>
      <div className="note">{picked && <p>Duckrow plans with the {s.name} rules we read on {s.read}: {s.sources.map((x, i) => <span key={x.id}>{i > 0 && ", "}<a href={x.url} target="_blank" rel="noreferrer">{x.name}</a> ({x.version})</span>)}. {s.notCovered}</p>}<p>Duckrow knows the rules of Florida, Virginia and Iowa. It can&apos;t plan for a center in another state yet.</p></div>
      <div className="pair"><Time label="Opens" value={c.open} set={(open) => set({ open })} from={16} to={48} /><Time label="Closes" value={c.close} set={(close) => set({ close })} from={48} to={92} /></div>
      <fieldset><legend>Breaks</legend>
        <div className="pair three">
          <label className="time"><span>Lunch break</span><select value={c.lunch.slots} onChange={(e) => set({ lunch: { ...c.lunch, slots: Number(e.target.value) } })}>{LUNCH.map((n) => <option key={n} value={n}>{lunchText(n)}</option>)}</select></label>
          <Time label="Not before" value={c.lunch.from} set={(from) => set({ lunch: { ...c.lunch, from } })} from={36} to={64} />
          <Time label="Over by" value={c.lunch.to} set={(to) => set({ lunch: { ...c.lunch, to } })} from={44} to={72} />
        </div>
        <div className="pair">
          <label className="time"><span>For shifts longer than</span><select value={c.lunch.over} onChange={(e) => set({ lunch: { ...c.lunch, over: Number(e.target.value) } })}>{[16, 20, 24, 28, 32].map((n) => <option key={n} value={n}>{n / 4} hours</option>)}</select></label>
          <label className="time"><span>Short rests of 15 minutes</span><select value={c.rests} onChange={(e) => set({ rests: Number(e.target.value) })}><option value={0}>None</option><option value={1}>One</option><option value={2}>Two</option></select></label>
        </div>
        <label className="tick"><input type="checkbox" checked={c.breaksInside} onChange={(e) => set({ breaksInside: e.target.checked })} /><span>Staff stay in the building on a break and can be called back at once</span></label>
        <p className="hint">These are your own rules for breaks. Check the labor law that applies to you.</p>
      </fieldset>
      <p role="alert" className="error">{error}</p><p role="status" className="good">{say}</p>
      <button type="submit" disabled={busy}>{next ? "Save and add rooms" : "Save"}</button>
    </form>
  );
}

const AGES: Record<StateId, string[]> = { FL: ["0", "1", "2", "3"], VA: ["0", "16", "2", "3"], IA: ["0", "18", "2", "3"] };
export function RoomForm({ center, room, done }: { center: CenterFacts; room?: Room; done?: () => void }) {
  const blank = (): Omit<Room, "id"> => ({ name: "", usual: [{ band: AGES[center.state][2], count: 10, from: Math.max(center.open, 32), to: Math.min(center.close, 68), days: all }], nap: { from: 50, to: 58 }, own: null });
  const [r, setR] = useState<Omit<Room, "id">>(room ?? blank()), { busy, error, run } = useSave();
  const set = (x: Partial<Room>) => setR({ ...r, ...x });
  return (
    <form className="facts" onSubmit={(e) => { e.preventDefault(); void run(() => send(room ? `/api/rooms/${room.id}` : "/api/rooms", r, room ? "PATCH" : "POST"), () => { if (!room) setR(blank()); done?.(); }); }}>
      <p data-part="field"><label htmlFor={`n-${room?.id ?? "new"}`}>Room name</label><input id={`n-${room?.id ?? "new"}`} required maxLength={60} value={r.name} onChange={(e) => set({ name: e.target.value })} /></p>
      <fieldset><legend>Children in a usual week</legend><KidsRows days state={center.state} open={center.open} close={center.close} value={r.usual} set={(v) => set({ usual: v.map((x) => ({ ...x, days: x.days ?? all })) })} /></fieldset>
      <label className="tick"><input type="checkbox" checked={!!r.nap} onChange={(e) => set({ nap: e.target.checked ? { from: 50, to: 58 } : null })} /><span>This room has a nap time</span></label>
      {r.nap && <div className="pair"><Time label="Nap from" value={r.nap.from} set={(from) => set({ nap: { ...r.nap!, from } })} from={center.open} to={center.close} /><Time label="Nap until" value={r.nap.to} set={(to) => set({ nap: { ...r.nap!, to } })} from={center.open} to={center.close} /></div>}
      <label className="time"><span>Your own stricter limit</span><select value={r.own ?? ""} onChange={(e) => set({ own: e.target.value ? Number(e.target.value) : null })}><option value="">Use the state&apos;s rule</option>{Array.from({ length: 24 }, (_, k) => <option key={k} value={k + 1}>One adult for {childText(k + 1)}</option>)}</select></label>
      <p role="alert" className="error">{error}</p>
      <div className="buttons"><button type="submit" disabled={busy}>{room ? "Save room" : "Add room"}</button>{done && <button type="button" className="quiet" onClick={done}>Cancel</button>}</div>
    </form>
  );
}

export function RoomCard({ center, room, children }: { center: CenterFacts; room: Room; children: React.ReactNode }) {
  const [edit, setEdit] = useState(false), [sure, setSure] = useState(false), { busy, error, run } = useSave();
  if (edit) return <RoomForm center={center} room={room} done={() => setEdit(false)} />;
  return (
    <>{children}
      <p role="alert" className="error">{error}</p>
      <div className="buttons">{sure ? <><span>Remove {room.name}?</span><button type="button" className="danger small" disabled={busy} onClick={() => run(() => send(`/api/rooms/${room.id}`, {}, "DELETE"))}>Yes, remove</button><button type="button" className="quiet" onClick={() => setSure(false)}>Keep it</button></>
        : <><button type="button" className="secondary small" onClick={() => setEdit(true)}>Change<span className="sr"> {room.name}</span></button><button type="button" className="quiet" onClick={() => setSure(true)}>Remove<span className="sr"> {room.name}</span></button></>}</div>
    </>
  );
}

/** Reads sign-in times in the browser. Only headcounts are sent. */
export function SignInReader({ center, rooms }: { center: CenterFacts; rooms: Room[] }) {
  const [text, setText] = useState(""), [got, setGot] = useState<{ signIns: SignIns; skipped: { line: number; text: string; why: string }[] } | null>(null), [problem, setProblem] = useState("");
  const [link, setLink] = useState<Record<string, { room: string; band: string }>>({}), { busy, error, run } = useSave(), [say, setSay] = useState("");
  const names = got ? [...new Set(got.signIns.map((s) => s.room))] : [];
  const read = (t: string) => {
    const r = readSignIns(t); setSay(""); setProblem(r.problem ?? ""); setGot(r.problem ? null : r);
    setLink(Object.fromEntries([...new Set(r.signIns.map((s) => s.room))].map((n) => { const m = rooms.find((x) => x.name.toLowerCase() === n.toLowerCase()); return [n, { room: m?.id ?? "", band: m?.usual[0]?.band ?? AGES[center.state][2] }]; })));
  };
  const usual = (n: string) => all.flatMap((d) => expected(got!.signIns, n, d).map((x) => ({ ...x, band: link[n].band, days: [d] }))).filter((x) => x.count > 0 && x.to > x.from);
  const chosen = names.filter((n) => link[n]?.room), twice = new Set(chosen.map((n) => link[n].room)).size < chosen.length;
  return (
    <div className="reader">
      <p>Use the sign-in report from your childcare software. It needs a heading for room, date, in and out. The file is read on this computer. Names are not read or kept, only how many children were there.</p>
      <div className="buttons"><label className="button secondary small file">Choose a CSV file<input type="file" accept=".csv,text/csv,text/plain" className="sr" onChange={async (e) => { const f = e.target.files?.[0]; if (f) read(await f.text()); e.target.value = ""; }} /></label></div>
      <p data-part="field"><label htmlFor="signins">Or paste the lines</label><textarea id="signins" rows={5} value={text} placeholder={"Room, Date, In, Out\nTurtles, 12/8/2026, 7:42 AM, 5:10 PM"} onChange={(e) => setText(e.target.value)} /></p>
      <button type="button" className="secondary small" disabled={!text.trim()} onClick={() => read(text)}>Read the lines</button>
      <p role="alert" className="error">{problem || error}</p><p role="status" className="good">{say}</p>
      {got && <>
        <h3>{plural(got.signIns.length, "stay")} read{got.skipped.length > 0 && `, ${plural(got.skipped.length, "line")} left out`}</h3>
        {got.skipped.length > 0 && <details><summary>Lines left out</summary><ul>{got.skipped.slice(0, 30).map((s) => <li key={s.line}>Line {s.line}: {s.text}. {s.why}.</li>)}</ul></details>}
        <ul className="matches">{names.map((n) => <li key={n}><strong>{n}</strong>
          <label className="time"><span>Is this room</span><select value={link[n].room} onChange={(e) => setLink({ ...link, [n]: { room: e.target.value, band: rooms.find((r) => r.id === e.target.value)?.usual[0]?.band ?? link[n].band } })}><option value="">Leave out</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <label className="time"><span>Age of the group</span><select value={link[n].band} onChange={(e) => setLink({ ...link, [n]: { ...link[n], band: e.target.value } })}>{STATES[center.state].bands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label></li>)}</ul>
        <p className="hint">For each weekday we take the most children seen at each time in the last four weeks. If a room has mixed ages, choose the youngest, then correct the lines.</p>
        {twice && <p className="error">Two names point to the same room. Leave one out.</p>}
        <button type="button" disabled={busy || !chosen.length || twice} onClick={() => run(async () => { for (const n of chosen) { const lines = usual(n); if (lines.length > 60) throw new Error(`${n} has too many different times. Use fewer weeks.`); await send(`/api/rooms/${link[n].room}`, { usual: lines }, "PATCH"); } }, () => { setGot(null); setText(""); setSay(`The usual week of ${plural(chosen.length, "room")} was filled in.`); })}>Fill in the usual week</button>
      </>}
    </div>
  );
}

const blankPerson = (c: CenterFacts): Omit<Person, "id"> => ({ name: "", home: null, rooms: [], lead: true, reserve: false, shifts: [{ from: Math.max(c.open, 32), to: Math.min(c.close, 66), days: all }], lunch: null, phone: "", email: "" });
export function StaffForm({ center, rooms, person, done }: { center: CenterFacts; rooms: Pick<Room, "id" | "name">[]; person?: Person; done?: () => void }) {
  const [p, setP] = useState<Omit<Person, "id">>(person ?? blankPerson(center)), { busy, error, run } = useSave(), key = person?.id ?? "new";
  const set = (x: Partial<Person>) => setP({ ...p, ...x });
  const shift = (i: number, x: Partial<Person["shifts"][number]>) => set({ shifts: p.shifts.map((s, k) => (k === i ? { ...s, ...x } : s)) });
  const { id: _, ...body } = p as Person;
  return (
    <form className="facts" onSubmit={(e) => { e.preventDefault(); void run(() => (person ? send(`/api/staff/${person.id}`, body, "PATCH") : send("/api/staff", { staff: [body] })), () => { if (!person) setP(blankPerson(center)); done?.(); }); }}>
      <p data-part="field"><label htmlFor={`p-${key}`}>Name</label><input id={`p-${key}`} required maxLength={80} value={p.name} onChange={(e) => set({ name: e.target.value })} /></p>
      <fieldset><legend>Usual shifts</legend>
        {p.shifts.map((s, i) => <div key={i} className="line"><Time label="Starts" value={s.from} set={(from) => shift(i, { from })} from={center.open - 4} to={center.close} /><Time label="Ends" value={s.to} set={(to) => shift(i, { to })} from={center.open} to={center.close + 4} /><Days of={`shift ${i + 1}`} value={s.days} set={(days) => shift(i, { days })} />{p.shifts.length > 1 && <button type="button" className="quiet" onClick={() => set({ shifts: p.shifts.filter((_, k) => k !== i) })}>Remove<span className="sr"> shift {i + 1}</span></button>}</div>)}
        {p.shifts.length < 5 && <button type="button" className="secondary small" onClick={() => { const used = p.shifts.flatMap((s) => s.days), left = all.filter((d) => !used.includes(d)); set({ shifts: [...p.shifts, { ...p.shifts.at(-1)!, days: left }] }); }}>Add other hours on some days</button>}
      </fieldset>
      <label className="time"><span>Own room</span><select value={p.home ?? ""} onChange={(e) => set({ home: e.target.value || null })}><option value="">None, covers where needed</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      <fieldset><legend>May work in</legend><label className="tick"><input type="checkbox" checked={!p.rooms.length} onChange={(e) => set({ rooms: e.target.checked ? [] : rooms.map((r) => r.id) })} /><span>All rooms</span></label>
        {p.rooms.length > 0 && <div className="ticks">{rooms.map((r) => <label key={r.id} className="tick"><input type="checkbox" checked={p.rooms.includes(r.id)} onChange={(e) => set({ rooms: e.target.checked ? [...p.rooms, r.id] : p.rooms.filter((x) => x !== r.id) })} /><span>{r.name}</span></label>)}</div>}</fieldset>
      <label className="tick"><input type="checkbox" checked={p.lead} onChange={(e) => set({ lead: e.target.checked })} /><span>{center.state === "VA" ? "Qualified as a program leader" : "May lead a group"}</span></label>
      <label className="tick"><input type="checkbox" checked={p.reserve} onChange={(e) => set({ reserve: e.target.checked })} /><span>Only counts in a room when nobody else is free, like a director</span></label>
      <label className="time"><span>Lunch break</span><select value={p.lunch ?? ""} onChange={(e) => set({ lunch: e.target.value === "" ? null : Number(e.target.value) })}><option value="">As set for the center</option>{LUNCH.map((n) => <option key={n} value={n}>{lunchText(n)}</option>)}</select></label>
      <div className="pair"><p data-part="field"><label htmlFor={`ph-${key}`}>Phone</label><input id={`ph-${key}`} type="tel" maxLength={40} value={p.phone} onChange={(e) => set({ phone: e.target.value })} /></p><p data-part="field"><label htmlFor={`em-${key}`}>Email</label><input id={`em-${key}`} type="email" maxLength={200} value={p.email} onChange={(e) => set({ email: e.target.value })} /></p></div>
      <p role="alert" className="error">{error}</p>
      <div className="buttons"><button type="submit" disabled={busy || p.shifts.some((s) => !s.days.length)}>{person ? "Save" : "Add person"}</button>{done && <button type="button" className="quiet" onClick={done}>Cancel</button>}</div>
    </form>
  );
}

export function StaffCard({ center, rooms, person, children }: { center: CenterFacts; rooms: Pick<Room, "id" | "name">[]; person: Person; children: React.ReactNode }) {
  const [edit, setEdit] = useState(false), [sure, setSure] = useState(false), { busy, error, run } = useSave();
  if (edit) return <StaffForm center={center} rooms={rooms} person={person} done={() => setEdit(false)} />;
  return (
    <details><summary><strong>{person.name}</strong><span>{person.shifts.map((s) => `${show(s.from)} to ${show(s.to)}, ${daysText(s.days)}`).join("; ") || "No shifts"}</span><span>{person.home ? rooms.find((r) => r.id === person.home)?.name : person.reserve ? "Only when needed" : "Covers"}</span></summary>
      <div className="person-more">{children}<p role="alert" className="error">{error}</p>
        <div className="buttons">{sure ? <><span>Remove {person.name}? Approved plans keep their name.</span><button type="button" className="danger small" disabled={busy} onClick={() => run(() => send(`/api/staff/${person.id}`, {}, "DELETE"))}>Yes, remove</button><button type="button" className="quiet" onClick={() => setSure(false)}>Keep</button></>
          : <><button type="button" className="secondary small" onClick={() => setEdit(true)}>Change</button><button type="button" className="quiet" onClick={() => setSure(true)}>Remove</button></>}</div></div>
    </details>
  );
}

/** A pasted staff list: shown first, saved when the person says it is right. */
export function StaffPaste({ center, rooms }: { center: CenterFacts; rooms: Pick<Room, "id" | "name">[] }) {
  const [text, setText] = useState(""), [got, setGot] = useState<ReturnType<typeof readStaff> | null>(null), [left, setLeft] = useState(0), { busy, error, run } = useSave();
  return (
    <div className="reader">
      <p data-part="field"><label htmlFor="paste">Paste your staff list, one person on each line</label><textarea id="paste" rows={6} value={text} placeholder={`Ana Ruiz, 7:00 to 3:30, ${rooms[0]?.name ?? "Turtles"}, lead\nBo Chen, 8:30 to 5:30, floater`} onChange={(e) => { setText(e.target.value); setGot(null); }} aria-describedby="paste-hint" /><small id="paste-hint">Name, hours and room, in any order after the name. From a spreadsheet is fine.</small></p>
      {!got && left > 0 && <p role="status">{left === 1 ? "One line was" : `${left} lines were`} not added. Correct {left === 1 ? "it" : "them"} here and read the list again.</p>}
      {!got && <button type="button" disabled={!text.trim()} onClick={() => { setLeft(0); setGot(readStaff(text, rooms)); }}>Read the list</button>}
      {got && <>
        {got.skipped.length > 0 && <div className="alarm"><h3>Not read</h3><p>These people are not in the plan until you correct their line.</p><ul>{got.skipped.map((s) => <li key={s.line}>Line {s.line}, &quot;{s.text}&quot;: {s.why}.</li>)}</ul></div>}
        {got.staff.length > 0 && <><h3>Is this right?</h3><p>&quot;May lead&quot; means qualified to lead a group. Write &quot;assistant&quot; for those who are not.</p><ul className="read">{got.staff.map((s, i) => <li key={i}><strong>{s.name}</strong> {showMinutes(s.typed[0])} to {showMinutes(s.typed[1])}{(s.typed[0] !== s.from * 15 || s.typed[1] !== s.to * 15) && ` (planned ${show(s.from)} to ${show(s.to)})`}, {daysText(s.days ?? all)}, {s.reserve ? "only when needed" : rooms.find((r) => r.id === s.room)?.name ?? "covers where needed"}, {s.lead ? "may lead" : "assistant"} <button type="button" className="quiet" onClick={() => setGot({ ...got, staff: got.staff.filter((_, k) => k !== i) })}>Leave out<span className="sr"> {s.name}</span></button></li>)}</ul>
          <button type="button" disabled={busy} onClick={() => run(() => send("/api/staff", { staff: got.staff.map((s) => ({ ...blankPerson(center), name: s.name, home: s.room, lead: s.lead, reserve: s.reserve, shifts: [{ from: s.from, to: s.to, days: s.days ?? all }] })) }), () => { setLeft(got.skipped.length); setGot(null); setText(got.skipped.map((s) => s.text).join("\n")); })}>Add {plural(got.staff.length, "person", "people")}</button></>}
      </>}
      <p role="alert" className="error">{error}</p>
    </div>
  );
}
