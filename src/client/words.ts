import { show } from "@/engine";

const date = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" }).format(new Date(d));
export const dayText = (d: string) => date(d, { weekday: "long", month: "long", day: "numeric" });
export const dayShort = (d: string) => date(d, { month: "short", day: "numeric" });
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const childText = (n: number) => plural(n, "child", "children");
export const short = (t: number) => show(t).replace(":00", "").replace(" AM", "a").replace(" PM", "p");
export const stamp = (at: string, tz: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(new Date(at));
export const hoursText = (slots: number) => { const m = slots * 15, h = Math.floor(m / 60); return [h && plural(h, "hour"), m % 60 && `${m % 60} minutes`].filter(Boolean).join(" ") || "0 minutes"; };
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
export const daysText = (d: number[]) => (d.length === 5 ? "Monday to Friday" : d.map((x) => DAYS[x - 1]).join(", "));
