const LOCAL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(value) {
  return String(value).padStart(2, "0");
}

function isValidDateInstance(value) {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

/**
 * Formats a Date instance using local calendar components as YYYY-MM-DD.
 */
export function formatLocalDateKey(date = new Date()) {
  if (!isValidDateInstance(date)) {
    return "";
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Returns today's local calendar date as YYYY-MM-DD.
 */
export function getTodayLocalDate(now = new Date()) {
  return formatLocalDateKey(now);
}

/**
 * Parses a YYYY-MM-DD string into a Date at local midnight.
 * Returns null if the input is not a valid real calendar date.
 */
export function parseLocalDateKey(dateValue) {
  if (typeof dateValue !== "string") {
    return null;
  }

  const match = LOCAL_DATE_PATTERN.exec(dateValue.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return parsed;
}

/**
 * Normalizes a date string or Date instance to a local YYYY-MM-DD key.
 * Existing YYYY-MM-DD values are preserved without UTC conversion.
 * Full ISO timestamps are converted into the user's local calendar day.
 */
export function normalizeLocalDateKey(value, fallback = "") {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return fallback;
    }

    const localDate = parseLocalDateKey(trimmed);
    if (localDate) {
      return trimmed;
    }

    const parsedTimestamp = new Date(trimmed);
    if (isValidDateInstance(parsedTimestamp)) {
      return formatLocalDateKey(parsedTimestamp);
    }

    return fallback;
  }

  if (isValidDateInstance(value)) {
    return formatLocalDateKey(value);
  }

  return fallback;
}

/**
 * Returns a Date representing local midnight for the given reference Date.
 */
export function getLocalStartOfDay(date = new Date()) {
  const base = isValidDateInstance(date) ? date : new Date();
  return new Date(base.getFullYear(), base.getMonth(), base.getDate());
}

/**
 * Returns `days` consecutive local YYYY-MM-DD strings ending on `endDate` (oldest first).
 * Uses calendar-day arithmetic so DST transitions cannot skip or duplicate dates.
 */
export function getLocalDateRange(days, endDate = new Date()) {
  const count = Math.floor(Number(days));
  if (!Number.isFinite(count) || count <= 0) {
    return [];
  }

  const end = getLocalStartOfDay(endDate);
  const year = end.getFullYear();
  const month = end.getMonth();
  const day = end.getDate();

  const dates = [];
  for (let i = count - 1; i >= 0; i--) {
    dates.push(formatLocalDateKey(new Date(year, month, day - i)));
  }
  return dates;
}

/**
 * Returns the `days` consecutive local YYYY-MM-DD strings immediately preceding
 * the range returned by `getLocalDateRange(days, endDate)` (oldest first).
 */
export function getPreviousLocalDateRange(days, endDate = new Date()) {
  const count = Math.floor(Number(days));
  if (!Number.isFinite(count) || count <= 0) {
    return [];
  }

  const end = getLocalStartOfDay(endDate);
  const previousEnd = new Date(end.getFullYear(), end.getMonth(), end.getDate() - count);
  return getLocalDateRange(count, previousEnd);
}

/**
 * Formats a YYYY-MM-DD string or timestamp for display in the user's local timezone
 * without triggering UTC-midnight day shifts.
 */
export function formatLocalDateDisplay(dateValue, locale, options) {
  if (!dateValue) {
    return "";
  }

  const parsed =
    typeof dateValue === "string"
      ? parseLocalDateKey(dateValue) ?? new Date(dateValue)
      : dateValue;

  if (!isValidDateInstance(parsed)) {
    return String(dateValue);
  }

  return parsed.toLocaleDateString(locale, options);
}

/**
 * Returns true if both inputs resolve to the same local calendar day.
 */
export function isSameLocalDate(a, b) {
  const keyA = normalizeLocalDateKey(a);
  const keyB = normalizeLocalDateKey(b);
  return Boolean(keyA && keyB && keyA === keyB);
}
