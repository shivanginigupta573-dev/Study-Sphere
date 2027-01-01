import test from "node:test";
import assert from "node:assert/strict";
import {
  getLocalDateRange,
  getPreviousLocalDateRange,
  isSameLocalDate,
  normalizeLocalDateKey,
  parseLocalDateKey,
} from "../src/utils/dateUtils.js";

test("parseLocalDateKey accepts real leap days and rejects impossible dates", () => {
  assert.equal(parseLocalDateKey("2028-02-29").getDate(), 29);

  for (const bad of ["2027-02-29", "2026-04-31", "2026-00-10", "2026-13-01", "2026-12-00"]) {
    assert.equal(parseLocalDateKey(bad), null, `expected ${bad} to be rejected`);
  }
});

test("parseLocalDateKey requires the zero-padded YYYY-MM-DD format", () => {
  for (const bad of ["2026-1-5", "26-12-19", "2026/12/19", "19-12-2026", "", "   "]) {
    assert.equal(parseLocalDateKey(bad), null, `expected "${bad}" to be rejected`);
  }
  for (const notAString of [null, undefined, 20261219, {}, []]) {
    assert.equal(parseLocalDateKey(notAString), null);
  }
});

test("parseLocalDateKey trims surrounding whitespace", () => {
  const parsed = parseLocalDateKey("  2026-12-19  ");
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 11);
  assert.equal(parsed.getDate(), 19);
});

test("normalizeLocalDateKey returns the fallback for blank, invalid or unsupported input", () => {
  assert.equal(normalizeLocalDateKey(""), "");
  assert.equal(normalizeLocalDateKey("   "), "");
  assert.equal(normalizeLocalDateKey("garbage"), "");
  assert.equal(normalizeLocalDateKey(null), "");
  assert.equal(normalizeLocalDateKey(undefined), "");
  assert.equal(normalizeLocalDateKey(20261219), "");
  assert.equal(normalizeLocalDateKey(new Date("not a date")), "");

  assert.equal(normalizeLocalDateKey("garbage", "N/A"), "N/A");
  assert.equal(normalizeLocalDateKey("", "N/A"), "N/A");
  assert.equal(normalizeLocalDateKey(null, "N/A"), "N/A");
});

test("normalizeLocalDateKey keeps local days for late-night and early-morning timestamps", () => {
  const lateNight = new Date(2026, 11, 19, 23, 30).toISOString();
  const earlyMorning = new Date(2026, 11, 20, 0, 30).toISOString();

  assert.equal(normalizeLocalDateKey(lateNight), "2026-12-19");
  assert.equal(normalizeLocalDateKey(earlyMorning), "2026-12-20");
});

test("normalizeLocalDateKey accepts Date instances and keeps YYYY-MM-DD strings as they are", () => {
  assert.equal(normalizeLocalDateKey(new Date(2026, 11, 19, 23, 59, 59)), "2026-12-19");
  assert.equal(normalizeLocalDateKey("2026-12-19"), "2026-12-19");
  assert.equal(normalizeLocalDateKey("  2026-12-19  "), "2026-12-19");
});

test("isSameLocalDate compares across Date objects and strings", () => {
  assert.equal(isSameLocalDate(new Date(2026, 11, 19, 1, 0), "2026-12-19"), true);
  assert.equal(isSameLocalDate(new Date(2026, 11, 19, 0, 0), new Date(2026, 11, 19, 23, 59)), true);
  assert.equal(isSameLocalDate(new Date(2026, 11, 19, 23, 59), new Date(2026, 11, 20, 0, 1)), false);
});

test("isSameLocalDate is false when either side is empty or invalid", () => {
  assert.equal(isSameLocalDate("", ""), false);
  assert.equal(isSameLocalDate(null, undefined), false);
  assert.equal(isSameLocalDate("2026-12-19", "garbage"), false);
  assert.equal(isSameLocalDate(new Date("nope"), new Date("nope")), false);
});

test("getLocalDateRange and getPreviousLocalDateRange return [] for bad day counts", () => {
  const end = new Date(2026, 11, 19);
  for (const days of [0, -1, NaN, "abc", Infinity, null, undefined]) {
    assert.deepEqual(getLocalDateRange(days, end), [], `range ${String(days)}`);
    assert.deepEqual(getPreviousLocalDateRange(days, end), [], `previous ${String(days)}`);
  }
});

test("getPreviousLocalDateRange ends the day before the current range starts", () => {
  const end = new Date(2026, 11, 19);
  assert.deepEqual(getLocalDateRange(3, end), ["2026-12-17", "2026-12-18", "2026-12-19"]);
  assert.deepEqual(getPreviousLocalDateRange(3, end), ["2026-12-14", "2026-12-15", "2026-12-16"]);
});

test("getLocalDateRange spans a year boundary without gaps", () => {
  assert.deepEqual(getLocalDateRange(3, new Date(2027, 0, 1)), [
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
  ]);
});
