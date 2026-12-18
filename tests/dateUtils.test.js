import test from "node:test";
import assert from "node:assert/strict";
import {
  formatLocalDateDisplay,
  formatLocalDateKey,
  getLocalDateRange,
  getPreviousLocalDateRange,
  getTodayLocalDate,
  isSameLocalDate,
  normalizeLocalDateKey,
  parseLocalDateKey,
} from "../src/utils/dateUtils.js";

test("formatLocalDateKey formats local calendar components without UTC shift", () => {
  // 2026-12-18 00:30 local time (in UTC+5:30 this is 2026-12-17T19:00:00Z in UTC)
  const localEarlyMorning = new Date(2026, 11, 18, 0, 30, 0);
  assert.equal(formatLocalDateKey(localEarlyMorning), "2026-12-18");

  // 2026-12-18 23:45 local time (in UTC-5 this is 2026-12-19T04:45:00Z in UTC)
  const localLateNight = new Date(2026, 11, 18, 23, 45, 0);
  assert.equal(formatLocalDateKey(localLateNight), "2026-12-18");
  assert.equal(getTodayLocalDate(localLateNight), "2026-12-18");
});

test("formatLocalDateKey returns empty string for invalid Date instances", () => {
  assert.equal(formatLocalDateKey(new Date("not-a-date")), "");
  assert.equal(formatLocalDateKey(null), "");
});

test("parseLocalDateKey parses YYYY-MM-DD at local midnight and rejects invalid dates", () => {
  const parsed = parseLocalDateKey("2026-03-05");
  assert.ok(parsed instanceof Date);
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 2);
  assert.equal(parsed.getDate(), 5);
  assert.equal(parsed.getHours(), 0);
  assert.equal(parsed.getMinutes(), 0);

  assert.equal(parseLocalDateKey("2026-02-31"), null);
  assert.equal(parseLocalDateKey("2026-13-01"), null);
  assert.equal(parseLocalDateKey("18-12-2026"), null);
  assert.equal(parseLocalDateKey(null), null);
});

test("normalizeLocalDateKey preserves YYYY-MM-DD and converts ISO timestamps to local day", () => {
  assert.equal(normalizeLocalDateKey("2026-12-18"), "2026-12-18");
  assert.equal(normalizeLocalDateKey(" 2026-01-09 "), "2026-01-09");

  const instant = new Date(2026, 11, 18, 0, 15, 0);
  assert.equal(normalizeLocalDateKey(instant.toISOString()), "2026-12-18");

  assert.equal(normalizeLocalDateKey("invalid", "2026-12-01"), "2026-12-01");
  assert.equal(normalizeLocalDateKey("", "2026-12-01"), "2026-12-01");
});

test("getLocalDateRange and getPreviousLocalDateRange are contiguous and non-overlapping", () => {
  const endDate = new Date(2026, 11, 18, 22, 0, 0);
  const current = getLocalDateRange(7, endDate);
  const previous = getPreviousLocalDateRange(7, endDate);

  assert.deepEqual(current, [
    "2026-12-12",
    "2026-12-13",
    "2026-12-14",
    "2026-12-15",
    "2026-12-16",
    "2026-12-17",
    "2026-12-18",
  ]);
  assert.deepEqual(previous, [
    "2026-12-05",
    "2026-12-06",
    "2026-12-07",
    "2026-12-08",
    "2026-12-09",
    "2026-12-10",
    "2026-12-11",
  ]);

  const overlap = current.filter((day) => previous.includes(day));
  assert.equal(overlap.length, 0);
  assert.deepEqual(getLocalDateRange(0, endDate), []);
  assert.deepEqual(getPreviousLocalDateRange(-3, endDate), []);
});

test("getLocalDateRange handles DST boundary dates without skipping or duplicating days", () => {
  // Around US fall-back DST boundary (Nov 2026)
  const endDate = new Date(2026, 10, 4, 12, 0, 0);
  const range = getLocalDateRange(7, endDate);
  assert.equal(range.length, 7);
  assert.equal(new Set(range).size, 7);
  assert.equal(range[0], "2026-10-29");
  assert.equal(range[6], "2026-11-04");
});

test("formatLocalDateDisplay formats YYYY-MM-DD using local date instead of UTC midnight", () => {
  const expected = new Date(2026, 11, 18).toLocaleDateString("en-US");
  assert.equal(formatLocalDateDisplay("2026-12-18", "en-US"), expected);
  assert.equal(formatLocalDateDisplay("", "en-US"), "");
});

test("isSameLocalDate compares local calendar days accurately", () => {
  const lateLocal = new Date(2026, 11, 18, 23, 55, 0);
  assert.equal(isSameLocalDate("2026-12-18", lateLocal), true);
  assert.equal(isSameLocalDate("2026-12-18", lateLocal.toISOString()), true);
  assert.equal(isSameLocalDate("2026-12-17", lateLocal), false);
  assert.equal(isSameLocalDate("invalid", lateLocal), false);
});
