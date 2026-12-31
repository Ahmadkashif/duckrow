"use client";
import { useState } from "react";
import { send } from "./send";
export function Seen({ token, date, seen }: { token: string; date: string; seen: boolean }) {
  const [ok, setOk] = useState(seen), [error, setError] = useState("");
  return <div aria-live="polite">{ok ? <p className="good">You said you have seen this.</p> : <button type="button" onClick={async () => { try { await send(`/api/shared/${token}`, { date }); setOk(true); } catch (e) { setError((e as Error).message); } }}>I have seen this</button>}<p className="error">{error}</p></div>;
}
