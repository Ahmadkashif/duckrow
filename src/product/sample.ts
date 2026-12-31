import type { CenterFacts, Person, Room } from "./shapes.ts";

/** A made-up center in Florida. Every name, number and address here is invented. */
const all = [1, 2, 3, 4, 5];
export const sampleCenter: CenterFacts = {
  name: "Willow Pond Child Care (sample)", state: "FL", tz: "America/New_York", open: 28, close: 72,
  lunch: { slots: 2, from: 44, to: 58, over: 24 }, rests: 0, breaksInside: false,
};
const kids = (band: string, ...rows: [count: number, from: number, to: number][]) => rows.map(([count, from, to]) => ({ band, count, from, to, days: all }));
export const sampleRooms: Omit<Room, "id">[] = [
  { name: "Ducklings", nap: null, own: null, usual: kids("0", [2, 28, 64], [3, 31, 68], [2, 34, 70], [1, 36, 62]) },
  { name: "Turtles", nap: null, own: null, usual: kids("1", [3, 29, 66], [4, 32, 68], [3, 34, 70], [2, 36, 64]) },
  { name: "Otters", nap: { from: 50, to: 58 }, own: null, usual: kids("2", [4, 28, 65], [6, 32, 68], [5, 34, 71], [2, 36, 62]) },
  { name: "Foxes", nap: { from: 51, to: 59 }, own: null, usual: kids("3", [3, 29, 64], [6, 32, 68], [5, 34, 70]) },
  { name: "Bears", nap: { from: 51, to: 58 }, own: null, usual: kids("4", [4, 28, 62], [9, 33, 66], [6, 35, 70]) },
];
type P = Omit<Person, "id">;
let n = 0;
const person = (name: string, home: string | null, from: number, to: number, more: Partial<P> = {}): P => ({ name, home, rooms: [], lead: true, reserve: false, shifts: [{ from, to, days: all }], lunch: null, phone: `(305) 555-01${String(n++).padStart(2, "0")}`, email: "", ...more });
/** Homes are room names here, and become ids when the sample is made. */
export const samplePeople: P[] = [
  person("Ana Ruiz", "Ducklings", 28, 62), person("Teresa Nolan", "Ducklings", 31, 68, { lead: false }),
  person("Priya Sethi", "Turtles", 28, 62), person("Grace Liu", "Turtles", 32, 68, { lead: false }),
  person("Ben Okafor", "Otters", 28, 62), person("Marcus Reid", "Otters", 34, 70, { lead: false }),
  person("Sofia Marin", "Foxes", 29, 66), person("Imani Brooks", "Foxes", 56, 72, { lead: false }),
  person("Caleb Stone", "Bears", 28, 62), person("Noor Haddad", "Bears", 54, 72, { lead: false }),
  person("Flo Adams", null, 36, 71), person("Jun Park", null, 44, 72, { lead: false }), person("Lena Frost", null, 28, 50),
  person("Dana Whitlock", null, 32, 68, { reserve: true, lunch: 0 }),
];
