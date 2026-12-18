import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateProgress,
  formatStudyDuration,
  formatWeeklyComparison,
  heatmapValues,
  subjectDistribution,
  thisWeekStats,
  weeklyHours,
} from "../src/utils/calcStats.js";

const END_DATE = new Date(2026, 11, 18, 22, 0, 0);

test("thisWeekStats handles empty logs safely with no fake metrics", () => {
  const stats = thisWeekStats([], END_DATE);

  assert.equal(stats.totalMinutes, 0);
  assert.equal(stats.previousWeekMinutes, 0);
  assert.equal(stats.longestSession, 0);
  assert.equal(stats.mostStudied, "None");
  assert.equal(stats.completedSessions, 0);
  assert.equal(stats.activeDays, 0);
  assert.equal(stats.totalDays, 7);
  assert.equal(stats.previousWeekActiveDays, 0);
  assert.equal(stats.previousWeekSessions, 0);
  assert.equal(stats.weeklyChangeMinutes, 0);
  assert.equal(stats.weeklyChangePercent, null);
  assert.equal(stats.comparisonStatus, "no-data");
  assert.deepEqual(formatWeeklyComparison(stats), {
    text: "No activity yet",
    tone: "neutral",
  });
});

test("thisWeekStats handles zero previous-week activity safely without Infinity or fake %", () => {
  const logs = [
    { subject: "DSA", minutes: 45, date: "2026-12-18" },
    { subject: "DSA", minutes: 30, date: "2026-12-18" },
    { subject: "DBMS", minutes: 60, date: "2026-12-16" },
  ];

  const stats = thisWeekStats(logs, END_DATE);
  assert.equal(stats.totalMinutes, 135);
  assert.equal(stats.previousWeekMinutes, 0);
  assert.equal(stats.activeDays, 2); // Distinct local days (Dec 16, Dec 18)
  assert.equal(stats.completedSessions, 3);
  assert.equal(stats.longestSession, 60);
  assert.equal(stats.mostStudied, "DSA");
  assert.equal(stats.weeklyChangePercent, null);
  assert.equal(stats.comparisonStatus, "new-activity");
  assert.deepEqual(formatWeeklyComparison(stats), {
    text: "New activity this week",
    tone: "positive",
  });
});

test("thisWeekStats computes accurate week-over-week growth, decline, and unchanged comparisons", () => {
  const growthLogs = [
    // Previous week (Dec 5 - Dec 11): 100 mins across 2 days
    { subject: "Math", minutes: 60, date: "2026-12-06" },
    { subject: "Math", minutes: 40, date: "2026-12-10" },
    // Current week (Dec 12 - Dec 18): 150 mins across 3 days
    { subject: "Math", minutes: 50, date: "2026-12-12" },
    { subject: "ML", minutes: 40, date: "2026-12-15" },
    { subject: "ML", minutes: 60, date: "2026-12-18" },
  ];

  const growth = thisWeekStats(growthLogs, END_DATE);
  assert.equal(growth.totalMinutes, 150);
  assert.equal(growth.previousWeekMinutes, 100);
  assert.equal(growth.activeDays, 3);
  assert.equal(growth.previousWeekActiveDays, 2);
  assert.equal(growth.weeklyChangeMinutes, 50);
  assert.equal(growth.weeklyChangePercent, 50);
  assert.equal(growth.comparisonStatus, "up");
  assert.equal(formatWeeklyComparison(growth).text, "↑ 50% from last week");

  const declineLogs = [
    { subject: "Math", minutes: 100, date: "2026-12-09" },
    { subject: "Math", minutes: 75, date: "2026-12-17" },
  ];
  const decline = thisWeekStats(declineLogs, END_DATE);
  assert.equal(decline.weeklyChangePercent, -25);
  assert.equal(decline.comparisonStatus, "down");
  assert.deepEqual(formatWeeklyComparison(decline), {
    text: "↓ 25% from last week",
    tone: "negative",
  });

  const sameLogs = [
    { subject: "Math", minutes: 60, date: "2026-12-11" },
    { subject: "Math", minutes: 60, date: "2026-12-12" },
  ];
  const same = thisWeekStats(sameLogs, END_DATE);
  assert.equal(same.weeklyChangePercent, 0);
  assert.equal(same.comparisonStatus, "same");
  assert.equal(formatWeeklyComparison(same).text, "Same as last week");
});

