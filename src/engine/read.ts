import { endSlot, minutes, staffSpan, startSlot } from "./time.ts";
import type { Kids } from "./types.ts";

export type Skipped = { line: number; text: string; why: string };
/** Cells of a line: from a spreadsheet (tabs), a CSV, or typed with commas. */
export function cells(text: string): string[][] {
  const rows: string[][] = [];
  const mark = text.includes("\t") ? "\t" : ",";
  let row: string[] = [], cell = "", quoted = false;
  const s = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) { if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch; }
    else if (ch === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (ch === mark) { row.push(cell.trim()); cell = ""; }
    else if (ch === "\n") { row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  row.push(cell.trim()); rows.push(row);
  return rows;
}

// "3:30 pm", "3p", "15:00". The letter of a next word is not taken for am or pm: "3:30 Acorns".
const TIME = String.raw`\d{1,2}(?:[:.]?\d{2})?(?:[ \u00a0]*[ap]\.?m?\.?(?![a-z]))?`;
const SPAN = new RegExp(String.raw`(${TIME})\s*(?:-|–|—|to|until|till)\s*(${TIME})(?![\d:])`, "i");
const span = (text: string): { from: number; to: number; found: string } | null => {
  const m = SPAN.exec(text);
  const from = m && minutes(m[1]);
  if (!m || from === null) return null;
  const to = minutes(m[2], from);
  return to === null ? null : { from, to, found: m[0] };
};
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** `from` and `to` are the steps in which this person is surely there. `typed` is what was written, in minutes. */
export type StaffLine = { name: string; room: string | null; from: number; to: number; typed: [number, number]; lead: boolean; reserve: boolean; days: number[] | null };
const ROLE = /\b(director|admin|administrator|owner|assistant|aide|helper|lead|leader|teacher|float|floater|sub|substitute)\b/i;
const AWAY = /\b(off|not|except|leave|sick|out|until|training|vacation|maternity|paternity|absent|away|today|tomorrow|starting|pto|mon|monday|tue|tues|tuesday|wed|wednesday|thu|thur|thurs|thursday|fri|friday)s?\b/i;
const ALL = [1, 2, 3, 4, 5];
const DAY: Record<string, number> = { mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5 };
/** "Friday", "Fridays", and letters in the order of the week: "MWF", "TTh", "M". */
const daysIn = (w: string): number[] | null => {
  const one = DAY[w] ?? DAY[w.replace(/s$/, "")];
  if (one) return [one];
  const m = w ? /^(m)?(tu?)?(w)?(th|r)?(f)?$/.exec(w) : null;
  return m && m.slice(1).flatMap((x, i) => (x ? [i + 1] : []));
};
const NOT = new Set(["not", "no", "off", "except", "excluding", "without", "but", "minus"]);
const SMALL = new Set(["room", "rooms", "classroom", "class", "group", "the", "a", "in", "at", "and", "with", "of", "own", "work", "works", "working", "shift", "hours", "full", "part", "time", "-"]);
const ROOM = "\u0001";
type Cell = { days: number[]; off: number[]; every: boolean; lead: boolean; reserve: boolean; role: boolean; clear: boolean };
/** One cell of a staff line, where room names are already marked. Every word must be known, or the cell is not clear. */
function readCell(text: string): Cell {
  const out: Cell = { days: [], off: [], every: false, lead: false, reserve: false, role: false, clear: true };
  const words = text.replace(/[’']s\b/g, "").replace(/\b(does not|doesn[’']t|do not|don[’']t|never|is not|isn[’']t)\b/g, " not ").replace(/\bprogram leader\b/g, "leader")
    .replace(/\b(every ?day|daily|(every )?weekdays?|all week|all days)\b/g, " everyday ").replace(/[–—]/g, "-").match(/[\p{L}\p{N}]+|-|\u0001/gu) ?? [];
  // Days that belong together: "Mon-Wed", "Mon through Wed", "Mon-Wed-Fri".
  const items: ({ days: number[] } | string)[] = [];
  for (let i = 0; i < words.length; i++) {
    const first = daysIn(words[i]);
    if (!first) { items.push(words[i]); continue; }
    const chain = [first];
    while (/^(-|to|through|thru)$/.test(words[i + 1] ?? "") && daysIn(words[i + 2] ?? "")) { chain.push(daysIn(words[i + 2])!); i += 2; }
    if (chain.length === 2) {
      const [[a], [z]] = chain;
      if (chain.some((x) => x.length > 1) || a >= z) out.clear = false;
      items.push({ days: ALL.filter((d) => d >= a && d <= z) });
    } else items.push({ days: chain.flat() });
  }
  const isDay = (x: unknown): x is { days: number[] } => typeof x === "object";
  let not = false, only = false;
  items.forEach((x, i) => {
    if (isDay(x)) { (not ? out.off : out.days).push(...x.days); return; }
    if (x === "everyday") { if (not) out.clear = false; out.every = true; return; }
    if (NOT.has(x)) {
      let k = i + 1;
      while (["on", "work", "works", "working"].includes(items[k] as string)) k++;
      if (isDay(items[k])) not = true;
      // "Friday off"
      else if (x === "off" && i === items.length - 1 && items.filter(isDay).length === 1 && (items.find(isDay)!).days.length === 1 && !not) { out.off.push(...out.days); out.days = []; }
      else out.clear = false;
      return;
    }
    if (x === "on" || x === "every") { if (!isDay(items[i + 1])) out.clear = false; return; }
    if (x === "only") { only = true; return; }
    if (x === ROOM || SMALL.has(x)) return;
    if (/^(director|admin|administrator|owner)$/.test(x)) out.reserve = out.lead = out.role = true;
    else if (/^(assistant|aide|helper)s?$/.test(x)) out.role = true;
    else if (/^(lead|leader|teacher|float|floater|sub|substitute)$/.test(x)) out.lead = out.role = true;
    else out.clear = false;
  });
  // "assistant teacher" is an assistant, "assistant director" is a director.
  if (!out.reserve && items.some((x) => typeof x === "string" && /^(assistant|aide|helper)s?$/.test(x))) out.lead = false;
  if (only && (!out.days.length || out.off.length || items.includes(ROOM))) out.clear = false;
  return out;
}
/** Which days are meant. Null when two readings are possible, or no day is left. */
function settle(days: number[], off: number[], every: boolean): number[] | "all" | null {
  const on = [...new Set(days)].sort(), not = new Set(off);
  if (every && on.length) return null;
  if (!not.size) return on.length ? on : "all";
  const left = ALL.filter((d) => !not.has(d));
  if (!left.length) return null;
  if (!on.length || String(on) === String(left)) return left;
  return off.every((d) => on.includes(d)) && on.length > not.size ? on.filter((d) => !not.has(d)) : null;
}
const wordsOf = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Reads a pasted staff list: a name, a time like 7-3:30, and maybe a room, a role and days, in any order.
 *  A line with words that are not understood is left out and shown, so that nobody is planned who may not be there. */
