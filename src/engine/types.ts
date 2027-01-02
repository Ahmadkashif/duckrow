/** Times are slots of 15 minutes from midnight: 32 is 8:00. A span includes `from` and stops before `to`. */
export type Span = { from: number; to: number };
export type StateId = "FL" | "VA" | "IA";

/** When Virginia's limit on the size of a group is off, besides rest time and the first and last hour. */
export type Larger = "outdoors" | "meal" | "trip" | "special";

export type Kids = Span & { band: string; count: number };
export type Room = {
  id: string; name: string; kids: Kids[]; nap: Span | null;
  /** The center's own stricter limit of children for each adult. It can never loosen the state's. */
  own?: number | null;
  /** For these times the children are in another room. */
  joins?: (Span & { room: string })[];
  /** For these times the director says that something takes the limit on the size of the group away. */
  larger?: (Span & { reason: Larger })[];
};
export type Staff = Span & {
  id: string; name: string; home: string | null;
  /** Rooms they may work in. Empty means all. */
  rooms: string[];
  /** May be in charge of a group. Virginia asks for one in each group; elsewhere it is only a wish. */
  lead: boolean;
  /** Counted only when nobody else is free, such as the director. */
  reserve: boolean;
  breaks: (Span & { slots: number })[];
};
export type Center = {
  state: StateId; open: number; close: number;
  /** Staff on a break stay in the building and can be called. */
  breaksInside: boolean;
  rooms: Room[]; staff: Staff[];
};
export type Group = { band: string; count: number }[];

/** What the rule asks for one group at one time. */
export type Need = {
  children: number;
  /** Adults in the room. */
  staff: number;
  /** Adults who must be in the building because of this group, those in the room included. */
  building: number;
  /** Children for each adult. */
  ratio: number;
  /** The largest group allowed, or null when there is no limit now. */
  groupMax: number | null;
  /** Keys of the rule lines used, for showing the source. */
  rules: string[];
  /** Something a person must check. */
  ask?: string;
};
/** Where somebody is in each slot: a room id, "break", "free" (in the building, not needed) or null (not at work). */
export type Place = string | null;
export type Plan = { place: Record<string, Place[]>; missed: { staff: string; slots: number }[] };
export type Short = Span & { room: string | null; missing: number; kind: "ratio" | "lead" | "building" | "group"; why: string };
/** A decision by a person, which planning must keep. */
export type Fixed = Span & { staff: string; at: string };