test("thisWeekStats ignores malformed entries and normalizes ISO timestamps to local day", () => {
  const localMorning = new Date(2026, 11, 18, 0, 10, 0);
  const logs = [
    { subject: "DSA", minutes: 30, date: localMorning.toISOString() },
    { subject: "Bad", minutes: -20, date: "2026-12-18" },
    { subject: "Bad", minutes: "NaN", date: "2026-12-18" },
    null,
    { subject: "NoDate", minutes: 40 },
  ];

  const stats = thisWeekStats(logs, END_DATE);
  assert.equal(stats.totalMinutes, 30);
  assert.equal(stats.activeDays, 1);
});

test("weeklyHours, subjectDistribution, and heatmapValues aggregate correctly", () => {
  const logs = [
    { subject: "DSA", minutes: 60, date: "2026-12-18" },
    { subject: "DSA", minutes: 30, date: "2026-12-17" },
    { subject: "DBMS", minutes: 30, date: "2026-12-17" },
  ];

  const weekly = weeklyHours(logs, END_DATE);
  assert.equal(weekly.length, 7);
  assert.deepEqual(weekly[5], { date: "2026-12-17", hours: 1 });
  assert.deepEqual(weekly[6], { date: "2026-12-18", hours: 1 });

  const dist = subjectDistribution(logs);
  assert.deepEqual(dist, [
    { subject: "DSA", minutes: 90, percent: 75 },
    { subject: "DBMS", minutes: 30, percent: 25 },
  ]);
  assert.deepEqual(subjectDistribution([]), []);

  const heat = heatmapValues(logs, END_DATE);
  assert.equal(heat.length, 90);
  assert.deepEqual(heat[89], { date: "2026-12-18", count: 4 });
  assert.deepEqual(heat[88], { date: "2026-12-17", count: 4 });
  assert.deepEqual(heat[87], { date: "2026-12-16", count: 0 });
});

test("calculateProgress caps percentage at 100 while retaining actual value", () => {
  assert.deepEqual(calculateProgress(750, 600), {
    percent: 100,
    rawPercent: 125,
    value: 750,
    max: 600,
    isComplete: true,
  });

  assert.deepEqual(calculateProgress(300, 600), {
    percent: 50,
    rawPercent: 50,
    value: 300,
    max: 600,
    isComplete: false,
  });

  assert.deepEqual(calculateProgress(120, 0), {
    percent: 0,
    rawPercent: 0,
    value: 120,
    max: 0,
    isComplete: false,
  });

  assert.deepEqual(calculateProgress(-30, 600), {
    percent: 0,
    rawPercent: 0,
    value: 0,
    max: 600,
    isComplete: false,
  });
});

test("heatmapValues, weeklyHours, and thisWeekStats record actual completion date rather than scheduledDate", () => {
  const logs = [
    {
      taskId: "task-delayed",
      subject: "DSA",
      minutes: 45,
      date: "2026-12-18",
      scheduledDate: "2026-12-15",
    },
  ];

  const heat = heatmapValues(logs, END_DATE);
  const dec18 = heat.find((entry) => entry.date === "2026-12-18");
  const dec15 = heat.find((entry) => entry.date === "2026-12-15");
  assert.deepEqual(dec18, { date: "2026-12-18", count: 3 });
  assert.deepEqual(dec15, { date: "2026-12-15", count: 0 });

  const weekly = weeklyHours(logs, END_DATE);
  assert.deepEqual(
    weekly.find((entry) => entry.date === "2026-12-18"),
    { date: "2026-12-18", hours: 0.75 }
  );
  assert.deepEqual(
    weekly.find((entry) => entry.date === "2026-12-15"),
    { date: "2026-12-15", hours: 0 }
  );

  const stats = thisWeekStats(logs, END_DATE);
  assert.equal(stats.totalMinutes, 45);
  assert.equal(stats.activeDays, 1);
  assert.equal(stats.completedSessions, 1);
});

test("formatStudyDuration formats edge cases consistently", () => {
  assert.equal(formatStudyDuration(0), "0m");
  assert.equal(formatStudyDuration(45), "45m");
  assert.equal(formatStudyDuration(60), "1h");
  assert.equal(formatStudyDuration(95), "1h 35m");
  assert.equal(formatStudyDuration(-10), "0m");
});
