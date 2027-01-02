// Checks what the browser sends. Screens import from ./view.ts, so that this checking code is not downloaded.
import { z } from "zod";
import type { Kids } from "../engine/index.ts";

const slot = z.number().int().min(0).max(96);
const text = (max: number) => z.string().trim().max(max);
const days = z.array(z.number().int().min(1).max(5)).min(1, "Choose at least one day").max(5);
const span = { from: slot, to: slot };
const order = [(x: { from: number; to: number }) => x.to > x.from, "The end must be after the start"] as const;
export const DateText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d), "That date does not exist");

export const CenterShape = z.object({
  name: text(120).min(1, "Give the center a name"),
  state: z.enum(["FL", "VA", "IA"], "Duckrow has read the rules of Florida, Virginia and Iowa so far. It can't plan for other states."),
  tz: z.enum(["America/New_York", "America/Chicago"]),
  open: slot, close: slot,
  lunch: z.object({ slots: z.number().int().min(0).max(8), ...span, over: z.number().int().min(4).max(48) }).refine((l) => !l.slots || l.to - l.from >= l.slots, "The lunch window is shorter than a lunch"),
  rests: z.number().int().min(0).max(2),
  breaksInside: z.boolean(),
}).refine((c) => c.close > c.open, "The center must close after it opens");
export const Usual = z.object({ band: z.string().min(1).max(4), count: z.number().int().min(0).max(200), ...span, days }).refine(...order);
export const RoomShape = z.object({
  name: text(60).min(1, "Give the room a name"),
  usual: z.array(Usual).max(60, "A room can have up to 60 lines").default([]),
  nap: z.object(span).refine(...order).nullable().default(null),
  own: z.number().int().min(1).max(30).nullable().default(null),
});
export const Shift = z.object({ ...span, days }).refine(...order);
export const StaffShape = z.object({
  name: text(80).min(1, "Give this person a name"),
  home: z.uuid().nullable(),
  rooms: z.array(z.uuid()).max(30),
  lead: z.boolean(), reserve: z.boolean(),
  shifts: z.array(Shift).max(5).refine((all) => { const d = all.flatMap((s) => s.days); return new Set(d).size === d.length; }, "Two shifts are on the same day"),
  lunch: z.number().int().min(0).max(8).nullable(),
  phone: text(40).regex(/^$|^\+?[\d\s().-]{7,}$/, "That phone number does not look right").default(""),
  email: z.union([z.literal(""), z.email("That email address does not look right").max(200)]).default(""),
});
const kids = z.object({ band: z.string().min(1).max(4), count: z.number().int().min(0).max(200), ...span }).refine(...order) satisfies z.ZodType<Kids>;
const from = slot, start = slot, end = slot, id = z.string().min(1).max(64);
export const ActionShape = z.discriminatedUnion("do", [
  z.object({ do: z.literal("plan"), from }),
  z.object({ do: z.literal("out"), staff: id, from }),
  z.object({ do: z.literal("hours"), staff: id, from, start, end }),
  z.object({ do: z.literal("kids"), room: id, from, kids: z.array(kids).max(60) }),
  z.object({ do: z.literal("join"), room: id, into: id, from, start, end }),
  z.object({ do: z.literal("apart"), room: id, from }),
  z.object({ do: z.literal("nap"), room: id, from, nap: z.object(span).nullable() }),
  z.object({ do: z.literal("larger"), room: id, from, start, end, reason: z.enum(["outdoors", "meal", "trip", "special"]).nullable() }),
  z.object({ do: z.literal("extra"), id: z.uuid(), name: text(80).min(1, "Give this person a name"), lead: z.boolean(), from, start, end }),
  z.object({ do: z.literal("put"), staff: id, at: id, from, start, end }),
  z.object({ do: z.literal("release"), staff: id, from }),
  z.object({ do: z.literal("close"), from }),
]);

export type CenterFacts = z.infer<typeof CenterShape>;
export type Room = z.infer<typeof RoomShape> & { id: string };
export type Person = z.infer<typeof StaffShape> & { id: string };

export * from "./view.ts";
