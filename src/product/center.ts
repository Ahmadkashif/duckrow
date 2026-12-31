import { db } from "../server/db.ts";
import { notFound, Oops } from "../server/errors.ts";
import { assertRoom } from "../server/plans.ts";
import type { Workspace } from "../server/workspace.ts";
import { STATES } from "../engine/index.ts";
import { type CenterFacts, type Person, type Room, ZONES } from "./shapes.ts";

type Ws = Pick<Workspace, "id" | "name" | "data" | "record">;
type Row = Record<string, string | number | null>;
const parse = (v: unknown) => JSON.parse(String(v));

export function readCenter(ws: Pick<Ws, "name" | "data">): CenterFacts | null {
  const [r] = ws.data.list<Row>("center");
  return r ? { name: ws.name, state: r.state as CenterFacts["state"], tz: r.tz as CenterFacts["tz"], open: Number(r.open), close: Number(r.close), lunch: parse(r.lunch), rests: Number(r.rests), breaksInside: !!r.breaks_inside } : null;
}
export function needCenter(ws: Pick<Ws, "name" | "data">): CenterFacts {
  const c = readCenter(ws);
  if (!c) throw new Oops(409, "Set up your center first.", "no_center");
  return c;
}
const toRoom = (r: Row): Room => ({ id: String(r.id), name: String(r.name), usual: parse(r.usual), nap: r.nap ? parse(r.nap) : null, own: r.own as number | null });
const toPerson = (r: Row): Person => ({ id: String(r.id), name: String(r.name), home: r.home as string | null, rooms: parse(r.rooms), lead: !!r.lead, reserve: !!r.reserve, shifts: parse(r.shifts), lunch: r.lunch as number | null, phone: String(r.phone), email: String(r.email) });
export const readRooms = (ws: Pick<Ws, "data">) => ws.data.list<Row>("room").map(toRoom);
export const readPeople = (ws: Pick<Ws, "data">) => ws.data.list<Row>("staff").map(toPerson);

export function saveCenter(ws: Ws, given: CenterFacts) {
  const old = readCenter(ws);
  if (!ZONES[given.state].some((z) => z.id === given.tz)) throw new Oops(400, `${STATES[given.state].name} does not use that time zone.`);
  if (old && old.state !== given.state && readRooms(ws).length) throw new Oops(409, "The state can't change while the center has rooms, because the age groups are different. Remove the rooms first, or make a new workspace.");
  const { name, breaksInside, ...rest } = given;
  const row = { ...rest, breaks_inside: breaksInside };
  const [r] = ws.data.list<Row>("center");
  if (r) ws.data.update("center", String(r.id), row); else ws.data.insert("center", row);
  if (name !== ws.name) db().prepare("update organization set name = ? where id = ?").run(name, ws.id);
  ws.record(old ? "center.changed" : "center.made", name, old ?? undefined, given);
}

function roomRow(ws: Ws, given: Omit<Room, "id">) {
  if (!given.usual.length) return given;
  const { state } = needCenter(ws);
  const known = STATES[state].bands.map((b) => b.id);
  for (const u of given.usual) if (!known.includes(u.band)) throw new Oops(400, `The rules for ${STATES[state].name} have no such age group. Choose one from the list.`);
  return given;
}
const sameName = (table: string, ws: Ws, name: string, id?: string) => ws.data.list<Row>(table).some((r) => r.id !== id && String(r.name).toLowerCase() === name.toLowerCase());
export function addRoom(ws: Ws, given: Omit<Room, "id">): Room {
  assertRoom(ws.id, "rooms");
  if (sameName("room", ws, given.name)) throw new Oops(409, `There is already a room called ${given.name}.`);
  const r = toRoom(ws.data.insert<Row>("room", roomRow(ws, given)));
  ws.record("room.added", r.name);
  return r;
}
export function changeRoom(ws: Ws, id: string, given: Omit<Room, "id">): Room {
  const old = toRoom(ws.data.get<Row>("room", id, "That room"));
  if (sameName("room", ws, given.name, id)) throw new Oops(409, `There is already a room called ${given.name}.`);
  const r = toRoom(ws.data.update<Row>("room", id, roomRow(ws, given)));
  ws.record("room.changed", r.name, old, r);
  return r;
}
export function removeRoom(ws: Ws, id: string) {
  const r = ws.data.remove<Row>("room", id, "That room");
  for (const p of readPeople(ws)) if (p.home === id || p.rooms.includes(id)) ws.data.update("staff", p.id, { home: p.home === id ? null : p.home, rooms: p.rooms.filter((x) => x !== id) });
  ws.record("room.removed", String(r.name));
}
function personRow(ws: Ws, given: Omit<Person, "id">) {
  const rooms = readRooms(ws).map((r) => r.id);
  for (const id of [...given.rooms, ...(given.home ? [given.home] : [])]) if (!rooms.includes(id)) throw notFound("That room");
  if (given.home && given.rooms.length && !given.rooms.includes(given.home)) throw new Oops(400, `${given.name} can't work in their own room. Tick it too.`);
  return given;
}
export function addPeople(ws: Ws, given: Omit<Person, "id">[]): Person[] {
  assertRoom(ws.id, "staff", { adding: given.length });
  const start = Date.now(); // each a little later than the last, so the list keeps its order
  return db().transaction(() => given.map((g, i) => {
    if (sameName("staff", ws, g.name)) throw new Oops(409, `${g.name} is already on the list. Add a letter to tell them apart.`);
    const p = toPerson(ws.data.insert<Row>("staff", { ...personRow(ws, g), created_at: new Date(start + i).toISOString() }));
    ws.record("staff.added", p.name);
    return p;
  }))();
}
export function changePerson(ws: Ws, id: string, given: Omit<Person, "id">): Person {
  const old = toPerson(ws.data.get<Row>("staff", id, "That person"));
  if (sameName("staff", ws, given.name, id)) throw new Oops(409, `${given.name} is already on the list.`);
  const p = toPerson(ws.data.update<Row>("staff", id, personRow(ws, given)));
  ws.record("staff.changed", p.name, old, p);
  return p;
}
export const removePerson = (ws: Ws, id: string) => { ws.record("staff.removed", String(ws.data.remove<Row>("staff", id, "That person").name)); };
