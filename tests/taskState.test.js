import test from "node:test";
import assert from "node:assert/strict";
import {
  LOGS_STORAGE_KEY,
  TASKS_STORAGE_KEY,
  createLogEntry,
  inspectInitialTaskState,
  loadInitialTaskState,
  migrateTaskState,
  readStoredArray,
  tasksReducer,
  writeStoredArray,
} from "../src/utils/taskState.js";

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
  };
}

test("storage keys match existing StudySphere contract", () => {
  assert.equal(TASKS_STORAGE_KEY, "planner_tasks");
  assert.equal(LOGS_STORAGE_KEY, "task_logs");
});

test("readStoredArray preserves legacy records and handles corrupt/non-array data", () => {
  const legacyTasks = [{ subject: "DSA", minutes: 30, date: "2026-12-18" }];
  const storage = createMemoryStorage({
    planner_tasks: JSON.stringify(legacyTasks),
    task_logs: "{broken json",
    other_key: JSON.stringify({ notAnArray: true }),
  });

  assert.deepEqual(readStoredArray(storage, TASKS_STORAGE_KEY), legacyTasks);
  assert.deepEqual(readStoredArray(storage, LOGS_STORAGE_KEY), []);
  assert.deepEqual(readStoredArray(storage, "other_key"), []);
  assert.deepEqual(readStoredArray(storage, "missing"), []);
});

test("loadInitialTaskState and writeStoredArray round-trip existing migrated data", () => {
  const storage = createMemoryStorage();
  const tasks = [{ id: "t-1", subject: "DBMS", minutes: 45, date: "2026-12-18" }];
  const logs = [{ subject: "OS", minutes: 25, date: "2026-12-17" }];

  writeStoredArray(storage, TASKS_STORAGE_KEY, tasks);
  writeStoredArray(storage, LOGS_STORAGE_KEY, logs);

  const meta = inspectInitialTaskState(storage);
  assert.deepEqual(meta.state, { tasks, logs });
  assert.equal(meta.shouldPersistTasks, false);
  assert.equal(meta.shouldPersistLogs, false);
  assert.deepEqual(loadInitialTaskState(storage), { tasks, logs });
});

test("ADD_TASK trims subject, coerces minutes, assigns id, and normalizes local date", () => {
  const now = new Date(2026, 11, 18, 23, 30, 0);
  const initial = { tasks: [], logs: [] };
  const next = tasksReducer(initial, {
    type: "ADD_TASK",
    payload: {
      task: { subject: "  Machine Learning  ", minutes: "60" },
      now,
    },
  });

  assert.equal(next.tasks.length, 1);
  assert.equal(next.tasks[0].subject, "Machine Learning");
  assert.equal(next.tasks[0].minutes, 60);
  assert.equal(next.tasks[0].date, "2026-12-18");
  assert.ok(next.tasks[0].id);
  assert.equal(next.logs.length, 0);
});

test("MARK_DONE records actual completion date separately from scheduled date", () => {
  const scheduledTask = {
    id: "task-123",
    subject: "Algorithms",
    minutes: 50,
    date: "2026-12-15",
  };
  const completedAt = new Date(2026, 11, 18, 22, 30, 0);
  const initial = { tasks: [scheduledTask], logs: [] };

  const next = tasksReducer(initial, {
    type: "MARK_DONE",
    payload: { taskId: "task-123", index: 0, expectedTask: scheduledTask, now: completedAt },
  });

  assert.equal(next.tasks.length, 0);
  assert.deepEqual(next.logs, [
    {
      taskId: "task-123",
      subject: "Algorithms",
      minutes: 50,
      date: "2026-12-18",
      scheduledDate: "2026-12-15",
    },
  ]);
});

test("MARK_DONE omits scheduledDate when a task has no valid scheduled date", () => {
  const undatedTask = { id: "t-undated", subject: "Reading", minutes: 20 };
  const completedAt = new Date(2026, 11, 18, 9, 0, 0);

  const next = tasksReducer(
    { tasks: [undatedTask], logs: [] },
    { type: "MARK_DONE", payload: { taskId: "t-undated", now: completedAt } }
  );

  assert.deepEqual(next.logs, [
    {
      taskId: "t-undated",
      subject: "Reading",
      minutes: 20,
      date: "2026-12-18",
    },
  ]);
  assert.equal("scheduledDate" in next.logs[0], false);
});

