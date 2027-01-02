"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Action, blocks, type Fix, hostOf, type Larger, moves, shortMinutes, shortsOf, show, STATES, why } from "@/engine";
import { type DayView, LARGER, messageFor, type Person, placeName } from "@/product/view";
import { Copy, KidsRows, Sheet, Time } from "./bits";
import { frame, RoomStrips, StaffStrips } from "./board";
import { RoomPicture, roomsAt } from "./picture";
import { send } from "./send";
import { childText, dayText, hoursText, plural, stamp } from "./words";

type Panel = { kind: "staff" | "room"; id: string } | { kind: "out" | "extra" | "approve" } | null;
type Found = Omit<Fix, "center">;
type Ask = { ask: "change"; action: Action } | { ask: "undo" | "reset" } | { ask: "approve"; reason: string; email: boolean };

export function DayBoard({ first, center, tz, people, canEmail }: { first: DayView; center: string; tz: string; people: Pick<Person, "id" | "phone" | "email">[]; canEmail: boolean }) {
  const [view, setView] = useState(first), [panel, setPanel] = useState<Panel>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [changed, setChanged] = useState<{ label: string; lines: { name: string; text: string }[] } | null>(null);
  const [found, setFound] = useState<Found[] | null>(null);
  const { day, date } = view, from = view.now ?? 0, f = frame(day);
  const [at, setAt] = useState(() => Math.min(f.to - 1, Math.max(f.from, view.now ?? 48)));
  const shorts = useMemo(() => shortsOf(day, from), [day, from]);
  const large = shorts.filter((s) => s.kind === "group"), few = shorts.length - large.length;
  const locked = view.past || busy;
  const router = useRouter();
  const news = useRef<HTMLDivElement>(null);

  // Suggestions are looked for beside the page, only when something is short.
  useEffect(() => {
    setFound(null);
    if (!few || view.past) return;
    const w = new Worker(new URL("./fixer.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<{ fixes: Found[] }>) => { setFound(e.data.fixes); w.terminate(); };
    w.onerror = () => { setFound([]); w.terminate(); };
    w.postMessage({ day, from, key: view.version });
    return () => w.terminate();
  }, [day, from, few, view.past, view.version]);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/days?date=${date}`).catch(() => null);
    if (res?.ok) { const { view: v } = await res.json() as { view: DayView }; setView((old) => (old.version === v.version && old.now === v.now && old.approved?.id === v.approved?.id ? old : v)); }
  }, [date]);
  // Another person may have changed the day on another screen.
  useEffect(() => {
    const look = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", look);
    const every = setInterval(look, 60_000);
    return () => { document.removeEventListener("visibilitychange", look); clearInterval(every); };
  }, [refresh]);

  async function ask(a: Ask): Promise<boolean> {
    setBusy(true); setError("");
    try {
      const { view: next } = await send<{ view: DayView }>("/api/days", { date, base: view.version, ...a });
      const say = (id: string) => next.day.center.staff.find((s) => s.id === id)?.name ?? "Someone";
      setChanged(a.ask === "approve" ? null : { label: a.ask === "undo" ? `Undone: ${view.undo}` : next.steps[0]?.label ?? "Changed", lines: next.day.closed ? [] : newDays(moves(day, next.day, from)).map((c) => ({ name: say(c.staff), text: c.spans.map((x) => `${show(x.from)} to ${show(x.to)} ${placeName(next.day, x.now)}`).join(", ") })) });
      setView(next); setPanel(null); router.refresh(); // the week strip above
      requestAnimationFrame(() => news.current?.focus());
      return true;
    } catch (e) { setError((e as Error).message); if ((e as Error).message.startsWith("Somebody else")) { await refresh(); setPanel(null); } return false; } finally { setBusy(false); }
  }
  const act = (action: Action) => ask({ ask: "change", action });
  const name = (id?: string) => day.center.staff.find((s) => s.id === id)?.name ?? "Someone", roomName = (id?: string) => day.center.rooms.find((r) => r.id === id)?.name ?? "a room";
  const closed = !!day.closed;
  const problem = shorts.length > 0 || day.plan.missed.length > 0;
  const now = roomsAt(day, at);

  return (
    <div className="day">
      <section className="verdict" data-tone={problem ? "bad" : view.same ? "ok" : "wait"} aria-labelledby="verdict">
        <div ref={news} tabIndex={-1} className="verdict-text">
          <h2 id="verdict">{closed ? "The center is closed this day" : few ? `${shortMinutes(shorts) ? `Short of staff for ${hoursText(shortMinutes(shorts) / 15)}` : "Nobody qualified to lead a group for part of the day"}${large.length ? ", and a group is too large" : ""}` : large.length ? "A group is too large" : day.plan.missed.length ? `${plural(day.plan.missed.length, "break")} can't be fitted in` : "Every room is covered, and everyone gets a break"}</h2>
          <p>{view.past ? "This day is over." : view.same ? `Approved by ${view.approved!.by}, ${stamp(view.approved!.at, tz)}.` : view.approved ? "Changed since it was approved. Approve it again when it is right." : "Not approved yet."}{view.approved?.reason && view.same && ` Reason given: ${view.approved.reason}`}</p>
          {!closed && day.center.state === "IA" && <p>The size of each group isn&apos;t checked: Iowa assigns it to your center.</p>}
        </div>
        {!view.past && <div className="buttons">
          {!closed && <button type="button" className="big out-button" disabled={locked} onClick={() => setPanel({ kind: "out" })}>Someone is out</button>}
          {!view.same && <button type="button" className="big" disabled={locked} onClick={() => setPanel({ kind: "approve" })}>Approve plan</button>}
        </div>}
      </section>
      <p role="alert" className="error">{error}</p>

      <div className="day-cols">
        <div className="day-news">
          {problem && <section className="alarm" aria-labelledby="gaps">
            <h2 id="gaps">What is wrong</h2>
            <ul>{shorts.map((s, i) => <li key={i}><button type="button" className="link" onClick={() => setAt(Math.min(f.to - 1, s.from))}>{show(s.from)} to {show(s.to)}</button> {s.room ? `${roomName(s.room)} ` : "The center "}{s.why}</li>)}
              {day.plan.missed.map((m, i) => <li key={`m${i}`}>{name(m.staff)} misses a break of {m.slots * 15} minutes</li>)}</ul>
            {!view.past && large.length > 0 && <><h3>What to do about the group</h3>
              <p>More adults don&apos;t change this limit. Make two groups, each in a room of its own, or move some children to another room. Is the group outdoors, at a meal or on a trip then? Say so in the room, and the limit is off for that time.</p>
              <div className="buttons">{[...new Set(large.map((s) => s.room!))].map((id) => <button key={id} type="button" className="secondary small" onClick={() => setPanel({ kind: "room", id })}>Open {roomName(id)}</button>)}</div></>}
            {!view.past && few > 0 && <><h3>What would help</h3>
              {found === null ? <p role="status">Looking for changes that help.</p> : found.length === 0 ? <p>No single change fixes this. Try two rooms together, or an extra person.</p> : <ul className="fixes">{found.map((x, i) => (
                <li key={i}><p>{x.kind === "stay" ? `Ask ${name(x.staff)} to stay until ${show(x.to)}` : x.kind === "early" ? `Ask ${name(x.staff)} to come in at ${show(x.from)}` : x.kind === "join" ? `Put ${roomName(x.room)} together with ${roomName(x.into)}, ${show(x.from)} to ${show(x.to)}` : `Bring in one more person, ${show(x.from)} to ${show(x.to)}`}. {x.left ? `Still short for ${hoursText(x.left / 15)}.` : large.length ? "Then every room has enough adults." : "That covers the day."}</p>
                  <button type="button" className="secondary small" disabled={locked} onClick={() => {
                    const s = day.center.staff.find((y) => y.id === x.staff);
                    if (x.kind === "extra") setPanel({ kind: "extra" });
                    else if (x.kind === "join") void act({ do: "join", room: x.room!, into: x.into!, from, start: x.from, end: x.to });
                    else void act({ do: "hours", staff: s!.id, from, start: x.kind === "early" ? x.from : s!.from, end: x.kind === "stay" ? x.to : s!.to });
                  }}>{x.kind === "extra" ? "Add a person" : x.kind === "join" ? "Do this" : "They said yes"}</button></li>
              ))}</ul>}</>}
          </section>}
          {changed && <section className="changes" aria-labelledby="chg"><h2 id="chg">{changed.label}</h2>{changed.lines.length ? <ul>{changed.lines.map((l, i) => <li key={i}><strong>{l.name}</strong> {l.text}</li>)}</ul> : <p>{day.closed ? "Approve it, then tell your staff." : "Nobody has to move."}</p>}</section>}
          {view.approved && view.same && view.tell.length > 0 && !view.past && <Tell view={view} center={center} people={people} />}
        </div>
        {!closed && <div className="day-main">
          <section aria-labelledby="rooms-now" className="look">
            <div className="look-head"><h2 id="rooms-now">Rooms at {show(at)}</h2>{view.now !== null && at !== view.now && view.now >= f.from && view.now < f.to && <button type="button" className="quiet" onClick={() => setAt(view.now!)}>Go to now</button>}</div>
            <input type="range" aria-label="Time of day" min={f.from} max={f.to - 1} value={at} aria-valuetext={show(at)} onChange={(e) => setAt(Number(e.target.value))} />
            <ul className="pictures">{now.map((r) => (
              <li key={r.id} data-short={r.staff.length < r.need || r.over !== null || undefined}><button type="button" onClick={() => setPanel({ kind: "room", id: r.id })}>
                <RoomPicture children={r.children} staff={r.staff.length} need={r.need} rest={r.rest} i={r.i} label="" />
                <span className="picture-name"><strong>{r.name}</strong><span>{r.joined ? `With ${r.joined}` : r.children ? `${childText(r.children)}${r.over !== null ? `, limit ${r.over}` : ""}, ${r.staff.length} of ${r.need} staff` : "Empty"}</span></span>
                <span className="picture-staff">{r.staff.map((s) => s.split(" ")[0]).join(", ") || " "}</span>
              </button></li>
            ))}</ul>
          </section>
          <section aria-labelledby="by-room"><h2 id="by-room">Staff in each room, and staff needed</h2><p className="hint">3/2 means three are there and the rule asks for two. Choose a room to change it.</p><RoomStrips day={day} at={at} onRoom={(id) => setPanel({ kind: "room", id })} /></section>
          <section aria-labelledby="by-staff"><h2 id="by-staff">Where each person is</h2><p className="hint">Choose a person to change their day or send it to them.</p><StaffStrips day={day} at={at} onStaff={(id) => setPanel({ kind: "staff", id })} /></section>
        </div>}

        <aside className="day-side">
          <section aria-labelledby="steps"><h2 id="steps">Changes to this day</h2>
            {view.steps.length === 0 ? <p>None. This is your usual week.</p> : <ol className="step-list">{view.steps.slice(0, 12).map((s, i) => <li key={i} data-undone={s.undone || undefined}>{s.label}{s.undone && " (undone)"}<small>{s.by}, {stamp(s.at, tz)}</small></li>)}</ol>}
            {!view.past && <div className="buttons">
              {view.undo && <button type="button" className="secondary small" disabled={locked} onClick={() => ask({ ask: "undo" })}>Undo last change</button>}
              {view.steps.length > 0 && (view.now === null || view.now <= day.center.open) && <button type="button" className="quiet" disabled={locked} onClick={() => ask({ ask: "reset" })}>{closed ? "Open again with the usual week" : "Start again from the usual week"}</button>}
              {!closed && <button type="button" className="quiet" disabled={locked} onClick={() => setPanel({ kind: "extra" })}>Add a person for this day</button>}
              {!closed && (view.now === null || view.now <= day.center.open) && <button type="button" className="quiet" disabled={locked} onClick={() => act({ do: "close", from })}>Close the center this day</button>}
            </div>}
          </section>
          <section aria-labelledby="take"><h2 id="take">Print or save</h2><ul className="files">
            <li><a href={`/api/sheet?as=pdf&date=${date}`} target="_blank">Day sheet for the wall (PDF)</a></li>
            {!closed && <li><a href={`/api/sheet?as=csv&date=${date}`} download>Each person&apos;s day (CSV)</a></li>}
            {!closed && <li><a href={`/api/sheet?as=proof&date=${date}`} download>Every room, every 15 minutes, with the rule (CSV)</a></li>}
          </ul></section>
        </aside>
      </div>

      {panel?.kind === "out" && <Out view={view} busy={busy} error={error} close={() => setPanel(null)} act={act} />}
      {panel?.kind === "extra" && <Extra view={view} gap={shorts.find((s) => s.kind !== "group")} busy={busy} error={error} close={() => setPanel(null)} act={act} />}
      {panel?.kind === "approve" && <Approve view={view} date={date} problems={[...shorts.map((s) => `${show(s.from)} to ${show(s.to)}, ${s.room ? roomName(s.room) : "the center"} ${s.why}`), ...day.plan.missed.map((m) => `${name(m.staff)} misses a break`)]} busy={busy} error={error} canEmail={canEmail && people.some((p) => p.email)} close={() => setPanel(null)} ok={(reason, email) => ask({ ask: "approve", reason, email })} />}
      {panel?.kind === "staff" && <PersonPanel key={panel.id} id={panel.id} view={view} center={center} phone={people.find((p) => p.id === panel.id)?.phone ?? ""} known={people.some((p) => p.id === panel.id)} busy={busy} error={error} close={() => setPanel(null)} act={act} />}
      {panel?.kind === "room" && <RoomPanel key={panel.id} id={panel.id} at={at} view={view} busy={busy} error={error} close={() => setPanel(null)} act={act} />}
    </div>
  );
}

/** For each person whose day changed: where they are now, in the times that differ. */
function newDays(all: ReturnType<typeof moves>) {
  const by = new Map<string, { from: number; to: number; now: string }[]>();
  for (const m of all) {
    if (m.now === null) continue; // whoever is out is named in the heading
    const list = by.get(m.staff) ?? [], last = list.at(-1);
    if (last && last.to === m.from && last.now === m.now) last.to = m.to; else list.push({ from: m.from, to: m.to, now: m.now });
    by.set(m.staff, list);
  }
  return [...by].map(([staff, spans]) => ({ staff, spans }));
}

type Act = (a: Action) => Promise<boolean>;
type Common = { view: DayView; busy: boolean; error: string; close: () => void; act: Act };

function Out({ view, busy, error, close, act }: Common) {
  const { day } = view, from = view.now ?? 0;
  const here = day.center.staff.filter((s) => s.to > s.from && s.to > from);
  const [leave, setLeave] = useState<string | null>(null), [when, setWhen] = useState(Math.max(from, day.center.open));
  const s = here.find((x) => x.id === leave);
  return (
    <Sheet title="Who is out?" close={close}>
      {!s && <><p>The rest of the day is planned again at once. You see it before anyone is told.</p>
        <ul className="pick">{here.map((x) => <li key={x.id}><button type="button" className="secondary" disabled={busy} onClick={() => (view.now !== null && view.now > x.from ? (setWhen(view.now), setLeave(x.id)) : act({ do: "out", staff: x.id, from }))}><strong>{x.name}</strong><span>{show(x.from)} to {show(x.to)}</span></button></li>)}</ul></>}
      {s && <><p>{s.name} is at work now. When do they leave?</p><Time label="Leaves at" value={when} set={setWhen} from={Math.max(s.from, from - 4)} to={s.to - 1} /><div className="buttons"><button type="button" disabled={busy} onClick={() => act({ do: "out", staff: s.id, from: when })}>Plan the rest of the day</button><button type="button" className="quiet" onClick={() => setLeave(null)}>Back</button></div></>}
      <p role="alert" className="error">{error}</p>
    </Sheet>
  );
}

function Extra({ view, gap, busy, error, close, act }: Common & { gap?: { from: number; to: number } }) {
  const c = view.day.center, [who, setWho] = useState(""), [lead, setLead] = useState(false), [a, setA] = useState(gap?.from ?? Math.max(c.open, view.now ?? 0)), [z, setZ] = useState(gap?.to ?? c.close);
  return (
    <Sheet title="Add a person for this day" close={close}>
      <form onSubmit={(e) => { e.preventDefault(); void act({ do: "extra", id: crypto.randomUUID(), name: who, lead, from: view.now ?? 0, start: a, end: z }); }}>
        <p data-part="field"><label htmlFor="who">Name</label><input id="who" required maxLength={80} value={who} onChange={(e) => setWho(e.target.value)} /></p>
        <div className="pair"><Time label="From" value={a} set={setA} from={c.open - 4} to={c.close} /><Time label="Until" value={z} set={setZ} from={c.open} to={c.close + 4} /></div>
        <label className="tick"><input type="checkbox" checked={lead} onChange={(e) => setLead(e.target.checked)} /><span>{c.state === "VA" ? "Qualified as a program leader" : "May lead a group"}</span></label>
        <p className="hint">Only add someone who is cleared to work with children at your center.</p>
        <p role="alert" className="error">{error}</p>
        <button type="submit" disabled={busy}>Add and plan again</button>
      </form>
    </Sheet>
  );
}

function Approve({ view, date, problems, busy, error, canEmail, close, ok }: { view: DayView; date: string; problems: string[]; busy: boolean; error: string; canEmail: boolean; close: () => void; ok: (reason: string, email: boolean) => void }) {
  const [reason, setReason] = useState(""), [email, setEmail] = useState(canEmail);
  return (
    <Sheet title={`Approve ${dayText(date)}`} close={close}>
      <form onSubmit={(e) => { e.preventDefault(); ok(reason, email); }}>
        <p>Your name, the time and this exact plan are kept in your records. Duckrow counts from what you entered, so check that the children and staff are right.</p>
        {problems.length > 0 && <><div className="alarm"><h3>Still wrong in this plan</h3><ul>{problems.map((p, i) => <li key={i}>{p}</li>)}</ul></div>
          <p data-part="field"><label htmlFor="reason">Why do you approve it as it is?</label><textarea id="reason" required rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} aria-describedby="reason-hint" /><small id="reason-hint">For example, what you do about it that the plan can&apos;t show.</small></p></>}
        {canEmail && <label className="tick"><input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} /><span>Email {view.approved ? "the people whose day changed" : "each person their day"}</span></label>}
        <p role="alert" className="error">{error}</p>
        <button type="submit" className="big" disabled={busy}>Approve plan</button>
      </form>
    </Sheet>
  );
}

