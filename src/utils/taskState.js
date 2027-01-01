import { getTodayLocalDate, normalizeLocalDateKey } from "./dateUtils.js";

export const TASKS_STORAGE_KEY = "planner_tasks";
export const LOGS_STORAGE_KEY = "task_logs";

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function toNonNegativeMinutes(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function isValidTaskId(id) {
  return (
    (typeof id === "string" && id.trim().length > 0) ||
    (typeof id === "number" && Number.isFinite(id))
  );
}

function createTaskId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function hashString(input) {
  // FNV-1a 32-bit hash for deterministic, idempotent legacy task IDs.
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function createLegacyTaskId(task, reservedIds) {
  const canonical = `${task.date}|${task.subject}|${task.minutes}`;
  const fingerprint = hashString(canonical);
  let occurrence = 0;
  let candidate = `legacy-${fingerprint}-${occurrence}`;
  while (reservedIds.has(candidate)) {
    occurrence += 1;
    candidate = `legacy-${fingerprint}-${occurrence}`;
  }
  return candidate;
}

/**
 * Reads an array from storage and reports the read outcome without throwing.
 */
export function readStoredArrayWithStatus(storage, key) {
  if (!storage || typeof storage.getItem !== "function") {
    return { status: "unavailable", data: [] };
  }

  try {
    const raw = storage.getItem(key);
    if (raw === null || raw === undefined || raw === "") {
      return { status: "missing", data: [] };
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { status: "invalid", data: [] };
    }
    return { status: "ok", data: parsed };
  } catch {
    return { status: "corrupt", data: [] };
  }
}

/**
 * Reads an array from storage safely, preserving legacy records as-is.
 */
export function readStoredArray(storage, key) {
  return readStoredArrayWithStatus(storage, key).data;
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
 * `date` represents the task's scheduled local YYYY-MM-DD date.
 */
export function normalizeTask(task = {}, now = new Date()) {
  const source = isPlainObject(task) ? task : {};
  const subject = typeof source.subject === "string" ? source.subject.trim() : "";
  return {
    ...source,
    id: isValidTaskId(source.id) ? source.id : createTaskId(),
    subject,
    minutes: toNonNegativeMinutes(source.minutes),
    date: normalizeLocalDateKey(source.date, getTodayLocalDate(now)),
  };
}

/**
 * Creates a compatible activity-log entry using local YYYY-MM-DD dates.
 * `date` represents the actual completion/session date.
 * Optional `scheduledDate` preserves a completed task's original planned date.
 * Optional `taskId` links the log to its completed task for idempotency.
 */
export function createLogEntry(
  { subject, minutes, date, scheduledDate, taskId } = {},
  now = new Date()
) {
  const normalizedSubject =
    typeof subject === "string" && subject.trim() ? subject.trim() : "Other";
  const normalizedScheduledDate = normalizeLocalDateKey(scheduledDate);

  const entry = {
    subject: normalizedSubject,
    minutes: toNonNegativeMinutes(minutes),
    date: normalizeLocalDateKey(date, getTodayLocalDate(now)),
  };

  if (isValidTaskId(taskId)) {
    entry.taskId = taskId;
  }
  if (normalizedScheduledDate) {
    entry.scheduledDate = normalizedScheduledDate;
  }

  return entry;
}

function normalizePersistedLog(rawLog) {
  const normalizedSubject =
    typeof rawLog.subject === "string" && rawLog.subject.trim()
      ? rawLog.subject.trim()
      : "Other";
  const normalizedMinutes = toNonNegativeMinutes(rawLog.minutes);
  const normalizedDate = normalizeLocalDateKey(rawLog.date);
  const normalizedScheduledDate = normalizeLocalDateKey(rawLog.scheduledDate);

  const log = {
    ...rawLog,
    subject: normalizedSubject,
    minutes: normalizedMinutes,
  };

  // Normalize valid dates without fabricating dates for undated legacy records
  // or overwriting unparseable raw values.
  if (normalizedDate) {
    log.date = normalizedDate;
  }
  if (normalizedScheduledDate) {
    log.scheduledDate = normalizedScheduledDate;
  }

  const changed =
    log.subject !== rawLog.subject ||
    log.minutes !== rawLog.minutes ||
    log.date !== rawLog.date ||
    log.scheduledDate !== rawLog.scheduledDate;

  return { log, changed };
}

/**
 * Idempotently normalizes persisted tasks and logs from legacy or current formats.
 * Preserves unknown/optional fields, keeps existing unique IDs, assigns deterministic
 * IDs to legacy tasks missing one, and drops only non-object corrupt array entries.
 */
export function migrateTaskState(rawTasks, rawLogs, now = new Date()) {
  const sourceLogs = Array.isArray(rawLogs) ? rawLogs : [];
  let logsChanged = false;
  const logs = [];
  const completedTaskIds = new Set();

  for (const item of sourceLogs) {
    if (!isPlainObject(item)) {
      logsChanged = true;
      continue;
    }
    const { log, changed } = normalizePersistedLog(item);
    if (changed) {
      logsChanged = true;
    }
    if (isValidTaskId(log.taskId)) {
      completedTaskIds.add(log.taskId);
    }
    logs.push(log);
  }

  const sourceTasks = Array.isArray(rawTasks) ? rawTasks : [];
  let tasksChanged = false;
  const tasks = [];
  const usedTaskIds = new Set();
  const reservedIds = new Set(completedTaskIds);

  for (const item of sourceTasks) {
    if (!isPlainObject(item)) {
      tasksChanged = true;
      continue;
    }

    const subject = typeof item.subject === "string" ? item.subject.trim() : "";
    const minutes = toNonNegativeMinutes(item.minutes);
    const date = normalizeLocalDateKey(item.date, getTodayLocalDate(now));

    let id;
    if (isValidTaskId(item.id) && !usedTaskIds.has(item.id)) {
      id = item.id;
    } else {
      id = createLegacyTaskId({ subject, minutes, date }, reservedIds);
    }

    usedTaskIds.add(id);
    reservedIds.add(id);

    const task = {
      ...item,
      id,
      subject,
      minutes,
      date,
    };

    if (
      task.id !== item.id ||
      task.subject !== item.subject ||
      task.minutes !== item.minutes ||
      task.date !== item.date
    ) {
      tasksChanged = true;
    }

    tasks.push(task);
  }

  return {
    tasks,
    logs,
    tasksChanged,
    logsChanged,
  };
}

function findTargetTaskIndex(tasks, { taskId, index, expectedTask } = {}) {
  const hasValidIndex =
    Number.isInteger(index) && index >= 0 && index < tasks.length;

  if (isValidTaskId(taskId)) {
    if (hasValidIndex && tasks[index]?.id === taskId) {
      return index;
    }
    return tasks.findIndex((task) => task?.id === taskId);
  }

  if (!hasValidIndex) {
    return -1;
  }

  if (expectedTask !== undefined && tasks[index] !== expectedTask) {
    return -1;
  }

  return index;
}

function hasCompletionLogForTask(logs, taskId) {
  return isValidTaskId(taskId) && logs.some((entry) => entry?.taskId === taskId);
}

/**
 * Pure reducer owning both `planner_tasks` and `task_logs`.
 * Enforces ID-based idempotency for `MARK_DONE` and records the actual
 * completion local date separately from the task's scheduled local date.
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
      const { taskId, index, expectedTask } = action.payload ?? {};
      const resolvedTaskId =
        taskId ??
        (isPlainObject(expectedTask) ? expectedTask.id : undefined);
      const targetIndex = findTargetTaskIndex(tasks, {
        taskId: resolvedTaskId,
        index,
        expectedTask,
      });
      if (targetIndex === -1) {
        return state;
      }
      return {
        tasks: tasks.filter((_, idx) => idx !== targetIndex),
        logs,
      };
    }

    case "MARK_DONE": {
      const { taskId, index, expectedTask, now } = action.payload ?? {};
      const resolvedTaskId =
        taskId ??
        (isPlainObject(expectedTask) ? expectedTask.id : undefined);

      if (hasCompletionLogForTask(logs, resolvedTaskId)) {
        return state;
      }

      const targetIndex = findTargetTaskIndex(tasks, {
        taskId: resolvedTaskId,
        index,
        expectedTask,
      });
      if (targetIndex === -1) {
        return state;
      }

      const targetTask = tasks[targetIndex];
      if (hasCompletionLogForTask(logs, targetTask.id)) {
        return state;
      }

      const completedDate = getTodayLocalDate(now);
      const scheduledDate = normalizeLocalDateKey(targetTask.date);
      const entry = createLogEntry(
        {
          taskId: targetTask.id,
          subject: targetTask.subject,
          minutes: targetTask.minutes,
          date: completedDate,
          scheduledDate,
        },
        now
      );

      return {
        tasks: tasks.filter((_, idx) => idx !== targetIndex),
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

    case "REPLACE_STATE": {
      return {
        tasks: Array.isArray(action.payload?.tasks) ? action.payload.tasks : [],
        logs: Array.isArray(action.payload?.logs) ? action.payload.logs : [],
      };
    }

    default:
      return state;
  }
}

/**
 * Loads and migrates task state along with storage status flags so callers
 * can persist migrated valid data without overwriting corrupt/missing keys.
 */
export function inspectInitialTaskState(storage, now = new Date()) {
  const tasksRead = readStoredArrayWithStatus(storage, TASKS_STORAGE_KEY);
  const logsRead = readStoredArrayWithStatus(storage, LOGS_STORAGE_KEY);
  const migrated = migrateTaskState(tasksRead.data, logsRead.data, now);

  return {
    state: {
      tasks: migrated.tasks,
      logs: migrated.logs,
    },
    tasksStatus: tasksRead.status,
    logsStatus: logsRead.status,
    shouldPersistTasks: tasksRead.status === "ok" && migrated.tasksChanged,
    shouldPersistLogs: logsRead.status === "ok" && migrated.logsChanged,
  };
}

export function loadInitialTaskState(storage, now = new Date()) {
  return inspectInitialTaskState(storage, now).state;
}
