import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateProgress,
  formatWeeklyComparison,
  getLastNDays,
  heatmapValues,
  subjectDistribution,
  thisWeekStats,
  weeklyHours,
} from "../src/utils/calcStats.js";

// All reference dates are built from local calendar parts so the tests behave
// the same in every timezone.
const END = new Date(2026, 11, 19, 12, 0, 0); // 19 Dec 2026, local noon
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

test("getLastNDays defaults to 30 valid date keys", () => {
  const days = getLastNDays();
  assert.equal(days.length, 30);
  days.forEach((day) => assert.match(day, DATE_KEY));
});

test("getLastNDays returns oldest-first dates ending on the given day", () => {
  assert.deepEqual(getLastNDays(3, END), ["2026-12-17", "2026-12-18", "2026-12-19"]);
});

test("getLastNDays returns an empty list for zero, negative or non-numeric n", () => {
  for (const n of [0, -1, -30, NaN, "abc", Infinity, null]) {
    assert.deepEqual(getLastNDays(n, END), [], `expected [] for ${String(n)}`);
  }
});

test("getLastNDays floors fractional n and accepts numeric strings", () => {
  assert.equal(getLastNDays(2.9, END).length, 2);
  assert.equal(getLastNDays("3", END).length, 3);
});

test("getLastNDays crosses month, year and leap-day boundaries correctly", () => {
  assert.deepEqual(getLastNDays(4, new Date(2027, 0, 2)), [
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
  ]);
  assert.deepEqual(getLastNDays(3, new Date(2028, 2, 1)), [
    "2028-02-28",
    "2028-02-29",
    "2028-03-01",
  ]);
  assert.deepEqual(getLastNDays(2, new Date(2027, 2, 1)), ["2027-02-28", "2027-03-01"]);
});

test("getLastNDays falls back to a usable date when endDate is invalid", () => {
  const days = getLastNDays(5, new Date("not a date"));
  assert.equal(days.length, 5);
  days.forEach((day) => assert.match(day, DATE_KEY));
});

test("weeklyHours on empty or non-array input returns 7 zero days with no NaN", () => {
  for (const input of [[], undefined, null, "oops", 42, {}]) {
    const result = weeklyHours(input, END);
    assert.equal(result.length, 7);
    result.forEach((row) => assert.equal(row.hours, 0));
  }
});

test("weeklyHours rounds hours to two decimals", () => {
  const log = (minutes) => [{ date: "2026-12-19", minutes, subject: "Math" }];
  const last = (minutes) => weeklyHours(log(minutes), END)[6].hours;

  assert.equal(last(20), 0.33);
  assert.equal(last(40), 0.67);
  assert.equal(last(90), 1.5);
});

test("weeklyHours treats negative, zero and non-numeric minutes as zero", () => {
  const logs = [
    { date: "2026-12-19", minutes: -30, subject: "Math" },
    { date: "2026-12-19", minutes: 0, subject: "Math" },
    { date: "2026-12-19", minutes: "abc", subject: "Math" },
    { date: "2026-12-19", minutes: NaN, subject: "Math" },
    { date: "2026-12-19", subject: "Math" },
  ];
  assert.equal(weeklyHours(logs, END)[6].hours, 0);
});

test("weeklyHours puts late-night and just-after-midnight times on the right day", () => {
  const logs = [
    { date: "2026-12-18", minutes: 60, subject: "Math" },
    { date: "2026-12-19", minutes: 30, subject: "Math" },
  ];

  const lateNight = weeklyHours(logs, new Date(2026, 11, 19, 23, 59, 59));
  assert.deepEqual(lateNight.slice(-2), [
    { date: "2026-12-18", hours: 1 },
    { date: "2026-12-19", hours: 0.5 },
  ]);

  const afterMidnight = weeklyHours(logs, new Date(2026, 11, 20, 0, 0, 0));
  assert.deepEqual(afterMidnight.slice(-2), [
    { date: "2026-12-19", hours: 0.5 },
    { date: "2026-12-20", hours: 0 },
  ]);
});