test("MARK_DONE removes task and ignores repeated completion actions", () => {
  const completedAt = new Date(2026, 11, 18, 15, 0, 0);
  const firstTask = { id: "a1", subject: "Algorithms", minutes: 50, date: "2026-12-18" };
  const secondTask = { id: "a2", subject: "Math", minutes: 25, date: "2026-12-18" };
  const initial = { tasks: [firstTask, secondTask], logs: [] };

  const afterFirst = tasksReducer(initial, {
    type: "MARK_DONE",
    payload: { index: 0, expectedTask: firstTask, now: completedAt },
  });

  assert.equal(afterFirst.tasks.length, 1);
  assert.equal(afterFirst.tasks[0], secondTask);
  assert.equal(afterFirst.logs.length, 1);
  assert.deepEqual(afterFirst.logs[0], {
    taskId: "a1",
    subject: "Algorithms",
    minutes: 50,
    date: "2026-12-18",
    scheduledDate: "2026-12-18",
  });

  // Repeated completion with the same reference or ID must be a no-op
  const afterDuplicateRef = tasksReducer(afterFirst, {
    type: "MARK_DONE",
    payload: { index: 0, expectedTask: firstTask, now: completedAt },
  });
  const afterDuplicateId = tasksReducer(afterFirst, {
    type: "MARK_DONE",
    payload: { taskId: "a1", now: completedAt },
  });

  assert.equal(afterDuplicateRef, afterFirst);
  assert.equal(afterDuplicateId, afterFirst);
  assert.equal(afterDuplicateId.tasks.length, 1);
  assert.equal(afterDuplicateId.logs.length, 1);
});

test("MARK_DONE blocks recreated task objects with the same ID even if present in tasks", () => {
  const completedAt = new Date(2026, 11, 18, 18, 0, 0);
  const originalTask = { id: "dup-id", subject: "Networks", minutes: 40, date: "2026-12-15" };
  const afterFirst = tasksReducer(
    { tasks: [originalTask], logs: [] },
    { type: "MARK_DONE", payload: { taskId: "dup-id", expectedTask: originalTask, now: completedAt } }
  );

  assert.equal(afterFirst.tasks.length, 0);
  assert.equal(afterFirst.logs.length, 1);

  // Recreated clone with identical ID re-injected into tasks (e.g., stale tab sync)
  const recreatedClone = { ...originalTask };
  const stateWithClone = {
    tasks: [recreatedClone],
    logs: afterFirst.logs,
  };

  const afterCloneAttempt = tasksReducer(stateWithClone, {
    type: "MARK_DONE",
    payload: { index: 0, expectedTask: recreatedClone, now: completedAt },
  });

  assert.equal(afterCloneAttempt, stateWithClone);
  assert.equal(afterCloneAttempt.logs.length, 1);
});

test("MARK_DONE allows completing tasks after reloading from localStorage and blocks re-completion", () => {
  const storage = createMemoryStorage();
  const createdAt = new Date(2026, 11, 15, 10, 0, 0);
  const completedAt = new Date(2026, 11, 18, 11, 0, 0);

  // Persist an incomplete legacy task (no id)
  writeStoredArray(storage, TASKS_STORAGE_KEY, [
    { subject: "OS", minutes: 35, date: "2026-12-15" },
  ]);
  writeStoredArray(storage, LOGS_STORAGE_KEY, []);

  // Reload #1: task should load with a stable id and remain completable
  const reloaded1 = loadInitialTaskState(storage, createdAt);
  assert.equal(reloaded1.tasks.length, 1);
  const reloadedTask = reloaded1.tasks[0];
  assert.ok(reloadedTask.id);

  const afterComplete = tasksReducer(reloaded1, {
    type: "MARK_DONE",
    payload: { taskId: reloadedTask.id, index: 0, expectedTask: reloadedTask, now: completedAt },
  });
  assert.equal(afterComplete.tasks.length, 0);
  assert.equal(afterComplete.logs.length, 1);
  assert.equal(afterComplete.logs[0].date, "2026-12-18");
  assert.equal(afterComplete.logs[0].scheduledDate, "2026-12-15");

  writeStoredArray(storage, TASKS_STORAGE_KEY, afterComplete.tasks);
  writeStoredArray(storage, LOGS_STORAGE_KEY, afterComplete.logs);

  // Reload #2: re-dispatching completion for the already-completed task ID must be a no-op
  const reloaded2 = loadInitialTaskState(storage, completedAt);
  const afterReplay = tasksReducer(reloaded2, {
    type: "MARK_DONE",
    payload: { taskId: reloadedTask.id, expectedTask: { ...reloadedTask }, now: completedAt },
  });
  assert.equal(afterReplay, reloaded2);
  assert.equal(afterReplay.logs.length, 1);
});

