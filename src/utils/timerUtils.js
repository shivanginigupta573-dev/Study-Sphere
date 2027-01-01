import {
  DEFAULT_STUDY_MINUTES,
  validateStudyMinutes,
} from "./subjectUtils.js";

/**
 * Decides whether switching subjects should update the active timer duration.
 * When the timer is running, the active countdown must NOT be reset or modified.
 */
export function getNextTimerStateOnSubjectChange({
  isRunning,
  currentMinutes,
  subjectMinutes,
}) {
  if (isRunning) {
    return {
      shouldUpdateDuration: false,
      minutes: currentMinutes,
    };
  }

  const validation = validateStudyMinutes(subjectMinutes);
  return {
    shouldUpdateDuration: true,
    minutes: validation.valid ? validation.value : DEFAULT_STUDY_MINUTES,
  };
}

/**
 * Resolves the duration used by Quick Restart after a session finishes or is stopped.
 * Always preserves the previous session's duration instead of reverting to 25 minutes.
 */
export function getQuickRestartDuration(
  lastSessionMinutes,
  fallbackMinutes = DEFAULT_STUDY_MINUTES
) {
  const lastValidation = validateStudyMinutes(lastSessionMinutes);
  if (lastValidation.valid) {
    return lastValidation.value;
  }

  const fallbackValidation = validateStudyMinutes(fallbackMinutes);
  return fallbackValidation.valid
    ? fallbackValidation.value
    : DEFAULT_STUDY_MINUTES;
}

/**
 * Formats remaining countdown seconds as MM:SS (preserving total minutes for >= 60 min).
 */
export function formatCountdown(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
