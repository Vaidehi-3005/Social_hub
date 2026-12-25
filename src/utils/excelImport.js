import * as XLSX from 'xlsx';
import { EVENT_STATUSES, EVENT_TYPES } from './constants';
import { isDateInRange } from './dateUtils';

const VALID_TYPES = new Set(EVENT_TYPES.map((t) => t.value));
const VALID_STATUSES = new Set(EVENT_STATUSES.map((s) => s.value));

const TYPE_ALIASES = {
  REEL: 'REEL',
  REELS: 'REEL',
  CAROUSEL: 'CAROUSEL',
  CAROUSELS: 'CAROUSEL',
  POST: 'POST',
  POSTS: 'POST',
  STORY: 'STORY',
  STORIES: 'STORY',
  OTHER: 'OTHER',
};

const HEADER_ALIASES = {
  date: 'date',
  eventdate: 'date',
  publishdate: 'date',
  time: 'time',
  eventtime: 'time',
  publishtime: 'time',
  type: 'type',
  eventtype: 'type',
  contenttype: 'type',
  customname: 'customName',
  custom: 'customName',
  customtype: 'customName',
  othertype: 'customName',
  title: 'title',
  eventtitle: 'title',
  topic: 'title',
  concept: 'concept',
  idea: 'concept',
  hook: 'concept',
  notes: 'notes',
  note: 'notes',
  caption: 'notes',
  notescaption: 'notes',
  description: 'notes',
  link: 'link',
  url: 'link',
  drivelink: 'link',
  status: 'status',
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

function isRealCalendarDate(y, m, d) {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return false;
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function normalizeHeaderKey(raw) {
  const cleaned = String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return HEADER_ALIASES[cleaned] || null;
}

function normalizeExcelDate(raw) {
  if (raw === null || raw === undefined || raw === '') return '';

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && isRealCalendarDate(parsed.y, parsed.m, parsed.d)) {
      return `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`;
    }
    return '';
  }

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return `${raw.getFullYear()}-${pad2(raw.getMonth() + 1)}-${pad2(raw.getDate())}`;
  }

  const str = String(raw).trim();
  if (!str) return '';

  // YYYY-MM-DD or YYYY/MM/DD
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(str);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    return isRealCalendarDate(y, mo, d) ? `${y}-${pad2(mo)}-${pad2(d)}` : '';
  }

  // DD-MM-YYYY / DD/MM/YYYY or MM/DD/YYYY (e.g. "12/26/2026" from Excel/Sheets)
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(str);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = Number(m[3]);
    if (b > 12 && a >= 1 && a <= 12) {
      // Unambiguously MM/DD/YYYY
      return isRealCalendarDate(y, a, b) ? `${y}-${pad2(a)}-${pad2(b)}` : '';
    }
    // Default to DD/MM/YYYY (including when a > 12)
    return isRealCalendarDate(y, b, a) ? `${y}-${pad2(b)}-${pad2(a)}` : '';
  }

  return '';
}

function normalizeExcelTime(raw) {
  if (raw === null || raw === undefined || raw === '') return null;

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Excel stores times as fractions of a day (e.g. 0.5 = 12:00)
    const fractional = raw - Math.floor(raw);
    const totalMinutes = Math.round(fractional * 24 * 60) % (24 * 60);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `${pad2(hours)}:${pad2(mins)}`;
  }

  const str = String(raw).trim();
  if (!str) return null;

  // 12-hour format like "7:30 PM", "07:30pm", "12:05 AM" -> convert to 24h HH:MM
  const ampmMatch = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i.exec(str);
  if (ampmMatch) {
    let hours = Number(ampmMatch[1]);
    const mins = Number(ampmMatch[2]);
    const period = ampmMatch[3].toUpperCase();
    if (hours >= 1 && hours <= 12 && mins >= 0 && mins <= 59) {
      if (period === 'PM' && hours !== 12) hours += 12;
      if (period === 'AM' && hours === 12) hours = 0;
      return `${pad2(hours)}:${pad2(mins)}`;
    }
  }

  // 24-hour format like "19:30" or "9:05" or "19:30:00"
  const h24Match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(str);
  if (h24Match) {
    const hours = Number(h24Match[1]);
    const mins = Number(h24Match[2]);
    if (hours >= 0 && hours <= 23 && mins >= 0 && mins <= 59) {
      return `${pad2(hours)}:${pad2(mins)}`;
    }
  }

  return str.slice(0, 20);
}

function toTrimmedString(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw).trim();
}

export function validateParsedRow(row, clientRange) {
  const errors = [];

  if (!row.date) {
    errors.push(
      row.rawDate
        ? `Invalid date "${row.rawDate}" (use YYYY-MM-DD or DD/MM/YYYY)`
        : 'Date is required'
    );
  } else if (
    clientRange &&
    !isDateInRange(row.date, clientRange.startDate, clientRange.endDate)
  ) {
    errors.push(
      `Date ${row.date} outside plan range (${clientRange.startDate} to ${clientRange.endDate})`
    );
  }

  if (!row.type) {
    errors.push('Type is required');
  } else if (!VALID_TYPES.has(row.type)) {
    errors.push(
      `Invalid type "${row.rawType || row.type}" (REEL, CAROUSEL, POST, STORY, OTHER)`
    );
  }

  if (row.type === 'OTHER' && !row.customName) {
    errors.push('Custom Name is required when Type is OTHER');
  }

  if (!row.title) {
    errors.push('Title is required');
  }

  if (!row.concept) {
    errors.push('Concept is required');
  }

  if (row.status && !VALID_STATUSES.has(row.status)) {
    errors.push(
      `Invalid status "${row.rawStatus || row.status}" (NOT_STARTED, IN_PROGRESS, COMPLETED, POSTED)`
    );
  }

  return errors;
}

