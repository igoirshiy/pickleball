export const MANILA_TZ = "Asia/Manila";

export function getManilaNowParts(): { date: string; hour: number } {
  const now = new Date();
  const dateFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: MANILA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const hourFmt = new Intl.DateTimeFormat("en-US", {
    timeZone: MANILA_TZ,
    hour: "2-digit",
    hour12: false,
  });
  const date = dateFmt.format(now);
  const rawHour = parseInt(hourFmt.format(now), 10);
  const hour = rawHour === 24 ? 0 : rawHour;
  return { date, hour };
}

export function getManilaDefaultDate(): string {
  const { date } = getManilaNowParts();
  return date;
}

export function addDaysToDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function isWeekendDate(dateStr: string): boolean {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay();
  return dow === 0 || dow === 6;
}

export function formatLongDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(dt);
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(dt);
}

export function formatHour12(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return "12:00 AM";
  if (h < 12) return `${h}:00 AM`;
  if (h === 12) return "12:00 PM";
  return `${h - 12}:00 PM`;
}

export function formatHourCompact(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return "12AM";
  if (h < 12) return `${h}AM`;
  if (h === 12) return "12PM";
  return `${h - 12}PM`;
}

export function formatHourRange(startHour: number, endHour = startHour + 1): string {
  return `${formatHour12(startHour)}–${formatHour12(endHour)}`;
}

export function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH")}`;
}

export const TIME_GROUPS = [
  { key: "OVERNIGHT", label: "OVERNIGHT", subtitle: "12:00 AM–6:00 AM", hours: [0, 1, 2, 3, 4, 5] },
  { key: "MORNING", label: "MORNING", subtitle: "6:00 AM–12:00 PM", hours: [6, 7, 8, 9, 10, 11] },
  { key: "AFTERNOON", label: "AFTERNOON", subtitle: "12:00 PM–6:00 PM", hours: [12, 13, 14, 15, 16, 17] },
  { key: "EVENING", label: "EVENING", subtitle: "6:00 PM–12:00 AM", hours: [18, 19, 20, 21, 22, 23] },
] as const;
