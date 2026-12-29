
import test from "node:test";
import assert from "node:assert/strict";

import {
  applyBackup,
  BACKUP_SCHEMA_VERSION,
  createBackup,
  GOALS_STORAGE_KEY,
  importBackupFile,
  parseAndValidateBackup,
} from "../src/utils/backup.js";

import {
  LOGS_STORAGE_KEY,
  TASKS_STORAGE_KEY,
} from "../src/utils/taskState.js";

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));

  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),

    setItem: (key, value) => {
      store.set(key, String(value));
    },

    removeItem: (key) => {
      store.delete(key);
    },
  };
}

function createValidBackup() {
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    data: {
      tasks: [
        {
          id: "new",
          subject: "New",
          minutes: 25,
          date: "2026-12-20",
        },
      ],
      logs: [
        {
          subject: "New",
          minutes: 25,
          date: "2026-12-20",
        },
      ],
      goals: [
        {
          id: "new",
          title: "New",
          targetDate: "2026-12-31",
          isCompleted: true,
        },
      ],
    },
  };
}

test("backup export includes schema version, tasks, goals, and productivity logs", () => {
  const storage = createMemoryStorage({
    [TASKS_STORAGE_KEY]: JSON.stringify([
      { id: "task-1", subject: "Math", minutes: 40, date: "2026-12-20" },
    ]),
    [LOGS_STORAGE_KEY]: JSON.stringify([
      { subject: "Math", minutes: 40, date: "2026-12-20" },
    ]),
    [GOALS_STORAGE_KEY]: JSON.stringify([
      {
        id: "goal-1",
        title: "Finish chapter",
        targetDate: "2026-12-31",
        isCompleted: false,
      },
    ]),
  });

  const backup = createBackup(storage);

  assert.equal(backup.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(backup.data.tasks.length, 1);
  assert.equal(backup.data.logs.length, 1);
  assert.equal(backup.data.goals.length, 1);
  assert.equal(typeof backup.exportedAt, "string");
});

test("backup export rejects corrupted goal storage", () => {
  const storage = createMemoryStorage({
    [TASKS_STORAGE_KEY]: JSON.stringify([]),
    [LOGS_STORAGE_KEY]: JSON.stringify([]),
    [GOALS_STORAGE_KEY]: "{broken JSON",
  });

  assert.throws(
    () => createBackup(storage),
    /Cannot create Backup/i
  );
});

test("backup export rejects invalid goal records", () => {
  const storage = createMemoryStorage({
    [TASKS_STORAGE_KEY]: JSON.stringify([]),
    [LOGS_STORAGE_KEY]: JSON.stringify([]),
    [GOALS_STORAGE_KEY]: JSON.stringify([
      {
        title: "Finish chapter",
        targetDate: "2026-02-30",
        isCompleted: false,
      },
    ]),
  });

  assert.throws(
    () => createBackup(storage),
    /invalid/i
  );
});

test("backup parser rejects malformed JSON and unsupported schema versions", () => {
  assert.throws(
    () => parseAndValidateBackup("{broken"),
    /valid JSON/
  );

  assert.throws(
    () =>
      parseAndValidateBackup(
        JSON.stringify({
          schemaVersion: 999,
          data: { tasks: [], goals: [], logs: [] },
        })
      ),
    /Unsupported/
  );
});

test("backup parser rejects malformed data and validates all imported records", () => {
  assert.throws(
    () =>
      parseAndValidateBackup(
        JSON.stringify({
          schemaVersion: BACKUP_SCHEMA_VERSION,
          data: {
            tasks: "not-an-array",
            goals: [],
            logs: [],
          },
        })
      ),
    /invalid/i
  );

  assert.throws(
    () =>
      parseAndValidateBackup(
        JSON.stringify({
          schemaVersion: BACKUP_SCHEMA_VERSION,
          data: {
            tasks: [
              {
                subject: "Math",
                minutes: -1,
                date: "2026-12-20",
              },
            ],
            goals: [],
            logs: [],
          },
        })
      ),
    /invalid/i
  );

  assert.throws(
    () =>
      parseAndValidateBackup(
        JSON.stringify({
          schemaVersion: BACKUP_SCHEMA_VERSION,
          data: {
            tasks: [],
            goals: [
              {
                title: "Goal",
                targetDate: "",
                isCompleted: false,
              },
            ],
            logs: [],
          },
        })
      ),
    /invalid/i
  );
});

test("backup parser rejects impossible calendar dates", () => {
  const backup = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    data: {
      tasks: [
        {
          subject: "Math",
          minutes: 30,
          date: "2026-02-30",
        },
      ],
      goals: [],
      logs: [],
    },
  };

  assert.throws(
    () => parseAndValidateBackup(JSON.stringify(backup)),
    /invalid/i
  );
});

