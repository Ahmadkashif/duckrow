/** Slot to clock time: 32 is "8:00 AM", or "8:00" in the 24-hour style. */
export function show(slot: number, clock: "12" | "24" = "12"): string {
  const m = slot * 15, h = Math.floor(m / 60) % 24, mm = String(m % 60).padStart(2, "0");
  return clock === "24" ? `${h}:${mm}` : `${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}`;
}
/** Minutes from midnight for "7", "7:30", "7.30am", "0730", "3p", "15:00". Null when it is no time.
 *  Without am or pm, `after` says the time must come later than that: "8-5" ends at 17:00. */
export function minutes(text: string, after?: number): number | null {
  const m = /^\s*(\d{1,2})(?:[:.h]?(\d{2}))?(?::\d{2})?\s*([ap])?\.?\s*m?\.?\s*$/i.exec(text);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0), half = m[3]?.toLowerCase();
  if (h > 23 || min > 59 || (half && (h > 12 || h === 0))) return null;
  if (half) h = (h % 12) + (half === "p" ? 12 : 0);
  let v = h * 60 + min;
  if (!half && h <= 12) {
    // A center's day: 1 to 5 is the afternoon, and an end is after its start.
    if (after === undefined ? h >= 1 && h < 5 : v <= after) v += 720;
  }
  return v < 1440 && (after === undefined || v > after) ? v : null;
}
/** Minutes from midnight as clock time: 490 is "8:10 AM". */
export const showMinutes = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m % 1440 < 720 ? "AM" : "PM"}`;
/** To the 15-minute step at or before (start) and at or after (end), so a plan never leaves out part of a child's stay. */
export const startSlot = (min: number) => Math.floor(min / 15);
export const endSlot = (min: number) => Math.ceil(min / 15);
/** The other way round for staff, so that nobody is counted before they come or after they have gone. */
export const staffSpan = (from: number, to: number) => ({ from: Math.ceil(from / 15), to: Math.floor(to / 15) });