export function readStaff(text: string, rooms: { id: string; name: string }[]): { staff: StaffLine[]; skipped: Skipped[] } {
  const staff: StaffLine[] = [], skipped: Skipped[] = [];
  const known = rooms.map((r) => ({ id: r.id, words: wordsOf(r.name) })).filter((r) => r.words.length).sort((a, b) => b.words.join(" ").length - a.words.join(" ").length)
    .map((r) => ({ id: r.id, re: new RegExp(`(?<![\\p{L}\\p{N}])${r.words.join("[^\\p{L}\\p{N}]+")}(?![\\p{L}\\p{N}])`, "gu") }));
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  lines.forEach((raw, k) => {
    const line = raw.trim();
    if (!line) return;
    const skip = (why: string) => skipped.push({ line: k + 1, text: line, why });
    if (k === 0 && /\bname\b/i.test(line) && !SPAN.test(line)) return; // a heading
    // Start and end may be in two cells: 7:00 <tab> 3:30.
    const parts = line.split(/\t|,|;/).map((x) => x.trim());
    let time = span(line), rest = parts;
    if (time) rest = line.replace(time.found, ",").split(/\t|,|;/).map((x) => x.trim());
    else for (let i = 1; i < parts.length && !time; i++) {
      const a = minutes(parts[i - 1]), b = a === null ? null : minutes(parts[i], a);
      if (a !== null && b !== null) { time = { from: a, to: b, found: "" }; rest = parts.filter((_, x) => x !== i && x !== i - 1); }
    }
    if (!time) return skip("No start and end time was found");
    if (time.to - time.from > 840) return skip("The shift is longer than 14 hours");
    const at = staffSpan(time.from, time.to);
    if (at.to <= at.from) return skip("The shift does not fill a quarter of an hour");
    rest = rest.filter(Boolean);
    let name = rest.shift() ?? "";
    const note = /\(([^)]*)\)/.exec(name);
    if (note && ROLE.test(note[1])) { rest.push(note[1]); name = name.replace(note[0], "").trim(); }
    if (!/\p{L}/u.test(name)) return skip("No name was found");
    if (/[()]|\d[:.-]\d/.test(name) || AWAY.test(name.replace(/^\S+/, ""))) return skip(`"${name}" holds more than a name. If it is right, add this person with the form`);
    if (rest.some((p) => SPAN.test(p))) return skip("There are two pairs of hours. Duckrow plans one shift a day for each person");
    const here = new Set<string>(), all = { days: [] as number[], off: [] as number[], every: false };
    let lead = false, reserve = false, role = false, unclear = "", bare = false;
    for (const p of rest) {
      // One cell may hold several things: "Otters assistant Mon-Wed".
      let w = p.toLowerCase();
      for (const r of known) w = w.replace(r.re, () => { here.add(r.id); return ROOM; });
      const c = readCell(w);
      if (!c.clear && !unclear) { unclear = p; bare = !c.role && !c.days.length && !c.off.length && !AWAY.test(p) && !/\d/.test(p); }
      all.days.push(...c.days); all.off.push(...c.off); all.every ||= c.every;
      lead ||= c.lead; reserve ||= c.reserve; role ||= c.role;
    }
    if (unclear) return skip(bare && !here.size ? `There is no room called "${unclear}"` : `"${unclear}" was not understood`);
    if (here.size > 1) return skip("There are two rooms. Write only their own room");
    const days = settle(all.days, all.off, all.every);
    if (!days) return skip("The days can be read in two ways. Write only the days they work, like Mon, Tue, Thu");
    staff.push({ name: name.slice(0, 80), room: [...here][0] ?? null, ...at, typed: [time.from, time.to], lead: role ? lead : true, reserve, days: days === "all" ? null : days });
  });
  return { staff, skipped };
}