export async function parseEventsSpreadsheet(file, clientRange) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded file contains no sheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (matrix.length === 0) {
    throw new Error('The uploaded file is empty.');
  }

  const headerRow = matrix[0];
  const columnMap = [];
  const foundFields = new Set();

  headerRow.forEach((cell, colIdx) => {
    const field = normalizeHeaderKey(cell);
    if (field) {
      columnMap[colIdx] = field;
      foundFields.add(field);
    }
  });

  const requiredHeaders = ['date', 'type', 'title', 'concept'];
  const missingHeaders = requiredHeaders.filter((h) => !foundFields.has(h));
  if (missingHeaders.length > 0) {
    throw new Error(
      `Missing required column(s): ${missingHeaders.join(', ')}. Download the sample template to check column names.`
    );
  }

  const rows = [];
  for (let r = 1; r < matrix.length; r += 1) {
    const rawRow = matrix[r];
    if (!Array.isArray(rawRow)) continue;

    // Skip completely blank rows
    const hasAnyValue = rawRow.some((cell) => toTrimmedString(cell) !== '');
    if (!hasAnyValue) continue;

    const mapped = {};
    columnMap.forEach((field, colIdx) => {
      if (field) mapped[field] = rawRow[colIdx];
    });

    const rawDate = toTrimmedString(mapped.date);
    const rawType = toTrimmedString(mapped.type);
    const typeKey = rawType.toUpperCase().replace(/[^A-Z]/g, '');
    const normalizedType = TYPE_ALIASES[typeKey] || typeKey;

    const rawStatus = toTrimmedString(mapped.status);
    const statusKey = rawStatus
      ? rawStatus
          .toUpperCase()
          .replace(/[\s-]+/g, '_')
      : 'NOT_STARTED';

    const customNameRaw = toTrimmedString(mapped.customName);
    const normalizedRow = {
      rowNumber: r + 1,
      rawDate,
      rawType,
      rawStatus,
      date: normalizeExcelDate(mapped.date),
      time: normalizeExcelTime(mapped.time),
      type: normalizedType,
      customName: normalizedType === 'OTHER' ? customNameRaw || null : null,
      title: toTrimmedString(mapped.title),
      concept: toTrimmedString(mapped.concept),
      notes: toTrimmedString(mapped.notes) || null,
      link: toTrimmedString(mapped.link) || null,
      status: statusKey || 'NOT_STARTED',
    };

    const errors = validateParsedRow(normalizedRow, clientRange);
    rows.push({
      ...normalizedRow,
      errors,
      isValid: errors.length === 0,
    });
  }

  if (rows.length === 0) {
    throw new Error('No event rows found below the header row.');
  }

  return rows;
}

function addDaysClamped(baseDateStr, offset, maxDateStr) {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + offset);
  const next = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  if (maxDateStr && next > maxDateStr) return maxDateStr;
  return next;
}

export function downloadEventsTemplate(clientRange, clientName = 'client') {
  const start = clientRange?.startDate || '2026-12-01';
  const end = clientRange?.endDate || '2026-12-31';

  const d1 = start;
  const d2 = addDaysClamped(start, 2, end);
  const d3 = addDaysClamped(start, 4, end);
  const d4 = addDaysClamped(start, 6, end);

  const sampleData = [
    {
      Date: d1,
      Time: '19:00',
      Type: 'REEL',
      'Custom Name': '',
      Title: '3 myths about our service',
      Concept: 'Fast cuts with myth vs truth text overlay',
      Notes: 'Use trending audio, add DM CTA',
      Link: '',
      Status: '',
    },
    {
      Date: d2,
      Time: '',
      Type: 'CAROUSEL',
      'Custom Name': '',
      Title: 'Checklist before you start',
      Concept: '5-slide minimal checklist graphic',
      Notes: 'CTA: Save this post for later',
      Link: 'https://drive.google.com/...',
      Status: '',
    },
    {
      Date: d3,
      Time: '12:30 PM',
      Type: 'POST',
      'Custom Name': '',
      Title: 'Client feedback highlight',
      Concept: 'Clean quote card with client photo',
      Notes: '',
      Link: '',
      Status: '',
    },
    {
      Date: d4,
      Time: '',
      Type: 'OTHER',
      'Custom Name': 'Shoot',
      Title: 'Monthly site shoot',
      Concept: 'Behind-the-scenes clips and product closeups',
      Notes: 'Carry mic & tripod',
      Link: '',
      Status: 'NOT_STARTED',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleData);
  ws['!cols'] = [
    { wch: 13 }, // Date
    { wch: 11 }, // Time
    { wch: 12 }, // Type
    { wch: 15 }, // Custom Name
    { wch: 28 }, // Title
    { wch: 36 }, // Concept
    { wch: 30 }, // Notes
    { wch: 28 }, // Link
    { wch: 14 }, // Status
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Events');

  const safeSlug = String(clientName || 'client')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  XLSX.writeFile(wb, `${safeSlug || 'client'}-events-template.xlsx`);
}