test("weeklyHours converts ISO timestamps to the local calendar day", () => {
  const lateEvening = new Date(2026, 11, 19, 23, 30).toISOString();
  const earlyMorning = new Date(2026, 11, 20, 0, 30).toISOString();
  const logs = [
    { date: lateEvening, minutes: 60, subject: "Math" },
    { date: earlyMorning, minutes: 30, subject: "Math" },
  ];

  const result = weeklyHours(logs, new Date(2026, 11, 20, 12));
  assert.deepEqual(result.slice(-2), [
    { date: "2026-12-19", hours: 1 },
    { date: "2026-12-20", hours: 0.5 },
  ]);
});

test("heatmapValues covers exactly 90 days and is all zero for empty or non-array logs", () => {
  for (const input of [[], undefined, null, "oops"]) {
    const result = heatmapValues(input, END);
    assert.equal(result.length, 90);
    assert.equal(result[89].date, "2026-12-19");
    result.forEach((row) => assert.equal(row.count, 0));
  }
});

test("heatmapValues uses 15-minute buckets (rounded up)", () => {
  const expected = [
    [0, 0],
    [1, 1],
    [15, 1],
    [16, 2],
    [30, 2],
    [31, 3],
    [45, 3],
    [46, 4],
    [60, 4],
    [61, 5],
  ];

  for (const [minutes, count] of expected) {
    const result = heatmapValues([{ date: "2026-12-19", minutes, subject: "Math" }], END);
    assert.equal(result[89].count, count, `${minutes} minutes should give count ${count}`);
  }
});

test("heatmapValues adds up several sessions on the same day", () => {
  const logs = [
    { date: "2026-12-19", minutes: 10, subject: "Math" },
    { date: "2026-12-19", minutes: 10, subject: "Science" },
  ];
  assert.equal(heatmapValues(logs, END)[89].count, 2);
});

test("heatmapValues ignores entries just outside the 90-day window", () => {
  const result = heatmapValues(
    [
      { date: "2026-09-20", minutes: 30, subject: "Math" },
      { date: "2026-09-21", minutes: 10, subject: "Math" },
    ],
    END
  );

  assert.equal(result[0].date, "2026-09-21");
  assert.equal(result[0].count, 1);
  assert.equal(result.reduce((sum, row) => sum + row.count, 0), 1);
});

test("subjectDistribution returns an empty list for empty or all-zero data", () => {
  assert.deepEqual(subjectDistribution([]), []);
  assert.deepEqual(subjectDistribution(), []);
  assert.deepEqual(subjectDistribution(null), []);
  assert.deepEqual(
    subjectDistribution([
      { date: "2026-12-19", minutes: 0, subject: "Math" },
      { date: "2026-12-19", minutes: -5, subject: "Science" },
    ]),
    []
  );
});

test("subjectDistribution rounds each percent on its own, so totals may not reach 100", () => {
  const equalThree = ["A", "B", "C"].map((subject) => ({
    date: "2026-12-19",
    minutes: 10,
    subject,
  }));
  assert.deepEqual(
    subjectDistribution(equalThree).map((row) => row.percent),
    [33, 33, 33]
  );

  const twoToOne = [
    { date: "2026-12-19", minutes: 20, subject: "A" },
    { date: "2026-12-19", minutes: 10, subject: "B" },
  ];
  assert.deepEqual(
    subjectDistribution(twoToOne).map((row) => row.percent),
    [67, 33]
  );
});

test("subjectDistribution groups blank or missing subjects as Other and trims names", () => {
  const logs = [
    { date: "2026-12-19", minutes: 10 },
    { date: "2026-12-19", minutes: 5, subject: "   " },
    { date: "2026-12-19", minutes: 5, subject: 42 },
    { date: "2026-12-19", minutes: 10, subject: " Math " },
    { date: "2026-12-19", minutes: 20, subject: "Math" },
  ];

  const result = subjectDistribution(logs);
  const bySubject = Object.fromEntries(result.map((row) => [row.subject, row.minutes]));
  assert.deepEqual(bySubject, { Other: 20, Math: 30 });
});

test("subjectDistribution skips null, non-object, invalid-date and negative entries", () => {
  const logs = [
    null,
    "oops",
    5,
    { date: "not-a-date", minutes: 10, subject: "Bad" },
    { date: "2026-12-19", minutes: -5, subject: "Negative" },
    { date: "2026-12-19", minutes: 20, subject: "Valid" },
  ];
  assert.deepEqual(subjectDistribution(logs), [
    { subject: "Valid", minutes: 20, percent: 100 },
  ]);
});

