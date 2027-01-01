import test from "node:test";
import assert from "node:assert/strict";
import {
  formatCountdown,
  getNextTimerStateOnSubjectChange,
  getQuickRestartDuration,
} from "../src/utils/timerUtils.js";

test("changing subject while timer is running does not reset or alter active duration", () => {
  assert.deepEqual(
    getNextTimerStateOnSubjectChange({
      isRunning: true,
      currentMinutes: 42,
      subjectMinutes: 90,
    }),
    {
      shouldUpdateDuration: false,
      minutes: 42,
    }
  );
});

test("changing subject while timer is stopped loads the subject's saved timing or default", () => {
  assert.deepEqual(
    getNextTimerStateOnSubjectChange({
      isRunning: false,
      currentMinutes: 25,
      subjectMinutes: 45,
    }),
    {
      shouldUpdateDuration: true,
      minutes: 45,
    }
  );

  // Invalid subject timing falls back cleanly to default 25 min
  assert.deepEqual(
    getNextTimerStateOnSubjectChange({
      isRunning: false,
      currentMinutes: 60,
      subjectMinutes: 0,
    }),
    {
      shouldUpdateDuration: true,
      minutes: 25,
    }
  );
});

test("quick restart reuses previous session duration rather than reverting to 25 minutes", () => {
  assert.equal(getQuickRestartDuration(12, 25), 12);
  assert.equal(getQuickRestartDuration(90, 25), 90);
  assert.equal(getQuickRestartDuration(135, 25), 135);

  // Falls back safely when no valid previous session exists
  assert.equal(getQuickRestartDuration(null, 40), 40);
  assert.equal(getQuickRestartDuration(0, 0), 25);
});

test("formatCountdown displays MM:SS accurately including sessions >= 60 minutes", () => {
  assert.equal(formatCountdown(0), "00:00");
  assert.equal(formatCountdown(-5), "00:00");
  assert.equal(formatCountdown(725), "12:05");
  assert.equal(formatCountdown(90 * 60), "90:00");
  assert.equal(formatCountdown(240 * 60), "240:00");
});
