import { readFileSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { blocks, check, needs, shortsOf, show, STATES, type Day } from "../engine/index.ts";
import { Oops } from "../server/errors.ts";
import { csv } from "../server/export.ts";
import { placeName } from "./shapes.ts";
import { TINTS } from "./colors.ts";

export type Sheet = { center: string; date: string; day: Day; approved: { number: number; by: string; at: string; reason: string } | null };
const font = (name: string) => readFileSync(join(/* turbopackIgnore: true */ process.cwd(), "src/product/fonts", `DuckrowSheet-${name}.ttf`));
const longDate = (d: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" }).format(new Date(d));
const utc = (s: string) => `${s.slice(0, 16).replace("T", " ")} UTC`;
const BOM = "\ufeff"; // makes Excel read accents correctly

export const dayCsv = (s: Sheet) => BOM + csv(["Date", "Name", "From", "To", "Where"], s.day.center.staff.flatMap((p) => blocks(s.day.plan, p.id).map((b) => ({ Date: s.date, Name: p.name, From: show(b.from), To: show(b.to), Where: placeName(s.day, b.at) }))));

/** Every room, every 15 minutes: the children, the staff, and what the rule asks for. */
export function proofCsv(s: Sheet): string {
  const { center, plan } = s.day, all = needs(center), { counts } = check(center, plan);
  const rows = all.flatMap((n, t) => center.rooms.flatMap((r) => {
    const x = n.rooms.get(r.id);
    if (!x) return [];
    const staff = counts[t].get(r.id) ?? 0;
    return [{ Date: s.date, Time: show(t), Room: r.name, Children: x.children, Staff: staff, "Staff needed": x.staff, "Children for each adult": x.ratio, "Largest group": x.groupMax ?? "", "Children over the limit": x.groupMax === null ? "" : Math.max(0, x.children - x.groupMax), Short: Math.max(0, x.staff - staff), Rule: [...new Set(x.rules.map((k) => { const l = STATES[center.state].lines.find((y) => y.id === k)!; return STATES[center.state].sources.find((y) => y.id === l.source)!.name; }))].join("; ") }];
  }));
  return BOM + csv(["Date", "Time", "Room", "Children", "Staff", "Staff needed", "Children for each adult", "Largest group", "Children over the limit", "Short", "Rule"], rows);
}

/** One landscape page: each person's day as a bar, and each room's count by the half hour. */
export async function dayPdf(s: Sheet): Promise<Uint8Array<ArrayBuffer>> {
  const { center, plan } = s.day, W = 792, H = 612, left = 36, right = W - 36;
  const doc = new PDFDocument({ size: [W, H], margins: { top: 0, left: 0, right: 0, bottom: 0 }, info: { Title: `${s.center}, ${s.date}`, Creator: "Duckrow" }, lang: "en" });
  const parts: Buffer[] = [];
  const done = new Promise<void>((ok, no) => { doc.on("data", (b: Buffer) => parts.push(b)); doc.on("end", () => ok()); doc.on("error", no); });
  doc.registerFont("r", font("Regular")).registerFont("b", font("Bold")).font("r");
  const f = (doc as unknown as { _font: { font: { hasGlyphForCodePoint(c: number): boolean } } })._font.font;
  const odd = [...new Set([s.center, ...center.rooms.map((r) => r.name), ...center.staff.map((p) => p.name)].join(""))].filter((c) => c > " " && !f.hasGlyphForCodePoint(c.codePointAt(0)!));
  if (odd.length) throw new Oops(422, `The PDF can't show these characters: ${odd.slice(0, 8).join(" ")}. Print the page from your browser instead.`);
  const ink = "#12343B";
  /** One line of text, made smaller or cut so that it stays inside its box. */
  const fit = (t: string, x: number, y: number, w: number, size: number, face = "r", align: "left" | "center" = "left") => {
    doc.font(face).fontSize(size);
    if (doc.widthOfString(t) > w) { doc.fontSize(Math.max(5.5, size * w / doc.widthOfString(t))); while (t.length > 1 && doc.widthOfString(t) > w) t = t.slice(0, -1); }
    doc.text(t, x, y + (size - (doc as unknown as { _fontSize: number })._fontSize) / 2, { width: w + 1, align, lineBreak: false });
  };
  doc.fillColor(ink); fit(`${longDate(s.date)}`, left, 26, 420, 19, "b"); fit(s.center, left, 50, 420, 11);
  const state = s.approved ? `Plan ${s.approved.number}, approved by ${s.approved.by}, ${utc(s.approved.at)}` : "Draft. Nobody has approved this plan.";
  doc.font("b").fontSize(10); fit(state, right - Math.min(300, doc.widthOfString(state)), 30, 300, 10, "b");
  const shorts = shortsOf(s.day).filter((x) => x.kind !== "lead");
  const list = (word: string, l: typeof shorts) => (l.length ? [`${word}: ${l.slice(0, 2).map((x) => `${x.room ? placeName(s.day, x.room) : "the building"} ${show(x.from)} to ${show(x.to)}`).join(", ")}${l.length > 2 ? ` and ${l.length - 2} more` : ""}`] : []);
  const large = list("Group too large", shorts.filter((x) => x.kind === "group")), few = list("Short", shorts.filter((x) => x.kind !== "group"));
  const why = s.approved?.reason ? `. Reason: ${s.approved.reason}` : "";
  const say = shorts.length ? `${[...large, ...few][0]}${!few.length || !large.length ? why : ""}` : s.day.closed ? "The center is closed this day." : "Every room has the staff its ratio asks for, all day.";
  // Two kinds of problem take a line each.
  [say, ...(large.length && few.length ? [`${few[0]}${why}`] : [])].forEach((line, i) => { doc.fontSize(9).font("r"); const sw = Math.min(360, doc.widthOfString(line)); fit(line, right - sw, 46 + i * 13, sw, 9); });

  const people = [...center.staff].filter((p) => blocks(plan, p.id).length).sort((a, b) => a.from - b.from || a.name.localeCompare(b.name));
  const from = Math.min(center.open, ...people.map((p) => p.from)), to = Math.max(center.close, ...people.map((p) => p.to));
  const x0 = left + 104, at = (t: number) => x0 + (t - from) / (to - from) * (right - x0);
  const roomH = Math.min(24, 200 / Math.max(1, center.rooms.length)), roomsTop = H - 40 - roomH * center.rooms.length;
  const top = 88, rowH = Math.min(24, (roomsTop - 26 - top) / Math.max(1, people.length));
  const hours = (y: number, bottom: number) => {
    for (let t = Math.ceil(from / 4) * 4; t <= to; t += 4) {
      doc.moveTo(at(t), y).lineTo(at(t), bottom).lineWidth(0.4).stroke("#B9CDD0");
      if (at(t) < right - 8) { doc.fillColor(ink); fit(show(t).replace(":00", ""), at(t) + 2, y - 11, 40, 8); }
    }
  };
  hours(top, top + rowH * people.length);
  people.forEach((p, i) => {
    const y = top + i * rowH, h = rowH - 2, size = Math.min(10, rowH * 0.55);
    doc.fillColor(ink); fit(p.name, left, y + (h - size * 1.2) / 2, 98, size, "b");
    for (const b of blocks(plan, p.id)) {
      const k = center.rooms.findIndex((r) => r.id === b.at), w = at(b.to) - at(b.from) - 0.8;
      if (b.at === "free") doc.rect(at(b.from), y, w, h).lineWidth(0.6).stroke("#7C979C");
      else doc.rect(at(b.from), y, w, h).fill(b.at === "break" ? ink : TINTS[k % TINTS.length].pale);
      if (k >= 0) doc.rect(at(b.from), y, Math.min(3, w), h).fill(TINTS[k % TINTS.length].deep);
      doc.fillColor(b.at === "break" ? "#fff" : ink);
      doc.font("r").fontSize(size * 0.95);
      const name = b.at === "free" && doc.widthOfString("Free to help") > w - 3 ? "Free" : placeName(s.day, b.at);
      if (w > (b.at === "free" ? 20 : 12)) fit(name, at(b.from) + (k >= 0 ? 5 : 2), y + (h - size * 0.95 * 1.2) / 2, w - (k >= 0 ? 6 : 3), size * 0.95, "r");
    }
  });
  const all = needs(center), { counts } = check(center, plan);
  doc.fillColor(ink); fit("Children, and staff in the room, at each half hour", left, roomsTop - 24, 300, 9, "b");
  center.rooms.forEach((r, i) => {
    const y = roomsTop + i * roomH, h = roomH - 2, size = Math.min(8.5, roomH * 0.42);
    doc.fillColor(ink); fit(r.name, left, y + (h - size * 1.2) / 2, 98, Math.min(10, roomH * 0.55), "b");
    for (let t = Math.floor(from / 2) * 2; t < to; t += 2) {
      // The worst quarter of the half hour is shown.
      const over = (n: { children: number; groupMax: number | null }) => n.groupMax !== null && n.children > n.groupMax;
      const worst = [t, t + 1].filter((q) => all[q].rooms.has(r.id)).map((q) => ({ n: all[q].rooms.get(r.id)!, staff: counts[q].get(r.id) ?? 0 })).sort((a, b) => Number(over(b.n)) - Number(over(a.n)) || (a.staff - a.n.staff) - (b.staff - b.n.staff) || b.n.children - a.n.children)[0];
      if (!worst) continue;
      const w = at(t + 2) - at(t) - 0.8, short = worst.staff < worst.n.staff || over(worst.n);
      doc.rect(at(t), y, w, h).fill(short ? "#B3123C" : TINTS[i % TINTS.length].pale);
      doc.fillColor(short ? "#fff" : ink);
      fit(String(worst.n.children), at(t), y + h * 0.06, w, size, "r", "center");
      fit(`${worst.staff}/${worst.n.staff}`, at(t), y + h * 0.5, w, size, "b", "center");
    }
  });
  doc.fillColor(ink); fit(`Top number: children expected. Below it: staff in the room / staff the rule asks for. ${STATES[center.state].name}: ${STATES[center.state].sources.map((x) => x.name).join("; ")}, as read on ${STATES[center.state].read}. The director is responsible for the ratios.`, left, H - 26, right - left, 7.5);
  doc.end();
  await done;
  return new Uint8Array(Buffer.concat(parts));
}
