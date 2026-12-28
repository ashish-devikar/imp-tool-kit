export function isLeapYear(year: number): boolean {
  const y = Math.trunc(year);
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function parseIsoDate(dateStr: string): Date | null {
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo || dt.getUTCDate() !== d) return null;
  return dt;
}

export function formatIsoDate(dt: Date): string {
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function calculateDateDiff(startStr: string, endStr: string) {
  const start = parseIsoDate(startStr);
  const end = parseIsoDate(endStr);
  if (!start || !end) throw new Error('Invalid date');

  const swapped = start > end;
  const a = swapped ? end : start;
  const b = swapped ? start : end;

  let years = b.getUTCFullYear() - a.getUTCFullYear();
  let months = b.getUTCMonth() - a.getUTCMonth();
  let days = b.getUTCDate() - a.getUTCDate();

  if (days < 0) {
    months -= 1;
    const prevMonthEnd = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 0));
    days += prevMonthEnd.getUTCDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.round((b.getTime() - a.getTime()) / 86400000);
  const weeks = Math.floor(totalDays / 7);
  const remainingDays = totalDays % 7;

  return { years, months, days, totalDays, weeks, remainingDays, swapped };
}

export function calculateAge(dobStr: string, asOfStr?: string) {
  const today = new Date();
  const refStr = asOfStr || `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const diff = calculateDateDiff(dobStr, refStr);
  const dob = parseIsoDate(dobStr)!;
  const ref = parseIsoDate(refStr)!;

  let nextBdayYear = ref.getUTCFullYear();
  let nextBday = new Date(Date.UTC(nextBdayYear, dob.getUTCMonth(), dob.getUTCDate()));
  if (nextBday < ref) {
    nextBdayYear += 1;
    nextBday = new Date(Date.UTC(nextBdayYear, dob.getUTCMonth(), dob.getUTCDate()));
  }
  const daysToBirthday = Math.round((nextBday.getTime() - ref.getTime()) / 86400000);

  return { ...diff, daysToBirthday, nextBirthdayIso: formatIsoDate(nextBday) };
}

export function addSubtractDays(dateStr: string, deltaDays: number): string {
  const dt = parseIsoDate(dateStr);
  if (!dt) throw new Error('Invalid date');
  const next = new Date(dt.getTime() + Math.trunc(deltaDays) * 86400000);
  return formatIsoDate(next);
}

export function countWorkingDays(startStr: string, endStr: string): { workingDays: number; weekendDays: number; totalDays: number } {
  const start = parseIsoDate(startStr);
  const end = parseIsoDate(endStr);
  if (!start || !end) throw new Error('Invalid date');
  const a = start <= end ? start : end;
  const b = start <= end ? end : start;

  let workingDays = 0;
  let weekendDays = 0;
  const cur = new Date(a.getTime());
  while (cur <= b) {
    const dow = cur.getUTCDay();
    if (dow === 0 || dow === 6) weekendDays++;
    else workingDays++;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return { workingDays, weekendDays, totalDays: workingDays + weekendDays };
}

export function calcTimeDuration(startTime: string, endTime: string) {
  const parse = (s: string) => {
    const parts = s.split(':').map(Number);
    if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) throw new Error('Use HH:MM format');
    return parts[0] * 3600 + parts[1] * 60 + (parts[2] ?? 0);
  };
  let diff = parse(endTime) - parse(startTime);
  if (diff < 0) diff += 86400; // overnight wrap
  const hours = Math.floor(diff / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  const seconds = diff % 60;
  return { hours, minutes, seconds, totalMinutes: diff / 60, totalHours: diff / 3600 };
}
