const two = (n: number) => String(n).padStart(2, "0");
const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** "15 minutes", or seconds under a minute so that a short demo shows something. */
export function duration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return seconds < 60 ? plural(seconds, "second") : plural(Math.floor(seconds / 60), "minute");
}

/** "15 min" or "40 s". */
export function shortDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min`;
}

/** "71 of 131 minutes", or seconds for a short session, where whole minutes would say too little. */
export function partOf(partMs: number, wholeMs: number): string {
  const unit = wholeMs < 10 * 60_000 ? 1000 : 60_000;
  const whole = Math.floor(wholeMs / unit);
  return `${Math.floor(partMs / unit)} of ${plural(whole, unit === 1000 ? "second" : "minute")}`;
}

/** "06:36" */
export function clock(ms: number): string {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** "06:36:05", for graphs that are too short for minutes. */
export function clockSeconds(ms: number): string {
  return `${clock(ms)}:${two(new Date(ms).getSeconds())}`;
}

/** "02/10" */
export function dayMonth(ms: number): string {
  const d = new Date(ms);
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}`;
}

/** "18.11.2026" */
export function date(ms: number): string {
  const d = new Date(ms);
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}`;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** "Wednesday kl 12.54" */
export function weekdayTime(ms: number): string {
  return `${DAYS[new Date(ms).getDay()]} kl ${clock(ms).replace(":", ".")}`;
}

/** "Oct 1 - 31" or "Oct 28 - Nov 24" */
export function dateSpan(startMs: number, endMs: number): string {
  const a = new Date(startMs);
  const b = new Date(endMs);
  const sameMonth = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
  const end = sameMonth ? `${b.getDate()}` : `${MONTHS[b.getMonth()]} ${b.getDate()}`;
  return `${MONTHS[a.getMonth()]} ${a.getDate()} - ${end}`;
}

/** Whole percentages that always add up to 100. */
export function percent(calmShare: number): { calm: number; restless: number } {
  const calm = Math.round(calmShare * 100);
  return { calm, restless: 100 - calm };
}
