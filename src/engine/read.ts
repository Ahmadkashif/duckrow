import { endSlot, minutes, startSlot } from "./time.ts";
import type { Kids, Span } from "./types.ts";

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
const span = (text: string): (Span & { found: string }) | null => {
  const m = SPAN.exec(text);
  const from = m && minutes(m[1]);
  if (!m || from === null) return null;
  const to = minutes(m[2], from);
  return to === null ? null : { from: startSlot(from), to: endSlot(to), found: m[0] };
};
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export type StaffLine = { name: string; room: string | null; from: number; to: number; lead: boolean; reserve: boolean; days: number[] | null };
const ROLE = /\b(director|admin|administrator|owner|assistant|aide|helper|lead|teacher|float|floater|sub|substitute)\b/i;
const DAYS = ["mon", "tue", "wed", "thu", "fri"];
/** Reads a pasted staff list: a name, a time like 7-3:30, and maybe a room, a role and days, in any order. */
export function readStaff(text: string, rooms: { id: string; name: string }[]): { staff: StaffLine[]; skipped: Skipped[] } {
  const staff: StaffLine[] = [], skipped: Skipped[] = [];
  const known = [...rooms].sort((a, b) => b.name.length - a.name.length);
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
      if (a !== null && b !== null) { time = { from: startSlot(a), to: endSlot(b), found: "" }; rest = parts.filter((_, x) => x !== i && x !== i - 1); }
    }
    if (!time) return skip("No start and end time was found");
    if (time.to - time.from > 56) return skip("The shift is longer than 14 hours");
    rest = rest.filter(Boolean);
    let name = rest.shift() ?? "";
    let days: number[] | null = null, room: string | null = null, unknown = "";
    let lead = false, reserve = false, role = false;
    const note = /\(([^)]*)\)/.exec(name);
    if (note && ROLE.test(note[1])) { rest.push(note[1]); name = name.replace(note[0], "").trim(); }
    for (const p of rest) {
      // One cell may hold several things: "Otters assistant Mon-Wed".
      let w = plain(p), read = false;
      const at = known.find((r) => ` ${w} `.includes(` ${plain(r.name)} `));
      if (at) { room = at.id; w = w.replace(plain(at.name), " "); read = true; }
      const found = DAYS.flatMap((d, i) => (new RegExp(`\\b${d}[a-z]*\\b`).test(w) ? [i + 1] : []));
      if (found.length) { days = [...(days ?? []), ...(/-|–|\bto\b/.test(p) && found.length === 2 ? DAYS.map((_, i) => i + 1).filter((d) => d >= found[0] && d <= found[1]) : found)]; read = true; }
      if (/\b(director|admin|administrator|owner)\b/.test(w)) reserve = lead = role = read = true;
      else if (/\b(assistant|aide|helper)\b/.test(w)) role = read = true;
      else if (/\b(lead|teacher|float|floater|sub|substitute)\b/.test(w)) lead = role = read = true;
      if (!read && w) unknown = p;
    }
    if (!/[a-z]/i.test(name)) return skip("No name was found");
    if (unknown && !room) return skip(`There is no room called "${unknown}"`);
    staff.push({ name: name.slice(0, 80), room, from: time.from, to: time.to, lead: role ? lead : true, reserve, days });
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