test("backup parser rejects invalid log dates", () => {
  const backup = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    data: {
      tasks: [],
      goals: [],
      logs: [
        {
          subject: "Math",
          minutes: 30,
          date: "2026-13-20",
        },
      ],
    },
  };

  assert.throws(
    () => parseAndValidateBackup(JSON.stringify(backup)),
    /invalid/i
  );
});

test("valid backup replaces all three storage areas", () => {
  const storage = createMemoryStorage({
    [TASKS_STORAGE_KEY]: JSON.stringify([
      { id: "old", subject: "Old", minutes: 10, date: "2026-12-01" },
    ]),
    [LOGS_STORAGE_KEY]: JSON.stringify([
      { subject: "Old", minutes: 10, date: "2026-12-01" },
    ]),
    [GOALS_STORAGE_KEY]: JSON.stringify([
      {
        id: "old",
        title: "Old",
        targetDate: "2026-12-01",
        isCompleted: false,
      },
    ]),
  });

  const backup = parseAndValidateBackup(
    JSON.stringify(createValidBackup())
  );

  applyBackup(storage, backup);

  assert.deepEqual(
    JSON.parse(storage.getItem(TASKS_STORAGE_KEY)),
    backup.data.tasks
  );

  assert.deepEqual(
    JSON.parse(storage.getItem(LOGS_STORAGE_KEY)),
    backup.data.logs
  );

  assert.deepEqual(
    JSON.parse(storage.getItem(GOALS_STORAGE_KEY)),
    backup.data.goals
  );
});

test("failed storage writes successfully roll back existing backup data", () => {
  const storage = createMemoryStorage({
    [TASKS_STORAGE_KEY]: JSON.stringify([
      { id: "old", subject: "Old", minutes: 10, date: "2026-12-01" },
    ]),
    [LOGS_STORAGE_KEY]: JSON.stringify([
      { subject: "Old", minutes: 10, date: "2026-12-01" },
    ]),
    [GOALS_STORAGE_KEY]: JSON.stringify([
      {
        id: "old",
        title: "Old",
        targetDate: "2026-12-01",
        isCompleted: false,
      },
    ]),
  });

  const originalTasks = storage.getItem(TASKS_STORAGE_KEY);
  const originalLogs = storage.getItem(LOGS_STORAGE_KEY);
  const originalGoals = storage.getItem(GOALS_STORAGE_KEY);

  const backup = createValidBackup();

  const realSetItem = storage.setItem;
  let writes = 0;

  storage.setItem = (key, value) => {
    writes += 1;

    if (writes === 2) {
      throw new Error("quota");
    }

    realSetItem(key, value);
  };

  assert.throws(
    () => applyBackup(storage, backup),
    /restored/i
  );

  assert.equal(storage.getItem(TASKS_STORAGE_KEY), originalTasks);
  assert.equal(storage.getItem(LOGS_STORAGE_KEY), originalLogs);
  assert.equal(storage.getItem(GOALS_STORAGE_KEY), originalGoals);
});

test("failed rollback reports that existing data may have changed", () => {
  const storage = createMemoryStorage({
    [TASKS_STORAGE_KEY]: JSON.stringify([
      { id: "old", subject: "Old", minutes: 10, date: "2026-12-01" },
    ]),
    [LOGS_STORAGE_KEY]: JSON.stringify([]),
    [GOALS_STORAGE_KEY]: JSON.stringify([]),
  });

  const realSetItem = storage.setItem;
  let writes = 0;

  storage.setItem = (key, value) => {
    writes += 1;

    // Fail the second import write and the first rollback write.
    if (writes === 2 || writes === 3) {
      throw new Error("Storage write failed");
    }

    realSetItem(key, value);
  };

  const backup = createValidBackup();

  assert.throws(
    () => applyBackup(storage, backup),
    /rollback was incomplete/i
  );
});

test("importBackupFile propagates malformed JSON errors", async () => {
  const file = {
    text: async () => "{broken JSON",
  };

  const storage = createMemoryStorage();

  await assert.rejects(
    () => importBackupFile(file, storage, () => {}),
    /valid JSON/i
  );
});
