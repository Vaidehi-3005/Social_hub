export const BUSINESS_TYPES = [
  'Real estate platform',
  'Builders and construction',
  'NGO / non-profit',
  'Furniture and interiors',
  'Cafe and restaurant',
  'Marketing agency',
];

export const EVENT_TYPES = [
  { value: 'REEL', label: 'Reel' },
  { value: 'CAROUSEL', label: 'Carousel' },
  { value: 'POST', label: 'Post' },
  { value: 'STORY', label: 'Story' },
  { value: 'OTHER', label: 'Other' },
];

export const EVENT_STATUSES = [
  { value: 'NOT_STARTED', label: 'Not Started' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'POSTED', label: 'Posted' },
];

export const TYPE_LABELS = {
  REEL: 'Reel',
  CAROUSEL: 'Carousel',
  POST: 'Post',
  STORY: 'Story',
  OTHER: 'Other',
};

export const STATUS_LABELS = {
  NOT_STARTED: 'Not Started',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  POSTED: 'Posted',
};

export const CAMPAIGN_STATUSES = [
  { value: 'PLANNED', label: 'Planned' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'COMPLETED', label: 'Completed' },
];

export const CAMPAIGN_STATUS_LABELS = {
  PLANNED: 'Planned',
  ACTIVE: 'Active',
  PAUSED: 'Paused',
  COMPLETED: 'Completed',
};

export const CARD_HEADINGS = {
  REEL: 'Reels',
  CAROUSEL: 'Carousel',
  POST: 'Post',
  STORY: 'Story',
  OTHER: 'Other',
};

export function getEventTypeLabel(event) {
  if (event.type === 'OTHER') {
    return event.customName || 'Other';
  }
  return TYPE_LABELS[event.type] || event.type;
}

export function getEventCardHeading(event) {
  if (event.type === 'OTHER') {
    return (event.customName || 'Other').trim();
  }
  return CARD_HEADINGS[event.type] || event.type;
}

export function getEventSeriesKey(event) {
  if (event.type === 'OTHER') {
    const custom = (event.customName || 'OTHER').trim().toUpperCase();
    return `OTHER:${custom}`;
  }
  return event.type;
}

/**
 * Computes sequential labels like "REEL 1", "CAROUSEL 2", "POST 1"
 * keyed by event.id from an already-sorted list of events.
 */
export function buildEventNumberMap(sortedEvents = []) {
  const counters = {};
  const labelMap = {};

  for (const ev of sortedEvents) {
    const key = getEventSeriesKey(ev);
    counters[key] = (counters[key] || 0) + 1;
    const baseLabel = getEventTypeLabel(ev).toUpperCase();
    labelMap[ev.id] = `${baseLabel} ${counters[key]}`;
  }

  return labelMap;
}
