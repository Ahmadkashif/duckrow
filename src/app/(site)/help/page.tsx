import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Help", description: "Staff lists, ratios, call-outs, approvals and staff links." };
const QA: [string, string][] = [
  ["Which states does it work for?", "Florida, Virginia and Iowa. For other states it can't plan yet. Tell us which one you need."],
  ["How should I write my staff list?", "One person on a line: \"Ana Ruiz, 7:00 to 3:30, Turtles, lead\". Write \"floater\" for someone without a room and \"director\" for someone who only steps in when needed. Copying from a spreadsheet works too."],
  ["How do I write days off and leave?", "Write \"off Friday\", \"Mon, Wed, Fri\" or \"Mon to Thu\" in the line. A line with words that Duckrow does not understand, such as \"on leave until May\", is shown under \"Not read\". That person is not planned until you correct the line. Staff times are counted in full quarters of an hour: someone who starts at 8:10 counts from 8:15."],
  ["What does the sign-in report need?", "A CSV file with headings for room, date, time in and time out. Most childcare software can export one. It is read on your computer, and names are not sent."],
  ["What does 3/2 mean?", "Three staff are in the room and the rule asks for two."],
  ["Why does it say a room is short?", "Choose the room. The panel shows the children counted, the number of adults the rule asks for, and a link to the official text."],
  ["Why does it say a group is too large?", "Virginia limits the size of a group by age. More adults don't change that limit. It is off at rest time, in the first and last hour of a day longer than 6 hours, outdoors, at meals and snacks, on trips, and for special group activities. Rest time and the first and last hour are known. For the others, choose the room and say when."],
  ["Can I move someone myself?", "Yes. Choose the person, then \"Put them somewhere yourself\". Only they move, and you see at once if a room is short. Later planning keeps your choice until you let it go."],
  ["The plan can't cover the day. What now?", "Look at \"What would help\". It lists people who could stay late or come early, and rooms that may share under the rule. Ask them first, then choose it."],
  ["I approved a plan and then something changed.", "Make the change and approve again. Both plans are kept, and the list \"Tell\" shows only the people whose day is different."],
  ["Can a teacher see everyone's hours?", "No. Their link shows their own approved days, and the first names of those in the room with them. You can replace or switch off the link under Staff."],
  ["Is this proof for an inspector?", "It is a record of what you planned and approved, with the rule for every quarter of an hour. Who really came is in your sign-in and time records."],
  ["What about holidays?", "Open the day and choose \"Close the center this day\". Approve it, and your staff can see it on their pages."],
  ["Does it plan weekends?", "Not yet. It plans Monday to Friday."],
];
export default function Page() {
  return (
    <article className="prose">
      <h1>Help</h1>
      {QA.map(([q, a]) => <section key={q}><h2 className="q">{q}</h2><p>{a}</p></section>)}
      <p>Something else? <Link href="/contact">Write to us</Link>.</p>
    </article>
  );
}
