import React, { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Play, Pause, RotateCcw, ChevronDown, RefreshCw } from "lucide-react";
import DurationControls from "./DurationControls";
import { formatStudyDuration } from "../utils/calcStats";
import {
  DEFAULT_STUDY_MINUTES,
  STARTER_TIMER_SUBJECTS,
  applyManualHoursMinutesEdit,
  applyPresetToDurationState,
  createDurationState,
  getSubjectKey,
  parseHoursMinutes,
  splitMinutesToHoursMinutes,
} from "../utils/subjectUtils";
import {
  formatCountdown,
  getNextTimerStateOnSubjectChange,
  getQuickRestartDuration,
} from "../utils/timerUtils";

const TICK_MS = 250;

/**
 * Props:
 * - onComplete(sessionMinutes, subject)
 * - defaultMinutes
 * - defaultSubject
 * - subjects
 * - getTimingForSubject(subject)
 * - onSaveSubjectTiming(subject, minutes)
 */
export default function TimerWidget({
  onComplete,
  defaultMinutes = DEFAULT_STUDY_MINUTES,
  defaultSubject = "General",
  subjects = STARTER_TIMER_SUBJECTS,
  getTimingForSubject,
  hasCustomTimingForSubject,
  onSaveSubjectTiming,
}) {
  const initialDuration = createDurationState(defaultMinutes);

  const [subject, setSubject] = useState(defaultSubject);
  const [selectedPreset, setSelectedPreset] = useState(
    initialDuration.selectedPreset
  );
  const [hours, setHours] = useState(initialDuration.hours);
  const [minutesInput, setMinutesInput] = useState(initialDuration.minutes);
  const [rememberForSubject, setRememberForSubject] = useState(false);
  const [durationError, setDurationError] = useState("");
  const [seconds, setSeconds] = useState(initialDuration.totalMinutes * 60);
  const [running, setRunning] = useState(false);
  const [lastSessionMinutes, setLastSessionMinutes] = useState(null);
  const [canQuickRestart, setCanQuickRestart] = useState(false);

  const intervalRef = useRef(null);
  const endTimeRef = useRef(null);
  const secondsRef = useRef(initialDuration.totalMinutes * 60);
  const minutesRef = useRef(initialDuration.totalMinutes);
  const subjectRef = useRef(defaultSubject);
  const onCompleteRef = useRef(onComplete);
  const completedRef = useRef(false);
  const hasStartedRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const setRemaining = useCallback((value) => {
    secondsRef.current = value;
    setSeconds(value);
  }, []);

  const clearTick = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const stopTimer = useCallback(() => {
    clearTick();
    endTimeRef.current = null;
    completedRef.current = false;
    setRunning(false);
  }, [clearTick]);

  const syncDurationControls = useCallback((totalMinutes) => {
    const next = createDurationState(totalMinutes);
    setSelectedPreset(next.selectedPreset);
    setHours(next.hours);
    setMinutesInput(next.minutes);
    setDurationError("");
  }, []);

  const applyDurationMinutes = useCallback(
    (nextMinutes) => {
      stopTimer();
      minutesRef.current = nextMinutes;
      setRemaining(nextMinutes * 60);
    },
    [stopTimer, setRemaining]
  );

  const completeSession = useCallback(() => {
    const sessionMinutes = minutesRef.current;
    const sessionSubject = subjectRef.current;

    clearTick();
    endTimeRef.current = null;
    setRemaining(0);

    if (!completedRef.current) {
      completedRef.current = true;

      const audio = new Audio("/sounds/complete.mp3");
      audio.play().catch(() => {});

      onCompleteRef.current(sessionMinutes, sessionSubject);
    }

    hasStartedRef.current = false;
    setLastSessionMinutes(sessionMinutes);
    setCanQuickRestart(true);
    setRunning(false);
    setRemaining(sessionMinutes * 60);
  }, [clearTick, setRemaining]);

  useEffect(() => {
    if (!running) {
      return undefined;
    }

    if (endTimeRef.current === null) {
      endTimeRef.current = Date.now() + secondsRef.current * 1000;
    }

    const tick = () => {
      if (endTimeRef.current === null) {
        return;
      }

      const remainingMs = endTimeRef.current - Date.now();

      if (remainingMs <= 0) {
        completeSession();
        return;
      }

      setRemaining(Math.ceil(remainingMs / 1000));
    };

    clearTick();
    intervalRef.current = setInterval(tick, TICK_MS);
    tick();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        tick();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearTick();
    };
  }, [running, clearTick, setRemaining, completeSession]);

  function handleSubjectChange(e) {
    const nextSubject = e.target.value;
    subjectRef.current = nextSubject;
    setSubject(nextSubject);

    if (typeof getTimingForSubject !== "function") {
      return;
    }

    const decision = getNextTimerStateOnSubjectChange({
      isRunning: running,
      currentMinutes: minutesRef.current,
      subjectMinutes: getTimingForSubject(nextSubject),
    });

    // Changing subjects while running must NOT alter or reset the active countdown.
    if (!decision.shouldUpdateDuration) {
      return;
    }

    syncDurationControls(decision.minutes);
    applyDurationMinutes(decision.minutes);
    setCanQuickRestart(false);
  }

  function handlePresetSelect(preset) {
    const next = applyPresetToDurationState(preset);
    setSelectedPreset(next.selectedPreset);
    setHours(next.hours);
    setMinutesInput(next.minutes);
    setDurationError("");
    applyDurationMinutes(next.totalMinutes);
    setCanQuickRestart(false);
  }

  function handleHoursChange(nextHours) {
    const next = applyManualHoursMinutesEdit(nextHours, minutesInput);
    setSelectedPreset(next.selectedPreset);
    setHours(next.hours);
    setDurationError(next.error);
    if (next.valid) {
      applyDurationMinutes(next.totalMinutes);
      setCanQuickRestart(false);
    }
  }

  function handleMinutesChange(nextMinutes) {
    const next = applyManualHoursMinutesEdit(hours, nextMinutes);
    setSelectedPreset(next.selectedPreset);
    setMinutesInput(next.minutes);
    setDurationError(next.error);
    if (next.valid) {
      applyDurationMinutes(next.totalMinutes);
      setCanQuickRestart(false);
    }
  }

  function handleBlurFormat() {
    const parsed = parseHoursMinutes(hours, minutesInput);
    if (parsed.valid) {
      const formatted = splitMinutesToHoursMinutes(parsed.value);
      setHours(formatted.hours);
      setMinutesInput(formatted.minutes);
    }
  }

  function handleRememberChange(checked) {
    setRememberForSubject(checked);
    if (checked && typeof onSaveSubjectTiming === "function") {
      const parsed = parseHoursMinutes(hours, minutesInput);
      if (!parsed.valid) {
        setDurationError(parsed.error);
        return;
      }
      setDurationError("");
      onSaveSubjectTiming(subjectRef.current, parsed.value);
    }
  }

  function toggleRunning() {
    if (running) {
      const remainingMs =
        endTimeRef.current !== null
          ? endTimeRef.current - Date.now()
          : secondsRef.current * 1000;

      if (remainingMs <= 0) {
        completeSession();
        return;
      }

      const remainingSeconds = Math.ceil(remainingMs / 1000);

      clearTick();
      endTimeRef.current = null;
      setRunning(false);
      setRemaining(remainingSeconds);
      setLastSessionMinutes(minutesRef.current);
      setCanQuickRestart(true);

      return;
    }

    const parsed = parseHoursMinutes(hours, minutesInput);
    if (!parsed.valid) {
      setDurationError(parsed.error);
      return;
    }
    setDurationError("");

    const targetMinutes = parsed.value;

    if (rememberForSubject && typeof onSaveSubjectTiming === "function") {
      onSaveSubjectTiming(subjectRef.current, targetMinutes);
    }

    // Only reset remaining seconds if the duration changed or timer is at 0.
    if (targetMinutes !== minutesRef.current) {
      minutesRef.current = targetMinutes;
      setRemaining(targetMinutes * 60);
    }

    const startSeconds =
      secondsRef.current > 0 ? secondsRef.current : targetMinutes * 60;

    hasStartedRef.current = true;
    setLastSessionMinutes(targetMinutes);
    setCanQuickRestart(false);
    setRemaining(startSeconds);
    completedRef.current = false;
    endTimeRef.current = Date.now() + startSeconds * 1000;
    setRunning(true);
  }

  function resetTimer() {
    const wasActive = running || hasStartedRef.current;
    const previousDuration = minutesRef.current;
    stopTimer();
    hasStartedRef.current = false;

    const parsed = parseHoursMinutes(hours, minutesInput);
    const resetMinutes = parsed.valid ? parsed.value : previousDuration;

    minutesRef.current = resetMinutes;
    setRemaining(resetMinutes * 60);
    setDurationError("");

    if (wasActive) {
      setLastSessionMinutes(previousDuration);
      setCanQuickRestart(true);
    }
  }

  function handleQuickRestart() {
    const restartMinutes = getQuickRestartDuration(
      lastSessionMinutes,
      minutesRef.current
    );

    stopTimer();
    syncDurationControls(restartMinutes);
    minutesRef.current = restartMinutes;
    setRemaining(restartMinutes * 60);
    hasStartedRef.current = true;
    setLastSessionMinutes(restartMinutes);
    setCanQuickRestart(false);
    completedRef.current = false;
    endTimeRef.current = Date.now() + restartMinutes * 60 * 1000;
    setRunning(true);
  }

  const subjectOptions =
    subjects.length > 0 ? subjects : STARTER_TIMER_SUBJECTS;
  const activeOptionValue = subjectOptions.some(
    (item) => getSubjectKey(item) === getSubjectKey(subject)
  )
    ? subjectOptions.find(
        (item) => getSubjectKey(item) === getSubjectKey(subject)
      )
    : subjectOptions[0];

  const savedTimingForActive =
    typeof getTimingForSubject === "function" &&
    (typeof hasCustomTimingForSubject !== "function" ||
      hasCustomTimingForSubject(activeOptionValue))
      ? getTimingForSubject(activeOptionValue)
      : null;

  return (
    <div className="box-border flex w-full min-w-0 flex-col items-center p-4 sm:p-8 lg:p-14 bg-white dark:bg-[#111827] rounded-3xl mt-2 relative border border-gray-100 dark:border-gray-800 shadow-sm transition-colors duration-500">
      {/* Subject Selector */}
      <div className="mb-6 w-full flex justify-center group relative">
        <div className="relative inline-flex items-center">
          <select
            value={activeOptionValue}
            onChange={handleSubjectChange}
            aria-label="Study subject"
            className="appearance-none text-xl font-bold bg-transparent text-center focus:outline-none border-b-2 border-transparent hover:border-primary-200 dark:hover:border-primary-800 pb-1 text-primary-600 dark:text-primary-400 cursor-pointer pl-3 pr-8 tracking-wide transition-colors"
          >
            {subjectOptions.map((item) => (
              <option key={getSubjectKey(item)} value={item}>
                {item}
              </option>
            ))}
          </select>
          <ChevronDown className="w-5 h-5 text-primary-400 absolute right-1 top-1 pointer-events-none opacity-60 group-hover:opacity-100 transition-opacity" />
        </div>
      </div>

      {/* Flexible Study Duration section */}
      <div className="w-full max-w-xl mb-10">
        <DurationControls
          selectedPreset={selectedPreset}
          hours={hours}
          minutes={minutesInput}
          onPresetSelect={handlePresetSelect}
          onHoursChange={handleHoursChange}
          onMinutesChange={handleMinutesChange}
          onBlurFormat={handleBlurFormat}
          error={durationError}
          rememberForSubject={rememberForSubject}
          onRememberChange={
            typeof onSaveSubjectTiming === "function"
              ? handleRememberChange
              : undefined
          }
          subjectLabel={activeOptionValue}
          savedTimingMinutes={savedTimingForActive}
          idPrefix="timer-duration"
          compact
        />
      </div>

      {/* Timer Text */}
      <div className="w-full max-w-full text-center whitespace-nowrap text-[clamp(3.5rem,18vw,7rem)] md:text-[9.5rem] lg:text-[10.5rem] font-bold tracking-tighter tabular-nums leading-none mb-10 text-gray-800 dark:text-gray-100 transition-colors duration-500">
        {formatCountdown(seconds)}
      </div>

      {/* Action Buttons */}
      <div className="flex w-full max-w-md flex-col sm:flex-row gap-3 sm:gap-4">
        <button
          onClick={toggleRunning}
          className={`w-full min-w-0 sm:flex-1 py-4 px-2 rounded-2xl font-bold text-lg transition-all duration-300 flex items-center justify-center gap-2 ${
            running
              ? "bg-yellow-100 text-yellow-800 hover:bg-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-500 dark:hover:bg-yellow-900/50"
              : "bg-primary-600 text-white hover:bg-primary-700 shadow-lg shadow-primary-600/20"
          }`}
        >
          {running ? (
            <>
              <Pause className="w-5 h-5 shrink-0" /> Pause
            </>
          ) : (
            <>
              <Play className="w-5 h-5 shrink-0" fill="currentColor" /> Start
            </>
          )}
        </button>

        <button
          onClick={resetTimer}
          className="w-full min-w-0 sm:flex-1 py-4 px-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-bold rounded-2xl text-lg transition-colors flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-5 h-5 shrink-0" /> Reset
        </button>
      </div>

      {/* Quick Restart option after completing or stopping a session */}
      {!running && canQuickRestart && lastSessionMinutes !== null && (
        <button
          type="button"
          onClick={handleQuickRestart}
          className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary-50 text-primary-700 hover:bg-primary-100 dark:bg-primary-900/30 dark:text-primary-300 dark:hover:bg-primary-900/50 border border-primary-200 dark:border-primary-800 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Quick restart ({formatStudyDuration(lastSessionMinutes)})
        </button>
      )}
    </div>
  );
}

TimerWidget.propTypes = {
  onComplete: PropTypes.func.isRequired,
  defaultMinutes: PropTypes.number,
  defaultSubject: PropTypes.string,
  subjects: PropTypes.arrayOf(PropTypes.string),
  getTimingForSubject: PropTypes.func,
  hasCustomTimingForSubject: PropTypes.func,
  onSaveSubjectTiming: PropTypes.func,
};
