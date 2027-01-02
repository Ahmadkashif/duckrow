import type { Group, Need, StateId } from "./types.ts";

/** Short tables written by us from the official texts. Each line names the text it comes from. */
type Line = { id: string; text: string; source: string };
type Source = { id: string; name: string; url: string; version: string };
type Band = { id: string; name: string; ratio: number; groupMax: number | null; nap: number | null };
export type StateRules = { id: StateId; name: string; read: string; sources: Source[]; bands: Band[]; lines: Line[]; notCovered: string };

export const STATES: Record<StateId, StateRules> = {
  FL: {
    id: "FL", name: "Florida", read: "2026-12-31",
    sources: [
      { id: "statute", name: "Section 402.305(4), Florida Statutes", url: "https://www.flsenate.gov/laws/statutes/2026/402.305", version: "2026 statutes" },
      { id: "handbook", name: "Child Care Facility Handbook, section 2.4, part of rule 65C-22.001", url: "https://flrules.org/gateway/ruleno.asp?id=65C-22.001", version: "in force from 2026-09-01" },
    ],
    bands: [
      { id: "0", name: "Under 1 year", ratio: 4, groupMax: null, nap: null },
      { id: "1", name: "1 year", ratio: 6, groupMax: null, nap: null },
      { id: "2", name: "2 years", ratio: 11, groupMax: null, nap: 0 },
      { id: "3", name: "3 years", ratio: 15, groupMax: null, nap: 0 },
      { id: "4", name: "4 years", ratio: 20, groupMax: null, nap: 0 },
      { id: "5", name: "5 years and older", ratio: 25, groupMax: null, nap: 0 },
    ],
    lines: [
      { id: "table", source: "statute", text: "One adult for 4 children under 1, 6 aged 1, 11 aged 2, 15 aged 3, 20 aged 4, and 25 aged 5 or older." },
      { id: "largest", source: "statute", text: "In a group where all are 2 or older, the age with the most children sets the ratio." },
      { id: "mixed0", source: "handbook", text: "A mixed group with a child under 1 needs one adult for every 4 children of any age." },
      { id: "mixed1", source: "handbook", text: "A mixed group with a child aged 1, and none under 1, needs one adult for every 6 children of any age." },
      { id: "nap", source: "handbook", text: "At nap time an adult must be within sight and hearing of all the children. The other adults the ratio asks for must be in the building, on the same floor, and ready to be called. This does not apply to children under 24 months." },
    ],
    notCovered: "Drop-in care, evening care, field trips, water activities and transport have rules of their own. Some counties, and religious exempt providers, also follow other rules.",
  },
  VA: {
    id: "VA", name: "Virginia", read: "2026-12-31",
    sources: [
      { id: "350", name: "8VAC20-780-350, ratio and group size", url: "https://law.lis.virginia.gov/admincode/title8/agency20/chapter780/section350/", version: "in force from 2021-10-13" },
      { id: "340", name: "8VAC20-780-340, supervision of children", url: "https://law.lis.virginia.gov/admincode/title8/agency20/chapter780/section340/", version: "as shown on 2026-12-31" },
    ],
    bands: [
      { id: "0", name: "Under 16 months", ratio: 4, groupMax: 12, nap: null },
      { id: "16", name: "16 to 23 months", ratio: 5, groupMax: 15, nap: 10 },
      { id: "2", name: "2 years", ratio: 8, groupMax: 24, nap: 16 },
      { id: "3", name: "3 years to school age", ratio: 10, groupMax: 30, nap: 20 },
      { id: "s", name: "School age to 8 years", ratio: 18, groupMax: null, nap: null },
      { id: "9", name: "9 to 12 years", ratio: 20, groupMax: null, nap: null },
    ],
    lines: [
      { id: "table", source: "350", text: "One adult for 4 children under 16 months, 5 from 16 to 23 months, 8 aged 2, 10 from 3 to school age, 18 from school age to 8 years, and 20 from 9 to 12 years." },
      { id: "size", source: "350", text: "The largest groups are 12 under 16 months, 15 from 16 to 23 months, 24 aged 2, and 30 from 3 to school age. The limit is off at rest time, outdoors, at meals and snacks, on trips and in transport, and for special group activities. It is also off in the first and last hour when the center opens for more than 6 hours." },
      { id: "youngest", source: "350", text: "In a mixed group the youngest child sets the ratio and the group size." },
      { id: "nap", source: "350", text: "At rest time one adult may watch 10 children from 16 to 23 months, 16 aged 2, or 20 of preschool age. The adult stays in the same space, and watches one room only." },
      { id: "napextra", source: "350", text: "At rest time one more staff member must be on site and ready to help at once." },
      { id: "two", source: "340", text: "While a child is present, one person qualified as a program leader must be on the premises, with a second person of at least 16 at hand." },
      { id: "lead", source: "340", text: "Each group needs a person qualified as a program leader regularly present." },
    ],
    notCovered: "Balanced mixed-age groups, evening and overnight care, field trips, water activities and transport have rules of their own.",
  },
  IA: {
    id: "IA", name: "Iowa", read: "2026-12-31",
    sources: [{ id: "109.8", name: "Iowa Administrative Code 441-109.8(237A), staff ratio requirements", url: "https://www.legis.iowa.gov/docs/iac/rule/441.109.8.pdf", version: "in force from 2025-07-01" }],
    bands: [
      { id: "0", name: "2 weeks to 17 months", ratio: 4, groupMax: null, nap: null },
      { id: "18", name: "18 to 23 months", ratio: 4, groupMax: null, nap: null },
      { id: "2", name: "2 years", ratio: 7, groupMax: null, nap: 0 },
      { id: "3", name: "3 years", ratio: 10, groupMax: null, nap: 0 },
      { id: "4", name: "4 years", ratio: 12, groupMax: null, nap: 0 },
      { id: "5", name: "5 to 9 years", ratio: 15, groupMax: null, nap: 0 },
      { id: "10", name: "10 years and older", ratio: 20, groupMax: null, nap: 0 },
    ],
    lines: [
      { id: "table", source: "109.8", text: "One adult for 4 children under 2, 7 aged 2, 10 aged 3, 12 aged 4, 15 aged 5 to 9, and 20 aged 10 or older." },
      { id: "majority", source: "109.8", text: "In a group where all are 4 or older, the age of the majority sets the ratio." },
      { id: "threefour", source: "109.8", text: "Children aged 3, 4 and 5 may be together with one adult for every 12." },
      { id: "toddlers", source: "109.8", text: "Children from 18 months to 3 years may be together if it suits their development. With a child under 2 in that group, the ratio is one adult for 7." },
      { id: "consultant", source: "109.8", text: "Other mixes of ages need the approval of a licensing consultant." },
      { id: "nap", source: "109.8", text: "At nap time at least one adult must be in every room where children rest, and the center must still be able to cover the full ratio. Children under 2 always keep their full ratio." },
      { id: "two", source: "109.8", text: "With more than 8 children on the premises, at least two staff members must be there." },
      { id: "edge", source: "109.8", text: "For two hours or less at the start and the end of the day, one adult may care for up to 8 children, with no more than 4 of them under 2, when no more than 8 children are in the center." },
    ],
    notCovered: "Field trips, transport, school closings, and staff under 18 have rules of their own. The rule gives no number for the size of a group: the state assigns it for each center, and Duckrow does not check it.",
  },
};

