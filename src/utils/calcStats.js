// Utils for calculating weekly hours, subject distribution, heatmap data, and progress
import {
  getLocalDateRange,
  getPreviousLocalDateRange,
  normalizeLocalDateKey,
} from "./dateUtils.js";

function getValidMinutes(entry) {
  const minutes = Number(entry?.minutes);
  return Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
}

// `entry.date` is the actual completion/activity local date (independent of any `scheduledDate`).
function normalizeLogs(tasksLog) {
  if (!Array.isArray(tasksLog)) {
    return [];
  }

  return tasksLog
    .filter((entry) => entry && typeof entry === "object")
    .map((entry) => ({
      subject:
        typeof entry.subject === "string" && entry.subject.trim()
          ? entry.subject.trim()
          : "Other",
      minutes: getValidMinutes(entry),
      date: normalizeLocalDateKey(entry.date),
    }))
    .filter((entry) => Boolean(entry.date));
}

function sumMinutesByDate(logs) {
  const totals = new Map();
  logs.forEach((entry) => {
    totals.set(entry.date, (totals.get(entry.date) || 0) + entry.minutes);
  });
  return totals;
}

function summarizeWindow(logs, dateSet) {
  const windowLogs = logs.filter((entry) => dateSet.has(entry.date));
  const totalMinutes = windowLogs.reduce((sum, entry) => sum + entry.minutes, 0);
  const longestSession = windowLogs.reduce(
    (max, entry) => Math.max(max, entry.minutes),
    0
  );

  const minutesByDay = sumMinutesByDate(windowLogs);
  let activeDays = 0;
  minutesByDay.forEach((mins) => {
    if (mins > 0) activeDays += 1;
  });

  const subjectMap = {};
  windowLogs.forEach((entry) => {
    subjectMap[entry.subject] = (subjectMap[entry.subject] || 0) + entry.minutes;
  });

  let mostStudied = "None";
  let maxTime = 0;
  Object.entries(subjectMap).forEach(([subject, minutes]) => {
    if (minutes > maxTime) {
      maxTime = minutes;
      mostStudied = subject;
    }
  });

  return {
    totalMinutes,
    longestSession,
    mostStudied,
    completedSessions: windowLogs.length,
    activeDays,
  };
}

export function getLastNDays(n = 30, endDate = new Date()) {
  return getLocalDateRange(n, endDate);
}

// example: tasks log contains { date: '2025-10-12', minutes: 25, subject: 'Math' }
export function weeklyHours(tasksLog = [], endDate = new Date()) {
  const normalized = normalizeLogs(tasksLog);
  const minutesByDay = sumMinutesByDate(normalized);
  const days = getLastNDays(7, endDate);

  return days.map((date) => {
    const totalMins = minutesByDay.get(date) || 0;
    return { date, hours: +(totalMins / 60).toFixed(2) };
  });
}

export function subjectDistribution(tasksLog = []) {
  const normalized = normalizeLogs(tasksLog);
  const map = {};

  normalized.forEach((entry) => {
    if (entry.minutes <= 0) return;
    map[entry.subject] = (map[entry.subject] || 0) + entry.minutes;
  });

  const total = Object.values(map).reduce((sum, minutes) => sum + minutes, 0);
  if (total === 0) {
    return [];
  }

  return Object.keys(map).map((subject) => ({
    subject,
    minutes: map[subject],
    percent: Math.round((map[subject] / total) * 100),
  }));
}

export function heatmapValues(tasksLog = [], endDate = new Date()) {
  // returns [{ date:'yyyy-MM-dd', count }]
  // count: 0 = no activity, 1 = light, 2 = medium, 3 = good, 4+ = intense
  const normalized = normalizeLogs(tasksLog);
  const minutesByDay = sumMinutesByDate(normalized);
  const days = getLastNDays(90, endDate);

  return days.map((date) => {
    const minutes = minutesByDay.get(date) || 0;
    return { date, count: minutes > 0 ? Math.ceil(minutes / 15) : 0 };
  });
}

export function thisWeekStats(tasksLog = [], endDate = new Date()) {
  const normalized = normalizeLogs(tasksLog);
  const currentDays = getLocalDateRange(7, endDate);
  const previousDays = getPreviousLocalDateRange(7, endDate);

  const current = summarizeWindow(normalized, new Set(currentDays));
  const previous = summarizeWindow(normalized, new Set(previousDays));

  const weeklyChangeMinutes = current.totalMinutes - previous.totalMinutes;
  let weeklyChangePercent = null;
  let comparisonStatus = "no-data";

  if (previous.totalMinutes > 0) {
    weeklyChangePercent = Math.round(
      (weeklyChangeMinutes / previous.totalMinutes) * 100
    );
    if (weeklyChangeMinutes > 0) {
      comparisonStatus = "up";
    } else if (weeklyChangeMinutes < 0) {
      comparisonStatus = "down";
    } else {
      comparisonStatus = "same";
    }
  } else if (current.totalMinutes > 0) {
    comparisonStatus = "new-activity";
  }

  return {
    ...current,
    totalDays: currentDays.length,
    averageDailyMinutes: Math.round(current.totalMinutes / currentDays.length),
    previousWeekMinutes: previous.totalMinutes,
    previousWeekSessions: previous.completedSessions,
    previousWeekActiveDays: previous.activeDays,
    weeklyChangeMinutes,
    weeklyChangePercent,
    comparisonStatus,
  };
}

/**
 * Computes a clamped progress percentage (0-100) while preserving the actual value and target.
 */
export function calculateProgress(value, max) {
  const safeValue =
    Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : 0;
  const safeMax =
    Number.isFinite(Number(max)) && Number(max) > 0 ? Number(max) : 0;

  if (safeMax === 0) {
    return {
      percent: 0,
      rawPercent: 0,
      value: safeValue,
      max: safeMax,
      isComplete: false,
    };
  }

  const rawPercent = Math.round((safeValue / safeMax) * 100);
  const percent = Math.min(100, Math.max(0, rawPercent));

  return {
    percent,
    rawPercent,
    value: safeValue,
    max: safeMax,
    isComplete: safeValue >= safeMax,
  };
}

/**
 * Formats minutes into a concise human-readable duration (e.g., "0m", "45m", "1h", "1h 30m").
 */
export function formatStudyDuration(minutes) {
  const safeMinutes = Math.max(0, Math.round(Number(minutes) || 0));
  if (safeMinutes < 60) {
    return `${safeMinutes}m`;
  }
  const hours = Math.floor(safeMinutes / 60);
  const remainingMinutes = safeMinutes % 60;
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

/**
 * Builds user-facing text and tone for the week-over-week study time comparison.
 */
export function formatWeeklyComparison(stats) {
  if (!stats) {
    return { text: "No activity yet", tone: "neutral" };
  }

  switch (stats.comparisonStatus) {
    case "up":
      return {
        text: `↑ ${stats.weeklyChangePercent}% from last week`,
        tone: "positive",
      };
    case "down":
      return {
        text: `↓ ${Math.abs(stats.weeklyChangePercent)}% from last week`,
        tone: "negative",
      };
    case "same":
      return {
        text: "Same as last week",
        tone: "neutral",
      };
    case "new-activity":
      return {
        text: "New activity this week",
        tone: "positive",
      };
    default:
      return {
        text: "No activity yet",
        tone: "neutral",
      };
  }
}