test("thisWeekStats counts the 7th day back as this week and the 8th as last week", () => {
  const logs = [
    { date: "2026-12-13", minutes: 30, subject: "Math" }, // first day of this week
    { date: "2026-12-12", minutes: 20, subject: "Math" }, // last day of previous week
    { date: "2026-12-05", minutes: 100, subject: "Math" }, // too old for both
  ];

  const stats = thisWeekStats(logs, END);
  assert.equal(stats.totalMinutes, 30);
  assert.equal(stats.previousWeekMinutes, 20);
  assert.equal(stats.weeklyChangeMinutes, 10);
  assert.equal(stats.weeklyChangePercent, 50);
  assert.equal(stats.comparisonStatus, "up");
});

test("thisWeekStats reports sessions, active days, longest session and rounded average", () => {
  const stats = thisWeekStats(
    [
      { date: "2026-12-19", minutes: 30, subject: "Math" },
      { date: "2026-12-19", minutes: 30, subject: "Science" },
    ],
    END
  );

  assert.equal(stats.completedSessions, 2);
  assert.equal(stats.activeDays, 1);
  assert.equal(stats.longestSession, 30);
  assert.equal(stats.averageDailyMinutes, 9); // 60 / 7 = 8.57 rounds to 9
  assert.equal(stats.totalDays, 7);

  const single = thisWeekStats([{ date: "2026-12-19", minutes: 10, subject: "Math" }], END);
  assert.equal(single.averageDailyMinutes, 1); // 10 / 7 = 1.43 rounds to 1
});

test("thisWeekStats picks the first subject when two are tied for most studied", () => {
  const stats = thisWeekStats(
    [
      { date: "2026-12-19", minutes: 30, subject: "Math" },
      { date: "2026-12-19", minutes: 30, subject: "Science" },
    ],
    END
  );
  assert.equal(stats.mostStudied, "Math");
});

test("calculateProgress converts numeric strings and rounds to whole percents", () => {
  assert.equal(calculateProgress("5", "10").percent, 50);
  assert.equal(calculateProgress(1, 3).percent, 33);
  assert.equal(calculateProgress(2, 3).percent, 67);
});

test("calculateProgress treats negative or invalid values as zero", () => {
  for (const value of [-3, NaN, "abc", null, undefined]) {
    const result = calculateProgress(value, 10);
    assert.equal(result.value, 0, `value ${String(value)}`);
    assert.equal(result.percent, 0);
    assert.equal(result.isComplete, false);
  }
});

test("calculateProgress returns zero progress when the target is zero, negative or invalid", () => {
  for (const max of [0, -10, NaN, undefined, "abc"]) {
    const result = calculateProgress(5, max);
    assert.equal(result.percent, 0, `max ${String(max)}`);
    assert.equal(result.max, 0);
    assert.equal(result.isComplete, false);
  }
});

test("calculateProgress marks a goal complete exactly when value reaches max", () => {
  assert.equal(calculateProgress(9, 10).isComplete, false);
  assert.equal(calculateProgress(10, 10).isComplete, true);
  assert.equal(calculateProgress(10, 10).percent, 100);
});

test("formatWeeklyComparison covers every status and missing stats", () => {
  assert.deepEqual(formatWeeklyComparison(undefined), {
    text: "No activity yet",
    tone: "neutral",
  });
  assert.deepEqual(formatWeeklyComparison(null), { text: "No activity yet", tone: "neutral" });
  assert.deepEqual(formatWeeklyComparison({ comparisonStatus: "mystery" }), {
    text: "No activity yet",
    tone: "neutral",
  });
  assert.deepEqual(formatWeeklyComparison({ comparisonStatus: "up", weeklyChangePercent: 25 }), {
    text: "↑ 25% from last week",
    tone: "positive",
  });
  assert.deepEqual(
    formatWeeklyComparison({ comparisonStatus: "down", weeklyChangePercent: -40 }),
    { text: "↓ 40% from last week", tone: "negative" }
  );
  assert.deepEqual(formatWeeklyComparison({ comparisonStatus: "same" }), {
    text: "Same as last week",
    tone: "neutral",
  });
  assert.deepEqual(formatWeeklyComparison({ comparisonStatus: "new-activity" }), {
    text: "New activity this week",
    tone: "positive",
  });
});
