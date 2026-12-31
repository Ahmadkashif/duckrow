import type { Metadata } from "next";
import Link from "next/link";
import { OpenSample } from "@/client/sample";
export const metadata: Metadata = { title: "How it works", description: "From your staff list to an approved day plan, and what happens when a teacher calls out." };
const steps: { h: string; p: string[]; img: string; alt: string }[] = [
  { h: "Say who is there", p: ["Add your rooms and how many children you expect, or fill that in from your software's sign-in report. Names in the report are never read.", "Paste your staff list with hours and rooms. You check it before it is saved."], img: "rooms", alt: "The rooms of a center with the children expected in each" },
  { h: "Look at the day", p: ["Every room is drawn for every quarter of an hour, with the staff there and the staff the rule asks for. Breaks and covers are already placed.", "Choose a room to read the rule behind its number, with a link to the official text."], img: "day", alt: "A day plan with a picture of each room and strips below" },
  { h: "Tap who is out", p: ["At 6:40 a teacher texts that they are sick. Choose their name and the rest of the day is planned again. You see who moves and when.", "If the day can't be covered, Duckrow says when and where, and suggests who could stay late or come early. You ask them, then you decide."], img: "out", alt: "The same day after a call-out, with the gap and suggestions" },
  { h: "Approve and tell everyone", p: ["Your approval is kept with your name and the time. Print the sheet, and send each person their own day by text or email.", "Approve a day that is still short and Duckrow asks you why. The reason is kept with the plan."], img: "approve", alt: "An approved day with a list of people to tell" },
];
export default function Page() {
  return (
    <div className="how">
      <header><h1>A day plan before the first car pulls in</h1><p>Four steps. The first takes the longest, and you do it once.</p></header>
      <ol>{steps.map((s, i) => <li key={s.h}><div><h2><span aria-hidden="true">{i + 1}</span>{s.h}</h2>{s.p.map((p) => <p key={p}>{p}</p>)}</div><img src={`/shots/${s.img}.webp`} alt={s.alt} width="1000" height="700" loading={i ? "lazy" : undefined} /></li>)}</ol>
      <section className="last"><h2>Look around first</h2><p>The sample center has five rooms, fourteen staff and eight approved days. No account needed.</p><OpenSample className="button big" /></section>
    </div>
  );
}