test("MARK_DONE allows completing two distinct tasks with identical fields sequentially", () => {
  const taskA = { subject: "DSA", minutes: 25, date: "2026-12-18" };
  const taskB = { subject: "DSA", minutes: 25, date: "2026-12-18" };
  const initial = { tasks: [taskA, taskB], logs: [] };

  const step1 = tasksReducer(initial, {
    type: "MARK_DONE",
    payload: { index: 0, expectedTask: taskA },
  });
  assert.equal(step1.tasks.length, 1);
  assert.equal(step1.logs.length, 1);

  const step2 = tasksReducer(step1, {
    type: "MARK_DONE",
    payload: { index: 0, expectedTask: taskB },
  });
  assert.equal(step2.tasks.length, 0);
  assert.equal(step2.logs.length, 2);
});

test("REMOVE_TASK and MARK_DONE resolve by ID when index shifts and ignore invalid requests", () => {
  const task = { id: "t1", subject: "Physics", minutes: 30, date: "2026-12-18" };
  const state = { tasks: [task], logs: [] };

  assert.equal(
    tasksReducer(state, { type: "REMOVE_TASK", payload: { index: -1 } }),
    state
  );
  assert.equal(
    tasksReducer(state, { type: "REMOVE_TASK", payload: { index: 5 } }),
    state
  );
  assert.equal(
    tasksReducer(state, {
      type: "REMOVE_TASK",
      payload: { index: 0, expectedTask: { id: "t-other" } },
    }),
    state
  );
  assert.equal(
    tasksReducer(state, { type: "MARK_DONE", payload: { index: 2 } }),
    state
  );

  // Stale index (3) with valid taskId still finds and completes the right task
  const completed = tasksReducer(state, {
    type: "MARK_DONE",
    payload: { taskId: "t1", index: 3, expectedTask: { ...task }, now: new Date(2026, 11, 18) },
  });
  assert.equal(completed.tasks.length, 0);
  assert.equal(completed.logs.length, 1);
});

test("migration loads legacy tasks and logs safely, handling missing optional fields and preserving extras", () => {
  const now = new Date(2026, 11, 18, 12, 0, 0);
  const localMorning = new Date(2026, 11, 15, 0, 15, 0);
  const storage = createMemoryStorage({
    planner_tasks: JSON.stringify([
      { subject: "  DSA  ", minutes: "45", date: localMorning.toISOString(), notes: "trees" },
      { subject: "Missing Optionals" },
      { subject: "DSA", minutes: 25, date: "2026-12-16" },
      { subject: "DSA", minutes: 25, date: "2026-12-16" },
      null,
      "corrupt-entry",
    ]),
    task_logs: JSON.stringify([
      { subject: "  DBMS  ", minutes: "30", date: localMorning.toISOString() },
      { subject: "Undated Legacy", minutes: 20 },
      { subject: "", minutes: -5, date: "2026-12-14" },
      { subject: "Unparseable Date", minutes: 15, date: "not-a-date" },
      42,
      [],
    ]),
  });

  const meta = inspectInitialTaskState(storage, now);
  assert.equal(meta.tasksStatus, "ok");
  assert.equal(meta.logsStatus, "ok");
  assert.equal(meta.shouldPersistTasks, true);
  assert.equal(meta.shouldPersistLogs, true);

  assert.equal(meta.state.tasks.length, 4);
  assert.equal(meta.state.tasks[0].subject, "DSA");
  assert.equal(meta.state.tasks[0].minutes, 45);
  assert.equal(meta.state.tasks[0].date, "2026-12-15");
  assert.equal(meta.state.tasks[0].notes, "trees");
  assert.ok(meta.state.tasks[0].id);

  assert.equal(meta.state.tasks[1].subject, "Missing Optionals");
  assert.equal(meta.state.tasks[1].minutes, 0);
  assert.equal(meta.state.tasks[1].date, "2026-12-18");
  assert.ok(meta.state.tasks[1].id);

  // Two identical legacy tasks receive distinct IDs
  assert.notEqual(meta.state.tasks[2].id, meta.state.tasks[3].id);

  assert.equal(meta.state.logs.length, 4);
  assert.deepEqual(meta.state.logs[0], {
    subject: "DBMS",
    minutes: 30,
    date: "2026-12-15",
  });
  // Undated legacy log is preserved without fabricating a fake date
  assert.deepEqual(meta.state.logs[1], {
    subject: "Undated Legacy",
    minutes: 20,
  });
  assert.deepEqual(meta.state.logs[2], {
    subject: "Other",
    minutes: 0,
    date: "2026-12-14",
  });
  // Unparseable date string is preserved rather than clobbered
  assert.deepEqual(meta.state.logs[3], {
    subject: "Unparseable Date",
    minutes: 15,
    date: "not-a-date",
  });
});

