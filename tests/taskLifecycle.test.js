import test from "node:test";
import assert from "node:assert/strict";
import { tasksReducer } from "../src/utils/taskState.js";
import { thisWeekStats } from "../src/utils/calcStats.js";

const NOW = new Date(2026, 11, 18, 12, 0, 0);

function addAndComplete() {
  const added = tasksReducer(
    { tasks: [], logs: [] },
    {
      type: "ADD_TASK",
      payload: { task: { id: "t1", subject: "DSA", minutes: 30, date: "2026-12-01" }, now: NOW },
    }
  );
  return tasksReducer(added, { type: "MARK_DONE", payload: { taskId: "t1", now: NOW } });
}

test("a completed task counts in this week's stats on its completion date", () => {
  const stats = thisWeekStats(addAndComplete().logs, NOW);
  assert.equal(stats.totalMinutes, 30);
  assert.equal(stats.completedSessions, 1);
});

test("removing an already completed task keeps its log", () => {
  const done = addAndComplete();
  const next = tasksReducer(done, { type: "REMOVE_TASK", payload: { taskId: "t1" } });
  assert.equal(next, done);
  assert.equal(next.logs.length, 1);
});

test("LOG_SESSION sanitizes invalid input", () => {
  const next = tasksReducer(
    { tasks: [], logs: [] },
    { type: "LOG_SESSION", payload: { subject: "  ", minutes: -5, date: "garbage", now: NOW } }
  );
  assert.deepEqual(next.logs, [{ subject: "Other", minutes: 0, date: "2026-12-18" }]);
});
