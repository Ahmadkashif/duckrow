import study from "@/engine/study.json";
/** One square for each made-up day of the study. */
export function DayField({ short, label }: { short: number; label: string }) {
  // Spread over the field, so that it reads as an amount and not as an order.
  const bad = new Set(Array.from({ length: study.days }, (_, i) => i).sort((a, b) => (a * 181) % 300 - (b * 181) % 300).slice(0, short));
  return <svg className="field" viewBox="0 0 300 180" role="img" aria-label={label}>{Array.from({ length: study.days }, (_, i) => <rect key={i} x={(i % 25) * 12 + 1} y={Math.floor(i / 25) * 15 + 1} width="10" height="12.500" rx="2.500" fill={bad.has(i) ? "#F28C28" : "#BFE3DB"} />)}</svg>;
}
