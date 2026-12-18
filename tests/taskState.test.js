import test from "node:test";
import assert from "node:assert/strict";
import {
  LOGS_STORAGE_KEY,
  TASKS_STORAGE_KEY,
  createLogEntry,
  loadInitialTaskState,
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

test("loadInitialTaskState and writeStoredArray round-trip existing data", () => {
  const storage = createMemoryStorage();
  const tasks = [{ subject: "DBMS", minutes: 45, date: "2026-12-18" }];
  const logs = [{ subject: "OS", minutes: 25, date: "2026-12-17" }];

  writeStoredArray(storage, TASKS_STORAGE_KEY, tasks);
  writeStoredArray(storage, LOGS_STORAGE_KEY, logs);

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

test("MARK_DONE removes task and creates exactly one log entry", () => {
  const legacyTask = { subject: "Algorithms", minutes: 50, date: "2026-12-18" };
  const secondTask = { subject: "Math", minutes: 25, date: "2026-12-18" };
  const initial = { tasks: [legacyTask, secondTask], logs: [] };

  const afterFirst = tasksReducer(initial, {
    type: "MARK_DONE",
    payload: { index: 0, expectedTask: legacyTask },
  });

  assert.equal(afterFirst.tasks.length, 1);
  assert.equal(afterFirst.tasks[0], secondTask);
  assert.equal(afterFirst.logs.length, 1);
  assert.deepEqual(afterFirst.logs[0], {
    subject: "Algorithms",
    minutes: 50,
    date: "2026-12-18",
  });

  // Simulated rapid double-dispatch with the already-completed task reference
  const afterDuplicate = tasksReducer(afterFirst, {
    type: "MARK_DONE",
    payload: { index: 0, expectedTask: legacyTask },
  });

  assert.equal(afterDuplicate, afterFirst);
  assert.equal(afterDuplicate.tasks.length, 1);
  assert.equal(afterDuplicate.logs.length, 1);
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

test("REMOVE_TASK and MARK_DONE safely ignore out-of-bounds or mismatched tasks", () => {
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
  const task = { subject: "DSA", minutes: 25, date: "2026-12-18" };
  const initial = { tasks: [task], logs: [] };

  const next = tasksReducer(initial, {
    type: "LOG_SESSION",
    payload: { subject: "ML", minutes: 45, now },
  });

  assert.equal(next.tasks, initial.tasks);
  assert.deepEqual(next.logs, [{ subject: "ML", minutes: 45, date: "2026-12-18" }]);
});
