import { getTodayLocalDate, normalizeLocalDateKey } from "./dateUtils.js";

export const TASKS_STORAGE_KEY = "planner_tasks";
export const LOGS_STORAGE_KEY = "task_logs";

function toNonNegativeMinutes(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function createTaskId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Reads an array from storage safely, preserving legacy records as-is.
 */
export function readStoredArray(storage, key) {
  if (!storage || typeof storage.getItem !== "function") {
    return [];
  }

  try {
    const raw = storage.getItem(key);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Persists an array to storage safely without throwing on quota/access errors.
 */
export function writeStoredArray(storage, key, value) {
  if (!storage || typeof storage.setItem !== "function") {
    return;
  }

  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

/**
 * Creates a normalized task object while preserving any extra fields.
 */
export function normalizeTask(task = {}, now = new Date()) {
  const subject = typeof task.subject === "string" ? task.subject.trim() : "";
  return {
    ...task,
    id: task.id ?? createTaskId(),
    subject,
    minutes: toNonNegativeMinutes(task.minutes),
    date: normalizeLocalDateKey(task.date, getTodayLocalDate(now)),
  };
}

/**
 * Creates a compatible activity-log entry using local YYYY-MM-DD dates.
 */
export function createLogEntry({ subject, minutes, date } = {}, now = new Date()) {
  const normalizedSubject =
    typeof subject === "string" && subject.trim() ? subject.trim() : "Other";

  return {
    subject: normalizedSubject,
    minutes: toNonNegativeMinutes(minutes),
    date: normalizeLocalDateKey(date, getTodayLocalDate(now)),
  };
}

function matchesExpectedTask(currentTask, expectedTask) {
  if (expectedTask === undefined) {
    return true;
  }
  if (currentTask === expectedTask) {
    return true;
  }
  if (
    expectedTask &&
    typeof expectedTask === "object" &&
    currentTask &&
    typeof currentTask === "object" &&
    expectedTask.id != null &&
    currentTask.id != null
  ) {
    return currentTask.id === expectedTask.id;
  }
  return false;
}

/**
 * Pure reducer owning both `planner_tasks` and `task_logs`.
 * Guarding `expectedTask` prevents stale indices or rapid double-clicks
 * from deleting the wrong task or creating duplicate log entries.
 */
export function tasksReducer(state, action) {
  const tasks = Array.isArray(state?.tasks) ? state.tasks : [];
  const logs = Array.isArray(state?.logs) ? state.logs : [];

  switch (action?.type) {
    case "ADD_TASK": {
      const task = normalizeTask(action.payload?.task, action.payload?.now);
      return {
        tasks: [...tasks, task],
        logs,
      };
    }

    case "REMOVE_TASK": {
      const { index, expectedTask } = action.payload ?? {};
      if (!Number.isInteger(index) || index < 0 || index >= tasks.length) {
        return state;
      }
      if (!matchesExpectedTask(tasks[index], expectedTask)) {
        return state;
      }
      return {
        tasks: tasks.filter((_, idx) => idx !== index),
        logs,
      };
    }

    case "MARK_DONE": {
      const { index, expectedTask, now } = action.payload ?? {};
      if (!Number.isInteger(index) || index < 0 || index >= tasks.length) {
        return state;
      }
      const targetTask = tasks[index];
      if (!targetTask || !matchesExpectedTask(targetTask, expectedTask)) {
        return state;
      }
      const entry = createLogEntry(targetTask, now);
      return {
        tasks: tasks.filter((_, idx) => idx !== index),
        logs: [...logs, entry],
      };
    }

    case "LOG_SESSION": {
      const { subject, minutes, date, now } = action.payload ?? {};
      const entry = createLogEntry({ subject, minutes, date }, now);
      return {
        tasks,
        logs: [...logs, entry],
      };
    }

    default:
      return state;
  }
}

export function loadInitialTaskState(storage) {
  return {
    tasks: readStoredArray(storage, TASKS_STORAGE_KEY),
    logs: readStoredArray(storage, LOGS_STORAGE_KEY),
  };
}
