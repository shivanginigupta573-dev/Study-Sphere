import test from "node:test";
import assert from "node:assert/strict";
import { isValidTaskId, tasksReducer } from "../src/utils/taskState.js";

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

test("isValidTaskId accepts non-empty strings and finite numbers", () => {
  for (const id of ["a", "task-1", " padded ", 0, 1, -5, 1.5]) {
    assert.equal(isValidTaskId(id), true, `expected ${JSON.stringify(id)} to be valid`);
  }
});

test("isValidTaskId rejects empty, blank, non-finite and non-primitive ids", () => {
  const invalid = ["", "   ", NaN, Infinity, -Infinity, null, undefined, true, {}, [], () => {}];
  for (const id of invalid) {
    assert.equal(isValidTaskId(id), false, `expected ${String(id)} to be invalid`);
  }
});

test("tasksReducer returns the same state for unknown or missing actions", () => {
  const state = { tasks: [{ id: "t1", subject: "DSA", minutes: 30, date: "2026-12-18" }], logs: [] };

  assert.equal(tasksReducer(state, { type: "NOT_A_REAL_ACTION" }), state);
  assert.equal(tasksReducer(state, {}), state);
  assert.equal(tasksReducer(state, undefined), state);
  assert.equal(tasksReducer(state, null), state);
});

test("ADD_TASK on undefined or malformed state starts from empty arrays", () => {
  const payload = { task: { id: "t1", subject: "Math", minutes: 20, date: "2026-12-18" } };

  for (const badState of [undefined, null, {}, { tasks: "nope", logs: 5 }]) {
    const next = tasksReducer(badState, { type: "ADD_TASK", payload });
    assert.equal(next.tasks.length, 1);
    assert.equal(next.tasks[0].id, "t1");
    assert.deepEqual(next.logs, []);
  }
});

test("ADD_TASK with a missing or non-object task still produces a safe task", () => {
  for (const payload of [undefined, {}, { task: null }, { task: "oops" }, { task: [] }]) {
    const next = tasksReducer({ tasks: [], logs: [] }, { type: "ADD_TASK", payload });
    assert.equal(next.tasks.length, 1);
    assert.equal(next.tasks[0].subject, "");
    assert.equal(next.tasks[0].minutes, 0);
    assert.equal(isValidTaskId(next.tasks[0].id), true);
  }
});

test("ADD_TASK does not mutate the previous state", () => {
  const state = deepFreeze({
    tasks: [{ id: "t1", subject: "DSA", minutes: 30, date: "2026-12-18" }],
    logs: [],
  });

  const next = tasksReducer(state, {
    type: "ADD_TASK",
    payload: { task: { id: "t2", subject: "OS", minutes: 15, date: "2026-12-19" } },
  });

  assert.equal(state.tasks.length, 1);
  assert.equal(next.tasks.length, 2);
  assert.notEqual(next.tasks, state.tasks);
});

test("REMOVE_TASK removes only the matching task and leaves logs untouched", () => {
  const logs = [{ subject: "DSA", minutes: 30, date: "2026-12-17" }];
  const state = {
    tasks: [
      { id: "t1", subject: "DSA", minutes: 30, date: "2026-12-18" },
      { id: "t2", subject: "OS", minutes: 15, date: "2026-12-18" },
    ],
    logs,
  };

  const next = tasksReducer(state, { type: "REMOVE_TASK", payload: { taskId: "t1" } });

  assert.deepEqual(next.tasks.map((t) => t.id), ["t2"]);
  assert.equal(next.logs, logs);
});

test("REMOVE_TASK supports numeric ids, including 0", () => {
  const state = {
    tasks: [
      { id: 0, subject: "A", minutes: 5, date: "2026-12-18" },
      { id: 1, subject: "B", minutes: 5, date: "2026-12-18" },
    ],
    logs: [],
  };

  const next = tasksReducer(state, { type: "REMOVE_TASK", payload: { taskId: 0 } });
  assert.deepEqual(next.tasks.map((t) => t.id), [1]);
});

test("REMOVE_TASK with an unknown id, bad index or empty payload changes nothing", () => {
  const state = {
    tasks: [{ id: "t1", subject: "DSA", minutes: 30, date: "2026-12-18" }],
    logs: [],
  };

  assert.equal(tasksReducer(state, { type: "REMOVE_TASK", payload: { taskId: "missing" } }), state);
  assert.equal(tasksReducer(state, { type: "REMOVE_TASK", payload: { index: 5 } }), state);
  assert.equal(tasksReducer(state, { type: "REMOVE_TASK", payload: { index: -1 } }), state);
  assert.equal(tasksReducer(state, { type: "REMOVE_TASK", payload: {} }), state);
  assert.equal(tasksReducer(state, { type: "REMOVE_TASK" }), state);
});
