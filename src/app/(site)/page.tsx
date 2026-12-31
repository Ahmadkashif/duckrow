import Link from "next/link";
import { DayField } from "@/client/fields";
import { Hero } from "@/client/hero";
import { OpenSample } from "@/client/sample";
import { STATES } from "@/engine";
import study from "@/engine/study.json";

export default function Page() {
  return (
    <>
      <div className="sky">
        <div className="hero-words"><h1>Enough adults in every room, all day long</h1>
          <div><p>Duckrow plans your child care center&apos;s staff, breaks and covers against your state&apos;s ratios. When a teacher calls out, it plans the day again.</p>
            <div className="buttons"><Link className="button big" href="/sign-up">Plan your center</Link><OpenSample /></div></div></div>
        <Hero />
      </div>

      <section className="lunch" aria-labelledby="lunch">
        <div className="lunch-words"><h2 id="lunch">Lunch is when a covered day comes undone</h2>
          <p>We made up {study.days} center days and planned each one two ways. Each square is a day. Orange means a room was short at some point, though enough people were at work.</p>
          <p><Link href="/method#test">How we tested it</Link></p></div>
        <figure><DayField short={study.usual.simple.daysShort} label={`${study.usual.simple.daysShort} of ${study.days} days had a short room`} /><figcaption><strong>{study.usual.simple.daysShort} days short</strong>Staff stay in their rooms, and a floater covers lunches one after another.</figcaption></figure>
        <figure><DayField short={study.usual.ours.daysShort} label={`${study.usual.ours.daysShort} of ${study.days} days had a short room`} /><figcaption><strong>{study.usual.ours.daysShort} days short</strong>Duckrow plans every break and cover for the whole day, with the same people.</figcaption></figure>
      </section>

      <section className="paper" aria-labelledby="paper">
        <img className="paper-sheet" src="/shots/sheet.webp" width="1100" height="850" alt="A printed day sheet with one line for each teacher and the rooms they are in" loading="lazy" />
        <img className="paper-phone" src="/shots/staff.webp" width="390" height="760" alt="A teacher's phone with their own rooms and break for the day" loading="lazy" />
        <div className="paper-words"><h2 id="paper">One sheet for the wall, one link for each teacher</h2><p>You approve the plan. Then everyone gets their own day by text or email, and nobody needs an account to read it.</p><p>Each approved plan is kept with your name, the time and the rule behind every number, ready to download.</p></div>
      </section>

      <section className="states" aria-labelledby="states">
        <div><h2 id="states">Three states, read line by line</h2><p>How many children one adult may have, by age. We open the official text ourselves, and link it beside every number.</p></div>
        <div className="state-cols">{Object.values(STATES).map((s) => (
          <div key={s.id}><h3>{s.name}</h3><table><caption className="sr">{s.name}: children for one adult</caption><tbody>{s.bands.map((b) => <tr key={b.id}><th scope="row">{b.name}</th><td>{b.ratio}</td></tr>)}</tbody></table><p><a href={s.sources[0].url}>{s.sources[0].name}</a></p></div>
        ))}</div>
        <p className="states-no">Is your center in another state? Duckrow can&apos;t plan for it yet, and it won&apos;t guess. <Link href="/contact">Tell us which one</Link>.</p>
      </section>

      <section className="last" aria-labelledby="last"><h2 id="last">See tomorrow&apos;s plan tonight</h2><p>Paste your staff list, say how many children you expect, and look at the plan. No card needed.</p><Link className="button big" href="/sign-up">Plan your center</Link></section>
    </>
  );
}
