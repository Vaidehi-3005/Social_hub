const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const JS_SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Returns today's local date as YYYY-MM-DD (no UTC shift).
 */
export function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateStr(year, monthIndex, day) {
  const y = String(year);
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateParts(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return { year, monthIndex: month - 1, day };
}

export function getShortMonthName(monthIndex) {
  return SHORT_MONTH_NAMES[monthIndex] || '';
}

export function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const { year, monthIndex, day } = parseDateParts(dateStr);
  return `${SHORT_MONTH_NAMES[monthIndex]} ${day}, ${year}`;
}

export function formatDateRange(startStr, endStr) {
  if (!startStr || !endStr) return '';
  return `${formatDisplayDate(startStr)} – ${formatDisplayDate(endStr)}`;
}

/**
 * Formats "2026-12-01" -> "Tue, 1 Dec" using local calendar math (no UTC shift).
 */
export function formatDayDateShort(dateStr) {
  if (!dateStr) return '';
  const { year, monthIndex, day } = parseDateParts(dateStr);
  const dow = new Date(year, monthIndex, day).getDay();
  return `${JS_SHORT_WEEKDAYS[dow]}, ${day} ${SHORT_MONTH_NAMES[monthIndex]}`;
}

export function formatShortWeekdayRange(startStr, endStr) {
  if (!startStr || !endStr) return '';
  return `${formatDayDateShort(startStr)} – ${formatDayDateShort(endStr)}`;
}

/**
 * Formats "19:30" (24h) -> "7:30 PM". Passes through free-form strings like "7:30 PM".
 */