export const total = (g: Group) => g.reduce((n, k) => n + k.count, 0);
export type Moment = { nap: boolean; slot: number; open: number; close: number; inCenter: number; own?: number | null; larger?: boolean };

/** How many adults the rule asks for, for one group of children at one time. */
export function need(state: StateId, group: Group, m: Moment): Need {
  const s = STATES[state];
  const order = s.bands.map((b) => b.id);
  const counts = new Map<string, number>();
  for (const k of group) {
    if (!order.includes(k.band)) throw new Error(`There is no age group "${k.band}" in the rules for ${s.name}`);
    if (k.count > 0) counts.set(k.band, (counts.get(k.band) ?? 0) + k.count);
  }
  const children = total([...counts].map(([band, count]) => ({ band, count })));
  if (!children) return { children: 0, staff: 0, building: 0, ratio: 0, groupMax: null, rules: [] };

  const here = s.bands.filter((b) => counts.has(b.id));
  const [youngest] = here;
  // The age with the most children. In a tie, the stricter one.
  const largest = [...here].sort((a, b) => counts.get(b.id)! - counts.get(a.id)! || a.ratio - b.ratio)[0];
  const only = (...ids: string[]) => here.every((b) => ids.includes(b.id));
  const rules = ["table"];
  let ratio = youngest.ratio, ask: string | undefined;
  if (here.length > 1) {
    if (state === "FL") {
      if (youngest.id === "0") rules.push("mixed0");
      else if (youngest.id === "1") rules.push("mixed1");
      else { ratio = largest.ratio; rules.push("largest"); }
    } else if (state === "VA") rules.push("youngest");
    else if (only("4", "5", "10")) {
      // Without a true majority the youngest is the safe reading.
      ratio = counts.get(largest.id)! * 2 > children ? largest.ratio : youngest.ratio; rules.push("majority");
    } else if (only("3", "4")) { ratio = 12; rules.push("threefour"); }
    else if (only("18", "2")) { ratio = 7; rules.push("toddlers"); }
    else if (!only("0", "18")) { rules.push("consultant"); ask = "This mix of ages needs the approval of your licensing consultant. The youngest child's ratio is used."; }
  }
  let full = Math.ceil(children / ratio);
  const edge = (hours: number) => m.slot < m.open + hours * 4 || m.slot >= m.close - hours * 4;

  let groupMax = youngest.groupMax;
  if (groupMax !== null) {
    rules.push("size");
    // Rest time is described from 16 months on, so a group with a younger child keeps its limit.
    if ((m.nap && youngest.nap !== null) || m.larger || (edge(1) && m.close - m.open > 24)) groupMax = null;
  }
  // The center's own stricter limit is a choice for the waking day; at rest time the state's rule applies.
  if (m.nap && here.every((b) => b.nap !== null)) {
    rules.push("nap");
    if (state === "VA") { rules.push("napextra"); return { children, staff: Math.ceil(children / youngest.nap!), building: Math.ceil(children / youngest.nap!), ratio: youngest.nap!, groupMax, rules, ask }; }
    return { children, staff: 1, building: full, ratio, groupMax, rules, ask };
  }
  if (m.own && m.own < ratio) { ratio = m.own; full = Math.ceil(children / ratio); }
  if (state === "IA" && edge(2) && m.inCenter <= 8 && children === m.inCenter) {
    const small = (counts.get("0") ?? 0) + (counts.get("18") ?? 0);
    if (small <= 4 && full > 1) return { children, staff: 1, building: 1, ratio: 8, groupMax, rules: [...rules, "edge"], ask };
  }
  return { children, staff: full, building: full, ratio, groupMax, rules, ask };
}

/** The fewest adults in the building. `asked` is the sum of what every room asks for. */
export function onSite(state: StateId, children: number, asked: number, resting: boolean): { staff: number; rules: string[] } {
  if (!children) return { staff: 0, rules: [] };
  // The extra person at rest time must be free to come, so adults that other rooms need don't count.
  if (state === "VA") return resting ? { staff: Math.max(2, asked + 1), rules: ["two", "napextra"] } : { staff: Math.max(2, asked), rules: ["two"] };
  if (state === "IA" && children > 8) return { staff: Math.max(2, asked), rules: ["two"] };
  return { staff: Math.max(1, asked), rules: [] };
}
