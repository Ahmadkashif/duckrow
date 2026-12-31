import { z } from "zod";
import { approveDay, changeDay, readDay, resetDay, undoDay } from "@/product/days";
import { ActionShape, DateText } from "@/product/shapes";
import { api } from "@/server/api";

const Ask = z.object({ date: DateText, base: z.number().int().min(0) }).and(z.discriminatedUnion("ask", [
  z.object({ ask: z.literal("change"), action: ActionShape }),
  z.object({ ask: z.literal("undo") }),
  z.object({ ask: z.literal("reset") }),
  z.object({ ask: z.literal("approve"), reason: z.string().trim().max(500).default(""), email: z.boolean().default(false) }),
]));
export const GET = api(({ ws, req }) => ({ view: readDay(ws, DateText.parse(new URL(req.url).searchParams.get("date") ?? "")) }));
export const POST = api(async ({ ws, body }) => {
  const a = await body(Ask);
  switch (a.ask) {
    case "change": return { view: changeDay(ws, a.date, a.base, a.action) };
    case "undo": return { view: undoDay(ws, a.date, a.base) };
    case "reset": return { view: resetDay(ws, a.date, a.base) };
    case "approve": return { view: await approveDay(ws, a.date, a.base, a.reason, a.email) };
  }
});
