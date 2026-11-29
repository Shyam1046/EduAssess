/**
 * Spring serialises LocalDateTime without an offset ("2026-11-28T18:22:05.1234").
 * The server's zone is unknown to the client, so we treat it as local time and
 * label it accordingly rather than inventing a timezone conversion.
 */
export function parseServerDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const trimmed = value.replace(/(\.\d{3})\d+/, "$1"); // JS Date handles max 3 fractional digits
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

const dateTimeFmt = new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const dateFmt = new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "short", year: "numeric" });
const shortDayFmt = new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "short" });

export function formatDateTime(value: string | null | undefined): string {
  const d = parseServerDate(value);
  return d ? dateTimeFmt.format(d) : "—";
}
export function formatDate(value: string | null | undefined): string {
  const d = parseServerDate(value);
  return d ? dateFmt.format(d) : "—";
}
export function formatShortDay(d: Date): string {
  return shortDayFmt.format(d);
}

export function formatRelative(value: string | null | undefined, now = Date.now()): string {
  const d = parseServerDate(value);
  if (!d) return "—";
  const diff = Math.round((now - d.getTime()) / 1000);
  if (diff < 0) return formatDateTime(value);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} d ago`;
  return formatDate(value);
}

export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes == null) return "—";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** HH:MM:SS for the exam clock. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

export function formatNumber(n: number | null | undefined, digits = 0): string {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function pluralize(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export function examLabel(id: number | null | undefined) {
  return id == null ? "—" : `EX-${String(id).padStart(3, "0")}`;
}
export function submissionLabel(id: number | null | undefined) {
  return id == null ? "—" : `SUB-${String(id).padStart(4, "0")}`;
}
