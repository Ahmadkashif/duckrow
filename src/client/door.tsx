import Link from "next/link";
import type { ReactNode } from "react";

/** The frame of the pages before the app: sign in, sign up, reset, join. */
export function Door({ title, children, foot }: { title: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="door">
      <main>
        <Link href="/" className="logo"><img src="/logo.svg" alt="Duckrow, home" width="190" height="44" /></Link>
        <h1>{title}</h1>
        {children}
        {foot && <div className="door-foot">{foot}</div>}
      </main>
      <aside><img src="/row.svg" alt="" width="420" height="160" /><p>Everyone in line, everyone looked after.</p></aside>
    </div>
  );
}
