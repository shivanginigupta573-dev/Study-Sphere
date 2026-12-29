import {
  LOGS_STORAGE_KEY,
  TASKS_STORAGE_KEY,
  isValidTaskId,
  migrateTaskState,
  readStoredArrayWithStatus
} from "./taskState.js";

export const BACKUP_SCHEMA_VERSION = 1;
export const GOALS_STORAGE_KEY = "planner_goals";

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

//Date Validation Function
export function isValidDateString(value) {
  if (typeof value !== "string") return false;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// Helper Function for reading Backup Array
function readBackupArray(storage, key) {
  const result = readStoredArrayWithStatus(storage, key);

  if (result.status === "unavailable") {
    throw new Error(`Storage is unavailable for "${key}".`);
  }

  if (result.status === "invalid" || result.status === "corrupt") {
    throw new Error(
      `Cannot create backup: stored data for "${key}" is corrupted.`
    );
  }

  if (result.status !== "ok" && result.status !== "missing") {
    throw new Error(`Unable to read stored data for "${key}".`);
  }

  if (!Array.isArray(result.data)) {
    throw new Error(`Invalid stored data for "${key}".`);
  }

  if (
    !result.data.every(
      (item) =>
        item !== null &&
        typeof item === "object" &&
        !Array.isArray(item)
    )
  ) {
    throw new Error(`Stored data for "${key}" contains invalid records.`);
  }

  return result.data;
}

function validateTasks(tasks) {
  if (!Array.isArray(tasks)) return false;
  return tasks.every((task) => {
    if (!isPlainObject(task)) return false;
    if (typeof task.subject !== "string") return false;
    if (
      typeof task.minutes !== "number" ||
      !Number.isFinite(task.minutes) ||
      task.minutes < 0
    ) return false;
    if (!isValidDateString(task.date)) return false;
    return task.id === undefined || isValidTaskId(task.id);
  });
}

function validateLogs(logs) {
  if (!Array.isArray(logs)) return false;
  return logs.every((log) => {
    if (!isPlainObject(log)) return false;
    if (typeof log.subject !== "string") return false;
    if (
      typeof log.minutes !== "number" ||
      !Number.isFinite(log.minutes) ||
      log.minutes < 0
    ) return false;
    if (log.date !== undefined && !isValidDateString(log.date)) return false;
    if (log.scheduledDate !== undefined && !isValidDateString(log.scheduledDate)) return false;
    return log.taskId === undefined || isValidTaskId(log.taskId);
  });
}

function validateGoals(goals) {
  if (!Array.isArray(goals)) return false;
  return goals.every((goal) => {
    if (!isPlainObject(goal)) return false;
    if (typeof goal.title !== "string") return false;
    if (!isValidDateString(goal.targetDate)) return false;
    if (typeof goal.isCompleted !== "boolean") return false;
    return goal.id === undefined || (typeof goal.id === "string" || typeof goal.id === "number");
  });
}

export function parseAndValidateBackup(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("The selected file is not valid JSON.");
  }

  if (!isPlainObject(parsed)) {
    throw new Error("Malformed backup file.");
  }
  if (parsed.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw new Error("Unsupported backup schema version.");
  }
  if (!isPlainObject(parsed.data)) {
    throw new Error("Malformed backup file: missing data.");
  }

  const { tasks, goals, logs } = parsed.data;
  if (!validateTasks(tasks) || !validateGoals(goals) || !validateLogs(logs)) {
    throw new Error("The backup file contains invalid tasks, goals, or productivity logs.");
  }

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    data: {
      tasks,
      goals,
      logs,
    },
  };
}

export function createBackup(storage = typeof window !== "undefined" ? window.localStorage : undefined) {

  if(!storage || typeof storage.getItem !== "function"){
    throw new Error("Storage is unavailable.");
  }
  
  const tasks = readBackupArray(storage,TASKS_STORAGE_KEY);
  const logs = readBackupArray(storage,LOGS_STORAGE_KEY);

  let goals = [];
  try {
    const rawGoals = storage?.getItem(GOALS_STORAGE_KEY);
    if (rawGoals !== null) {
      goals = JSON.parse(rawGoals);

      if(!validateGoals(goals)){
        throw new Error("Goals data contains invalid records");

      }
    }
      
  } catch(error) {
    throw new Error(
      `Cannot create Backup : ${error.message || "Goals data is corrupted"}`
    )
  }

  const migrated = migrateTaskState(tasks,logs);

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      tasks: migrated.tasks,
      goals,
      logs: migrated.logs,
    },
  };
}

export function applyBackup(storage, backup) {
  if (
    !storage ||
    typeof storage.setItem !== "function" ||
    typeof storage.getItem !== "function" ||
    typeof storage.removeItem !== "function"
  ) {
    throw new Error("Local storage is unavailable.");
  }

  const entries = [
    [TASKS_STORAGE_KEY, JSON.stringify(backup.data.tasks)],
    [LOGS_STORAGE_KEY, JSON.stringify(backup.data.logs)],
    [GOALS_STORAGE_KEY, JSON.stringify(backup.data.goals)],
  ];

  const originalValues = new Map();

  // Read all existing values before modifying storage.
  try {
    for (const [key] of entries) {
      originalValues.set(key, storage.getItem(key));
    }
  } catch {
    throw new Error("Import cancelled: unable to read existing data.");
  }

  try {
    for (const [key, value] of entries) {
      storage.setItem(key, value);
    }
  } catch (writeError) {
    const rollbackErrors = [];

    for (const [key] of entries) {
      try {
        const originalValue = originalValues.get(key);

        if (originalValue === null) {
          storage.removeItem(key);
        } else {
          storage.setItem(key, originalValue);
        }
      } catch (rollbackError) {
        rollbackErrors.push({ key, error: rollbackError });
      }
    }

    if (rollbackErrors.length > 0) {
      throw new Error(
        "Import failed, and rollback was incomplete. Some existing data may have changed."
      );
    }

    throw new Error(
      `Import failed. Existing data was restored. ${writeError.message || ""}`
    );
  }
}

export function downloadBackup(storage = typeof window !== "undefined" ? window.localStorage : undefined) {
  const backup = createBackup(storage);
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const date = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `study-sphere-backup-${date}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function importBackupFile(file, storage, replaceState) {
  if (!file) return false;

  if (typeof replaceState !== "function") {
    throw new Error("Invalid state replacement handler");
  }

  const text = await file.text();
  const imported = parseAndValidateBackup(text);

  applyBackup(storage, imported);

  replaceState(imported.data.tasks, imported.data.logs);

  window.dispatchEvent(
    new Event("study-sphere-data-updated")
  );

  return true;
}