function Tell({ view, center, people }: { view: DayView; center: string; people: Pick<Person, "id" | "phone">[] }) {
  const list = view.tell.flatMap((id) => { const s = view.day.center.staff.find((x) => x.id === id); return s ? [s] : []; });
  return (
    <section aria-labelledby="tell"><h2 id="tell">Tell {plural(list.length, "person", "people")}</h2>
      <p>{view.approved!.number > 1 ? "Their day changed with the last approval." : "Send each person their own day."}</p>
      <ul className="tell">{list.map((s) => {
        const text = messageFor(center, view.date, view.day, s.id), phone = people.find((p) => p.id === s.id)?.phone;
        return <li key={s.id}><strong>{s.name}</strong><span className="buttons">{phone && <a className="button secondary small" href={`sms:${phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text)}`} aria-label={`Text ${s.name}`}>Text</a>}<Copy text={text} label={`Copy the message for ${s.name}`}>Copy</Copy></span></li>;
      })}</ul>
    </section>
  );
}

function PersonPanel({ id, view, center, phone, known, busy, error, close, act }: Common & { id: string; center: string; phone: string; known: boolean }) {
  const { day } = view, s = day.center.staff.find((x) => x.id === id)!, from = view.now ?? 0, c = day.center, usual = day.hours[id];
  const all = blocks(day.plan, id), out = s.to <= s.from, text = messageFor(center, view.date, day, id);
  const [a, setA] = useState(out ? usual?.from ?? c.open : s.from), [z, setZ] = useState(out ? usual?.to ?? c.close : s.to);
  const [at, setAt] = useState("break"), [x, setX] = useState(Math.max(from, s.from, 44)), [y, setY] = useState(Math.max(from, s.from, 44) + 2);
  return (
    <Sheet title={s.name} close={close}>
      {out ? <p>Out today.</p> : <ol className="blocks">{all.map((b) => <li key={b.from}><span>{show(b.from)} to {show(b.to)}</span><strong>{placeName(day, b.at)}</strong></li>)}</ol>}
      {!out && <div className="buttons">{phone && <a className="button secondary small" href={`sms:${phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text)}`}>Text this</a>}<Copy text={text}>Copy as a message</Copy>{known && <Link href={`/app/staff#${id}`} className="link">Staff details and link</Link>}</div>}
      {!view.past && <>
        {!out && <form className="mini" onSubmit={(e) => { e.preventDefault(); void act({ do: "put", staff: id, at, from, start: x, end: y }); }}>
          <h3>Put them somewhere yourself</h3>
          <div className="pair three"><label className="time"><span>Place</span><select value={at} onChange={(e) => setAt(e.target.value)}><option value="break">Break</option><option value="free">Free to help</option>{c.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label><Time label="From" value={x} set={setX} from={s.from} to={s.to} /><Time label="Until" value={y} set={setY} from={s.from} to={s.to} /></div>
          <p className="hint">Only {s.name.split(" ")[0]} moves. You see at once if a room is short, and later planning keeps your choice.</p>
          <div className="buttons"><button type="submit" className="small" disabled={busy}>Put there</button>{day.fixed.some((q) => q.staff === id && q.to > from) && <button type="button" className="quiet" disabled={busy} onClick={() => act({ do: "release", staff: id, from })}>Let Duckrow place them again</button>}</div>
        </form>}
        <form className="mini" onSubmit={(e) => { e.preventDefault(); void act({ do: "hours", staff: id, from, start: a, end: z }); }}>
          <h3>{out ? "They can come after all" : "Change their hours today"}</h3>
          <div className="pair"><Time label="Starts" value={a} set={setA} from={c.open - 4} to={c.close} /><Time label="Ends" value={z} set={setZ} from={c.open} to={c.close + 4} /></div>
          <div className="buttons"><button type="submit" className="small" disabled={busy}>Plan with these hours</button>{!out && (view.now === null || view.now <= s.from) && <button type="button" className="danger small" disabled={busy} onClick={() => act({ do: "out", staff: id, from })}>Out all day</button>}</div>
        </form>
      </>}
      <p role="alert" className="error">{error}</p>
    </Sheet>
  );
}

function RoomPanel({ id, at, view, busy, error, close, act }: Common & { id: string; at: number }) {
  const { day } = view, c = day.center, r = c.rooms.find((x) => x.id === id)!, from = view.now ?? 0;
  const host = r.kids.some((k) => at >= k.from && at < k.to) ? hostOf(c.rooms, r, at) : id, w = why(c, host, at);
  const [kids, setKids] = useState(r.kids), [into, setInto] = useState(c.rooms.find((x) => x.id !== id)?.id ?? ""), [x, setX] = useState(Math.max(from, at)), [y, setY] = useState(Math.min(c.close, Math.max(from, at) + 4));
  const limited = STATES[c.state].bands.some((b) => b.groupMax !== null), [reason, setReason] = useState<Larger>("outdoors"), later = r.larger?.filter((l) => l.to > from) ?? [], [p, setP] = useState(Math.max(from, at)), [q, setQ] = useState(Math.min(c.close, Math.max(from, at) + 4));
  const [nap, setNap] = useState(r.nap), joined = r.joins?.filter((j) => j.to > from) ?? [];
  return (
    <Sheet title={r.name} close={close}>
      <section className="why"><h3>The rule at {show(at)}</h3>
        {host !== id && <p>These children are with {c.rooms.find((q) => q.id === host)?.name} now.</p>}
        {w ? <><p>{childText(w.children)}, one adult for {w.ratio}: {w.staff} in the room{w.building > w.staff ? `, and ${w.building} in the building` : ""}.</p>{w.groupMax !== null && w.children > w.groupMax && <p className="error">The largest group allowed here at this time is {w.groupMax} children.</p>}{w.ask && <p className="error">{w.ask}</p>}<ul>{w.lines.map((l) => <li key={l.id}>{l.text} <a href={l.source.url} target="_blank" rel="noreferrer">{l.source.name}</a></li>)}</ul></> : <p>No children are expected then.</p>}
      </section>
      {!view.past && <>
        <form className="mini" onSubmit={(e) => { e.preventDefault(); void act({ do: "kids", room: id, from, kids: kids.map(({ band, count, from, to }) => ({ band, count, from, to })) }); }}><h3>Children today</h3><KidsRows state={c.state} value={kids} set={setKids} open={c.open} close={c.close} /><button type="submit" className="small" disabled={busy}>Plan with these children</button></form>
        {c.rooms.length > 1 && <form className="mini" onSubmit={(e) => { e.preventDefault(); void act({ do: "join", room: id, into, from, start: x, end: y }); }}><h3>Put this group in another room</h3>
          {joined.map((j, i) => <p key={i}>With {c.rooms.find((q) => q.id === j.room)?.name}, {show(j.from)} to {show(j.to)}.</p>)}
          <div className="pair three"><label className="time"><span>Room</span><select value={into} onChange={(e) => setInto(e.target.value)}>{c.rooms.filter((q) => q.id !== id).map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}</select></label><Time label="From" value={x} set={setX} from={c.open} to={c.close} /><Time label="Until" value={y} set={setY} from={c.open} to={c.close} /></div>
          <div className="buttons"><button type="submit" className="small" disabled={busy}>Put together</button>{joined.length > 0 && <button type="button" className="quiet" disabled={busy} onClick={() => act({ do: "apart", room: id, from })}>Back to its own room</button>}</div></form>}
        {limited && host === id && <form className="mini" onSubmit={(e) => { e.preventDefault(); void act({ do: "larger", room: id, from, start: p, end: q, reason }); }}><h3>When the limit on the group is off</h3>
          <p className="hint">Rest time and the first and last hour are known already. Say when this group is outdoors, at a meal or snack, on a trip, or in a special group activity. The number of adults stays the same.</p>
          {later.map((l) => <p key={l.from}>{LARGER[l.reason]}, {show(l.from)} to {show(l.to)}. <button type="button" className="quiet" disabled={busy} onClick={() => act({ do: "larger", room: id, from, start: l.from, end: l.to, reason: null })}>Remove<span className="sr"> {LARGER[l.reason]}, {show(l.from)}</span></button></p>)}
          <div className="pair three"><label className="time"><span>The group is</span><select value={reason} onChange={(e) => setReason(e.target.value as Larger)}>{Object.entries(LARGER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><Time label="From" value={p} set={setP} from={c.open} to={c.close} /><Time label="Until" value={q} set={setQ} from={c.open} to={c.close} /></div>
          <button type="submit" className="small" disabled={busy}>Save this time</button></form>}
        <form className="mini" onSubmit={(e) => { e.preventDefault(); void act({ do: "nap", room: id, from, nap }); }}><h3>Nap time today</h3>
          <label className="tick"><input type="checkbox" checked={!!nap} onChange={(e) => setNap(e.target.checked ? { from: 50, to: 58 } : null)} /><span>This room naps</span></label>
          {nap && <div className="pair"><Time label="From" value={nap.from} set={(t) => setNap({ ...nap, from: t })} from={c.open} to={c.close} /><Time label="Until" value={nap.to} set={(t) => setNap({ ...nap, to: t })} from={c.open} to={c.close} /></div>}
          <button type="submit" className="small" disabled={busy}>Plan with this nap time</button></form>
      </>}
      <p role="alert" className="error">{error}</p>
    </Sheet>
  );
}