export type SignIns = { room: string; date: string; from: number; to: number }[];
const isoDate = (s: string): string | null => {
  const a = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s), b = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s);
  const [y, m, d] = a ? [a[1], a[2], a[3]] : b ? [b[3].length === 2 ? `20${b[3]}` : b[3], b[1], b[2]] : [];
  if (!y) return null;
  const iso = `${y}-${m!.padStart(2, "0")}-${d!.padStart(2, "0")}`;
  return Number.isNaN(Date.parse(iso)) || new Date(`${iso}T00:00:00Z`).toISOString().slice(0, 10) !== iso ? null : iso;
};
const COLUMNS = { room: /\b(room|class|classroom|group)\b/, date: /\b(date|day)\b/, in: /\b(in|arriv\w*|start|drop)\b/, out: /\b(out|depart\w*|left|end|pick)\b/ };
/** Reads an export of sign-ins with columns for room, date, in and out. Names are not needed, not read and not kept. */
export function readSignIns(text: string): { signIns: SignIns; skipped: Skipped[]; problem: string | null } {
  const rows = cells(text), head = rows.findIndex((r) => r.filter(Boolean).length >= 3);
  const found: Record<string, number> = {};
  (rows[head] ?? []).forEach((c, i) => { for (const [k, re] of Object.entries(COLUMNS)) if (found[k] === undefined && re.test(plain(c))) { found[k] = i; break; } });
  const missing = Object.keys(COLUMNS).filter((k) => found[k] === undefined);
  if (missing.length) return { signIns: [], skipped: [], problem: `The first line needs a heading for each of: room, date, in, out. Not found: ${missing.join(", ")}.` };
  const signIns: SignIns = [], skipped: Skipped[] = [];
  rows.forEach((r, i) => {
    if (i <= head || !r.some(Boolean)) return;
    // The text of the line may hold a child's name, so only the fields that are used are shown again.
    const skip = (why: string) => skipped.push({ line: i + 1, text: [r[found.room], r[found.date], r[found.in], r[found.out]].map((x) => x || "(empty)").join(", "), why });
    const date = isoDate(r[found.date] ?? ""), clock = (s = "") => s.replace(/^.*\d{2,4}[ T](?=\d{1,2}:)/, "");
    const from = minutes(clock(r[found.in])), to = from === null ? null : minutes(clock(r[found.out]), from);
    if (!r[found.room]) return skip("No room");
    if (!date) return skip("The date could not be read");
    if (from === null) return skip("The time in could not be read");
    if (to === null) return skip("There is no time out, or it is before the time in");
    signIns.push({ room: r[found.room], date, from: startSlot(from), to: endSlot(to) });
  });
  return { signIns, skipped, problem: signIns.length ? null : "No sign-ins were found below the headings." };
}

/** The children to expect in one room on one weekday: the most that were there in each slot on the last `weeks` such days. */
export function expect(signIns: SignIns, room: string, weekday: number, weeks = 4): { from: number; to: number; count: number }[] {
  const here = signIns.filter((s) => s.room === room && new Date(`${s.date}T00:00:00Z`).getUTCDay() === weekday);
  const dates = [...new Set(here.map((s) => s.date))].sort().slice(-weeks);
  const most = Array.from({ length: 97 }, (_, t) => (t === 96 ? 0 : Math.max(0, ...dates.map((d) => here.filter((s) => s.date === d && t >= s.from && t < s.to).length))));
  // Turn the curve into arrivals and departures: first in, first out.
  const open: { from: number; count: number }[] = [], out: { from: number; to: number; count: number }[] = [];
  let now = 0;
  most.forEach((n, t) => {
    if (n > now) open.push({ from: t, count: n - now });
    for (let less = now - n; less > 0;) {
      const [first] = open, k = Math.min(less, first.count);
      out.push({ from: first.from, to: t, count: k });
      first.count -= k; less -= k;
      if (!first.count) open.shift();
    }
    now = n;
  });
  return out;
}
export const headcount = (kids: Pick<Kids, "from" | "to" | "count">[], t: number) => kids.reduce((n, k) => n + (t >= k.from && t < k.to ? k.count : 0), 0);
