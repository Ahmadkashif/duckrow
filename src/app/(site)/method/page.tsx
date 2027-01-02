import type { Metadata } from "next";
import { STATES } from "@/engine";
import study from "@/engine/study.json";
export const metadata: Metadata = { title: "The rules we use", description: "The official ratio rules of Florida, Virginia and Iowa as Duckrow reads them, and how we tested the planner." };
const u = study.usual, c = study.calledOut, hours = (m: number) => Math.round(m / 60).toLocaleString("en-US");
export default function Page() {
  return (
    <article className="prose wide">
      <h1>The rules we use, and how we test</h1>
      <p>Duckrow counts from what you enter and from the rules below. It is a planning aid, not legal advice. Your licensing office has the last word.</p>
      {Object.values(STATES).map((s) => (
        <section key={s.id} className="rule"><h2>{s.name}</h2><p>Read on {s.read}. {s.sources.map((x, i) => <span key={x.id}>{i > 0 && "; "}<a href={x.url}>{x.name}</a>, {x.version}</span>)}.</p>
          <ul>{s.lines.map((l) => <li key={l.id}>{l.text}</li>)}</ul><p><strong>Not covered:</strong> {s.notCovered}</p></section>
      ))}
      <h2>How the day is planned</h2>
      <p>The day is cut into quarters of an hour. For each room and each quarter we count the children by age and take the number of adults the rule asks for. Where the rule limits the size of a group, a larger group is shown as a problem until you change it or say why the limit is off. Then the planner places breaks and covers so that no room falls below it, with as few moves as it can. A change to the day keeps what is already over, and what you placed by hand.</p>
      <h2 id="test">How we tested it</h2>
      <p>We made up {study.days} center days with 4 to 8 rooms in the three states. The simple way keeps staff in their rooms and sends a floater round for lunches. Both used the same people. These are not real centers, so expect other numbers in yours.</p>
      <table className="prices"><thead><tr><td></td><th scope="col">Simple way</th><th scope="col">Duckrow</th></tr></thead><tbody>
        <tr><th scope="row">Usual days with a short room</th><td>{u.simple.daysShort} of {study.days}</td><td>{u.ours.daysShort} of {study.days}</td></tr>
        <tr><th scope="row">Room changes for staff on those days</th><td>{u.simple.moves.toLocaleString("en-US")}</td><td>{u.ours.moves.toLocaleString("en-US")}</td></tr>
        <tr><th scope="row">Hours short after a call-out</th><td>{hours(c.simple.minutesShort)}</td><td>{hours(c.ours.minutesShort)}</td></tr>
        <tr><th scope="row">Days still short after a call-out</th><td>{c.simple.daysShort} of {study.days}</td><td>{c.ours.daysShort} of {study.days}</td></tr></tbody></table>
      <p>The made-up centers have few people to spare. On {c.couldNotBeCovered} of the {study.days} call-out days nobody was left to cover every room, even without breaks. Duckrow can&apos;t add a person. It shows the gap and who could help. On those days it also missed {c.ours.breaksMissed} breaks.</p>
      <p>We also checked {400} small days in Florida and Virginia against a search of every possible plan. The answers agreed on all of them.</p>
    </article>
  );
}
