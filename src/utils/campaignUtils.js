import { formatDayDateShort, parseDateParts } from './dateUtils';

function toUtcDayMs(dateStr) {
  const { year, monthIndex, day } = parseDateParts(dateStr);
  return Date.UTC(year, monthIndex, day);
}

function getOrdinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function formatShortDayMonth(dateStr) {
  if (!dateStr) return '';
  // "Mon, 1 Dec" -> "1 Dec"
  const full = formatDayDateShort(dateStr);
  const idx = full.indexOf(', ');
  return idx >= 0 ? full.slice(idx + 2) : full;
}

/**
 * Returns the normalized [start, end] range for a campaign if it has dates.
 */
export function getCampaignRange(campaign) {
  if (!campaign) return null;
  const start = campaign.startDate || null;
  const end = campaign.endDate || start;
  if (!start) return null;
  if (end < start) return { start, end: start };
  return { start, end };
}

/**
 * Computes all active campaigns on a specific YYYY-MM-DD date with
 * day number, total days, phase, and human-friendly banner message.
 */
export function getCampaignsForDate(campaigns = [], dateStr, { isToday = false } = {}) {
  if (!dateStr || !Array.isArray(campaigns) || campaigns.length === 0) {
    return [];
  }

  const targetMs = toUtcDayMs(dateStr);
  const results = [];

  for (const camp of campaigns) {
    const range = getCampaignRange(camp);
    if (!range) continue;
    if (dateStr < range.start || dateStr > range.end) continue;

    const startMs = toUtcDayMs(range.start);
    const endMs = toUtcDayMs(range.end);
    const totalDays = Math.round((endMs - startMs) / 86400000) + 1;
    const dayNumber = Math.round((targetMs - startMs) / 86400000) + 1;
    const startLabel = formatShortDayMonth(range.start);
    const endLabel = formatShortDayMonth(range.end);
    const dayRef = isToday ? 'today' : formatShortDayMonth(dateStr);

    let phase = 'ongoing';
    let badge = `Day ${dayNumber} of ${totalDays}`;
    let message = `Started on ${startLabel} — ${dayRef} is ${getOrdinal(dayNumber)} day`;

    if (totalDays === 1) {
      phase = 'single';
      badge = '1-day ad';
      message = `Ad campaign starts and ends ${isToday ? 'today' : `on ${startLabel}`}`;
    } else if (dayNumber === 1) {
      phase = 'start';
      badge = `Day 1 of ${totalDays}`;
      message = `Ad campaign has started ${isToday ? 'today' : `on ${startLabel}`}`;
    } else if (dayNumber === totalDays) {
      phase = 'end';
      badge = `Last day · ${totalDays}/${totalDays}`;
      message = `Started on ${startLabel} — ${dayRef} is last day`;
    }

    results.push({
      campaign: camp,
      startDate: range.start,
      endDate: range.end,
      startLabel,
      endLabel,
      dayNumber,
      totalDays,
      phase,
      badge,
      message,
    });
  }

  return results;
}

/**
 * Builds a clean map of dateStr -> campaign entry[] for all visible calendar cells
 * so underlined date cells render in O(1) lookup time.
 */
export function buildCampaignDateMap(campaigns = [], cellDates = [], todayStr = '') {
  const map = {};
  for (const dateStr of cellDates) {
    const entries = getCampaignsForDate(campaigns, dateStr, {
      isToday: dateStr === todayStr,
    });
    if (entries.length > 0) {
      map[dateStr] = entries;
    }
  }
  return map;
}

/**
 * Builds native hover tooltip text showing the ad title(s) for underlined calendar dates.
 */
export function buildCampaignHoverTitle(entries = [], { includeClient = false } = {}) {
  if (!entries.length) return '';
  return entries
    .map((entry) => {
      const prefix =
        includeClient && entry.campaign.clientName
          ? `${entry.campaign.clientName}: `
          : '';
      return `Ad: ${prefix}${entry.campaign.title} (${entry.message})`;
    })
    .join('\n');
}