export function formatTime12h(rawTime) {
  if (!rawTime || typeof rawTime !== 'string') return '';
  const trimmed = rawTime.trim();
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(trimmed);
  if (!match) return trimmed;
  let hours = Number(match[1]);
  const minutes = match[2];
  if (hours < 0 || hours > 23) return trimmed;
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours}:${minutes} ${period}`;
}

export function getMonthKey(year, monthIndex) {
  return year * 12 + monthIndex;
}

export function getMonthLabel(year, monthIndex) {
  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

/**
 * Picks initial visible month: current month if inside [startDate, endDate],
 * otherwise the startDate month.
 */
export function getInitialMonth(startDate, endDate) {
  const start = parseDateParts(startDate);
  const end = parseDateParts(endDate);
  const today = parseDateParts(getTodayStr());

  const startKey = getMonthKey(start.year, start.monthIndex);
  const endKey = getMonthKey(end.year, end.monthIndex);
  const todayKey = getMonthKey(today.year, today.monthIndex);

  if (todayKey >= startKey && todayKey <= endKey) {
    return { year: today.year, monthIndex: today.monthIndex };
  }
  return { year: start.year, monthIndex: start.monthIndex };
}

export function shiftMonth(year, monthIndex, delta) {
  const total = year * 12 + monthIndex + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonthIndex = ((total % 12) + 12) % 12;
  return { year: nextYear, monthIndex: nextMonthIndex };
}

/**
 * Builds calendar grid cells (Mon..Sun) for the given month.
 */
export function buildMonthGrid(year, monthIndex) {
  // JS getDay(): Sun=0, Mon=1..Sat=6 -> convert to Mon=0..Sun=6
  const firstDayJs = new Date(year, monthIndex, 1).getDay();
  const leadingBlanks = (firstDayJs + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();

  const cells = [];

  for (let i = leadingBlanks - 1; i >= 0; i -= 1) {
    const prev = shiftMonth(year, monthIndex, -1);
    const day = daysInPrevMonth - i;
    cells.push({
      dateStr: formatDateStr(prev.year, prev.monthIndex, day),
      day,
      monthIndex: prev.monthIndex,
      isCurrentMonth: false,
    });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      dateStr: formatDateStr(year, monthIndex, day),
      day,
      monthIndex,
      isCurrentMonth: true,
    });
  }

  const remainder = cells.length % 7;
  if (remainder !== 0) {
    const next = shiftMonth(year, monthIndex, 1);
    for (let day = 1; day <= 7 - remainder; day += 1) {
      cells.push({
        dateStr: formatDateStr(next.year, next.monthIndex, day),
        day,
        monthIndex: next.monthIndex,
        isCurrentMonth: false,
      });
    }
  }

  return cells;
}

/**
 * Builds a continuous Mon..Sun calendar grid covering [startDateStr .. endDateStr]
 * so multi-month client periods (e.g. Dec 23 -> Jan 23) appear in one unified view.
 */
export function buildDateRangeGrid(startDateStr, endDateStr) {
  if (!startDateStr || !endDateStr || endDateStr < startDateStr) {
    return [];
  }

  const startParts = parseDateParts(startDateStr);
  const endParts = parseDateParts(endDateStr);

  const startDate = new Date(startParts.year, startParts.monthIndex, startParts.day);
  const endDate = new Date(endParts.year, endParts.monthIndex, endParts.day);

  // Align start back to Monday
  const startDow = startDate.getDay(); // Sun=0, Mon=1..Sat=6
  const leadDays = (startDow + 6) % 7;
  const gridStart = new Date(startDate);
  gridStart.setDate(startDate.getDate() - leadDays);

  // Align end forward to Sunday
  const endDow = endDate.getDay();
  const trailDays = (7 - endDow) % 7;
  const gridEnd = new Date(endDate);
  gridEnd.setDate(endDate.getDate() + trailDays);

  const cells = [];
  const cursor = new Date(gridStart);
  while (cursor <= gridEnd) {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const d = cursor.getDate();
    cells.push({
      dateStr: formatDateStr(y, m, d),
      day: d,
      monthIndex: m,
      year: y,
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  return cells;
}

export function getRangeDayCount(startDateStr, endDateStr) {
  if (!startDateStr || !endDateStr || endDateStr < startDateStr) return 0;
  const s = parseDateParts(startDateStr);
  const e = parseDateParts(endDateStr);
  const msStart = Date.UTC(s.year, s.monthIndex, s.day);
  const msEnd = Date.UTC(e.year, e.monthIndex, e.day);
  return Math.round((msEnd - msStart) / (1000 * 60 * 60 * 24)) + 1;
}

export function isDateInRange(dateStr, startDate, endDate) {
  return dateStr >= startDate && dateStr <= endDate;
}

/**
 * Adds whole days to a YYYY-MM-DD date string using local calendar math (no UTC shift).
 */
export function addDaysToDateStr(dateStr, days) {
  if (!dateStr) return '';
  const { year, monthIndex, day } = parseDateParts(dateStr);
  const dt = new Date(year, monthIndex, day + days);
  return formatDateStr(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

/**
 * Adds whole months to a YYYY-MM-DD date string with month-end clamping
 * (e.g. 2027-01-31 + 1 month -> 2027-02-28).
 */
export function addMonthsToDateStr(dateStr, months) {
  if (!dateStr) return '';
  const { year, monthIndex, day } = parseDateParts(dateStr);
  const totalMonths = year * 12 + monthIndex + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(targetYear, targetMonthIndex + 1, 0).getDate();
  const clampedDay = Math.min(day, maxDay);
  return formatDateStr(targetYear, targetMonthIndex, clampedDay);
}

/**
 * Whole days from todayStr to targetDateStr (negative if already ended).
 */
export function getDaysUntilDate(targetDateStr, todayStr = getTodayStr()) {
  if (!targetDateStr) return null;
  const t = parseDateParts(targetDateStr);
  const n = parseDateParts(todayStr);
  const msTarget = Date.UTC(t.year, t.monthIndex, t.day);
  const msToday = Date.UTC(n.year, n.monthIndex, n.day);
  return Math.round((msTarget - msToday) / (1000 * 60 * 60 * 24));
}

/**
 * Overdue when date has passed (< today) and a Reel, Carousel, Post, or Story is not Posted.
 */
export function isEventOverdue(event, todayStr = getTodayStr()) {
  if (!event || !event.date) return false;
  const trackable =
    event.type === 'REEL' ||
    event.type === 'CAROUSEL' ||
    event.type === 'POST' ||
    event.type === 'STORY';
  return trackable && event.status !== 'POSTED' && event.date < todayStr;
}
