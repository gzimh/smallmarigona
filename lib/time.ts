/** Kosovo uses Central European Time. */
export const TIME_ZONE = "Europe/Belgrade";

export const formatMinutes = (m: number) => {
  const w = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(w / 60)).padStart(2, "0")}:${String(Math.floor(w % 60)).padStart(2, "0")}`;
};

const localClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  year: "numeric", month: "numeric", day: "numeric",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const dayLabel = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });

/** Represent the local clock as UTC so the date slider works in any browser time zone. */
function localClockAt(timestamp: number) {
  const parts = localClock.formatToParts(timestamp);
  const get = (key: string) => Number(parts.find((p) => p.type === key)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
}

const DAY = 86400000;

export function localTimeNow() {
  const now = new Date(localClockAt(Date.now()));
  const year = now.getUTCFullYear();
  const day = Math.floor((now.getTime() - Date.UTC(year, 0, 1)) / DAY);
  return { year, day, minutes: now.getUTCHours() * 60 + now.getUTCMinutes() };
}

export function yearLength(year: number) {
  return (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;
}

export function formatDay(year: number, day: number) {
  return dayLabel.format(Date.UTC(year, 0, day + 1));
}

/** Convert a selected local time to an instant for the sun, including daylight saving time. */
export function dateFor({ year, day, minutes }: ReturnType<typeof localTimeNow>) {
  const local = Date.UTC(year, 0, day + 1) + minutes * 60000;
  const estimate = Math.floor(local / 60000) * 60000 - 3600000;
  return new Date(local - (localClockAt(estimate) - estimate));
}
