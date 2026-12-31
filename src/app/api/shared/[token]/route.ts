import { z } from "zod";
import { lastApproval, type StaffRow } from "@/product/days";
import { DateText } from "@/product/shapes";
import { visitor } from "@/server/api";
import { notFound } from "@/server/errors";
import { scoped } from "@/server/scoped";

/** A teacher says they have seen the plan of one day. Nothing else can be changed by link. */
export const POST = visitor<StaffRow & { seen: string | null; seen_at: string }>("staff", async ({ visit, body }) => {
  const { date } = await body(z.object({ date: DateText }));
  const a = lastApproval({ data: scoped(visit.workspaceId) }, date);
  if (!a || !JSON.parse(a.state).center.staff.some((s: StaffRow) => s.id === visit.row.id)) throw notFound("That day");
  if (visit.row.seen === a.id) return;
  visit.update({ seen: a.id, seen_at: new Date().toISOString() });
  visit.record(visit.row.name, "plan.seen", date);
});
