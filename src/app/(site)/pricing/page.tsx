import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Adult } from "@/client/picture";
import { billingOn } from "@/server/plans";
export const metadata: Metadata = { title: "Pricing", description: "Two plans by the size of your center, with public prices. No card to try it." };
export const dynamic = "force-dynamic";
export default function Page() {
  const on = billingOn();
  return (
    <div className="pricing">
      <header><h1>Priced by the size of your center</h1><p>Not by the child, and not by the teacher.</p>{!on && <p className="notice">Free while we&apos;re starting out. We&apos;ll ask before we charge.</p>}</header>
      <div className="plans">{product.plans.map((p) => (
        <section key={p.id} aria-labelledby={p.id}>
          <svg viewBox={`0 0 ${p.limits.rooms * 40} 70`} aria-hidden="true" height="70">{Array.from({ length: p.limits.rooms }, (_, k) => <Adult key={k} x={20 + k * 40} y={68} k={k} />)}</svg>
          <h2 id={p.id}>{p.name}</h2><p className="price"><strong>${p.monthly}</strong> a month</p>
          <ul><li>Up to {p.limits.rooms} rooms</li><li>Up to {p.limits.staff} staff</li><li>{p.limits.members} people who can plan and approve</li></ul>
        </section>))}</div>
      <p className="center"><Link className="button big" href="/sign-up">{on ? `Try it free for ${product.trialDays} days` : "Plan your center"}</Link></p>
      <dl className="asks">
        <div><dt>What is in each plan?</dt><dd>All of it: plans, call-outs, day sheets, staff links, the record of approved plans and downloads.</dd></div>
        <div><dt>Do teachers count?</dt><dd>Teachers who only read their own page don&apos;t need an account and cost nothing extra.</dd></div>
        <div><dt>What if I stop?</dt><dd>You can still read and download everything. You can&apos;t make changes until you choose a plan.</dd></div>
        <div><dt>Do you have several centers?</dt><dd>Each center is a workspace with its own plan. You can switch between them with one account.</dd></div>
      </dl>
    </div>
  );
}
