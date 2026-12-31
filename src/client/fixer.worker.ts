import { fixes, type Day } from "../engine/index.ts";
/** Looking for changes that help means planning the day many times, so it runs beside the page. */
self.onmessage = (e: MessageEvent<{ day: Day; from: number; key: number }>) => {
  const { day, from, key } = e.data;
  self.postMessage({ key, fixes: fixes(day.center, day.plan, { from, before: day.plan, fixed: day.fixed }).map(({ center: _, ...f }) => f) });
};
