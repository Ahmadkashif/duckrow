import { z } from "zod";
import { readDay } from "@/product/days";
import { DateText } from "@/product/shapes";
import { dayCsv, dayPdf, proofCsv, type Sheet } from "@/product/sheet";
import { api, download } from "@/server/api";

const Ask = z.object({ as: z.enum(["pdf", "csv", "proof"]), date: DateText.optional(), approval: z.string().max(64).optional() });
/** A day as a file: the plan on screen by its date, or an approved plan by its id. */
export const GET = api(async ({ ws, req }) => {
  const { as, date, approval } = Ask.parse(Object.fromEntries(new URL(req.url).searchParams));
  let s: Sheet;
  if (approval) {
    const a = ws.data.get<{ date: string; number: number; by_name: string; created_at: string; reason: string; state: string }>("approval", approval, "That plan");
    s = { center: ws.name, date: a.date, day: JSON.parse(a.state), approved: { number: a.number, by: a.by_name, at: a.created_at, reason: a.reason } };
  } else {
    const v = readDay(ws, DateText.parse(date ?? ""));
    s = { center: ws.name, date: v.date, day: v.day, approved: v.same ? v.approved : null };
  }
  const name = `${s.date}${s.approved ? `-plan-${s.approved.number}` : "-draft"}`;
  if (as === "pdf") return download(await dayPdf(s), `${name}.pdf`, "application/pdf", { inline: true });
  return as === "csv" ? download(dayCsv(s), `${name}-staff.csv`, "text/csv; charset=utf-8") : download(proofCsv(s), `${name}-every-15-minutes.csv`, "text/csv; charset=utf-8");
});