test("migration does not flag corrupt, invalid, or missing storage for overwrite", () => {
  const storage = createMemoryStorage({
    planner_tasks: "{not valid json",
    task_logs: JSON.stringify({ notAnArray: true }),
  });

  const meta = inspectInitialTaskState(storage);
  assert.equal(meta.tasksStatus, "corrupt");
  assert.equal(meta.logsStatus, "invalid");
  assert.equal(meta.shouldPersistTasks, false);
  assert.equal(meta.shouldPersistLogs, false);
  assert.deepEqual(meta.state, { tasks: [], logs: [] });
  assert.equal(storage.getItem(TASKS_STORAGE_KEY), "{not valid json");
  assert.equal(storage.getItem(LOGS_STORAGE_KEY), JSON.stringify({ notAnArray: true }));

  const emptyMeta = inspectInitialTaskState(createMemoryStorage());
  assert.equal(emptyMeta.tasksStatus, "missing");
  assert.equal(emptyMeta.logsStatus, "missing");
  assert.equal(emptyMeta.shouldPersistTasks, false);
  assert.equal(emptyMeta.shouldPersistLogs, false);
});

test("migration is idempotent across repeated runs", () => {
  const now = new Date(2026, 11, 18, 12, 0, 0);
  const rawTasks = [
    { subject: "DSA", minutes: 30, date: "2026-12-15" },
    { subject: "DSA", minutes: 30, date: "2026-12-15" },
  ];
  const rawLogs = [
    { subject: "Math", minutes: 40, date: "2026-12-14" },
  ];
  const storage = createMemoryStorage({
    planner_tasks: JSON.stringify(rawTasks),
    task_logs: JSON.stringify(rawLogs),
  });

  // Calling loadInitialTaskState twice on raw un-persisted storage yields identical IDs
  const load1 = loadInitialTaskState(storage, now);
  const load2 = loadInitialTaskState(storage, now);
  assert.deepEqual(load2, load1);

  // Calling migrateTaskState on already-migrated state reports no further changes
  const remigrated = migrateTaskState(load1.tasks, load1.logs, now);
  assert.equal(remigrated.tasksChanged, false);
  assert.equal(remigrated.logsChanged, false);
  assert.deepEqual(remigrated.tasks, load1.tasks);
  assert.deepEqual(remigrated.logs, load1.logs);
});

test("migration deduplicates duplicate IDs inside persisted tasks", () => {
  const result = migrateTaskState(
    [
      { id: "same-id", subject: "DSA", minutes: 30, date: "2026-12-15" },
      { id: "same-id", subject: "DBMS", minutes: 45, date: "2026-12-16" },
    ],
    []
  );

  assert.equal(result.tasksChanged, true);
  assert.equal(result.tasks[0].id, "same-id");
  assert.notEqual(result.tasks[1].id, "same-id");
});

test("createLogEntry defaults missing date to local date and sanitizes invalid values", () => {
  const now = new Date(2026, 11, 18, 0, 10, 0);
  assert.deepEqual(createLogEntry({ subject: "  ", minutes: -10 }, now), {
    subject: "Other",
    minutes: 0,
    date: "2026-12-18",
  });
});

test("LOG_SESSION appends a single normalized log entry without modifying tasks", () => {
  const now = new Date(2026, 11, 18, 22, 0, 0);
  const task = { id: "t1", subject: "DSA", minutes: 25, date: "2026-12-18" };
  const initial = { tasks: [task], logs: [] };

  const next = tasksReducer(initial, {
    type: "LOG_SESSION",
    payload: { subject: "ML", minutes: 45, now },
  });

  assert.equal(next.tasks, initial.tasks);
  assert.deepEqual(next.logs, [{ subject: "ML", minutes: 45, date: "2026-12-18" }]);
});
