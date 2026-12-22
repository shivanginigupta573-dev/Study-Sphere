import React, { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Play, Pause, RotateCcw, ChevronDown } from "lucide-react";

const TICK_MS = 250;

/**
 * Props:
 * - onComplete(sessionMinutes, subject)
 * - defaultMinutes
 */
export default function TimerWidget({
  onComplete,
  defaultMinutes = 25,
  defaultSubject = "General",
  presets = [25, 50, 90]
}) {
  const [minutes, setMinutes] = useState(defaultMinutes);
  const [seconds, setSeconds] = useState(defaultMinutes * 60);
  const [running, setRunning] = useState(false);
  const [subject, setSubject] = useState(defaultSubject);

  const intervalRef = useRef(null);
  const endTimeRef = useRef(null);
  const secondsRef = useRef(defaultMinutes * 60);
  const minutesRef = useRef(defaultMinutes);
  const subjectRef = useRef(defaultSubject);
  const onCompleteRef = useRef(onComplete);
  const completedRef = useRef(false);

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

    setRunning(false);
    setRemaining(sessionMinutes * 60);
  }, [clearTick, setRemaining]);

  useEffect(() => {
    if (!running) {
      return undefined;
    }

    // Start time is set by the caller; this is a fallback to stay consistent.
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

    // Ensure only one active interval at any time.
    clearTick();
    intervalRef.current = setInterval(tick, TICK_MS);
    tick();

    // Re-sync immediately when the tab becomes visible again.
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

  function toggleRunning() {
    if (running) {
      const remainingMs =
        endTimeRef.current !== null
          ? endTimeRef.current - Date.now()
          : secondsRef.current * 1000;

      // The deadline passed before the interval ran: complete the session.
      if (remainingMs <= 0) {
        completeSession();
        return;
      }

      // Pause: keep the exact remaining duration.
      const remainingSeconds = Math.ceil(remainingMs / 1000);

      clearTick();
      endTimeRef.current = null;
      setRunning(false);
      setRemaining(remainingSeconds);

      return;
    }

    // Resume or start from the remaining duration.
    const startSeconds =
      secondsRef.current > 0 ? secondsRef.current : minutesRef.current * 60;

    setRemaining(startSeconds);
    completedRef.current = false;
    endTimeRef.current = Date.now() + startSeconds * 1000;
    setRunning(true);
  }

  function selectPreset(preset) {
    stopTimer();
    minutesRef.current = preset;
    setMinutes(preset);
    setRemaining(preset * 60);
  }

  function resetTimer() {
    stopTimer();
    setRemaining(minutesRef.current * 60);
  }

  function format(s) {
    const safe = Math.max(0, s);
    const mm = String(Math.floor(safe / 60)).padStart(2, "0");
    const ss = String(safe % 60).padStart(2, "0");

    return `${mm}:${ss}`;
  }

  return (
    <div className="flex flex-col items-center p-12 lg:p-24 bg-white dark:bg-[#111827] rounded-3xl mt-2 relative border border-gray-100 dark:border-gray-800 shadow-sm transition-colors duration-500">
      
      {/* Subject Selector */}
      <div className="mb-8 w-full flex justify-center group relative">
        <select
          value={subject}
          onChange={(e) => {
            subjectRef.current = e.target.value;
            setSubject(e.target.value);
          }}
          className="appearance-none text-xl font-bold bg-transparent text-center focus:outline-none border-b-2 border-transparent hover:border-primary-200 dark:hover:border-primary-800 pb-1 text-primary-600 dark:text-primary-400 cursor-pointer pr-6 tracking-wide transition-colors"
        >
          <option>General</option>
          <option>DSA</option>
          <option>Math</option>
          <option>ML</option>
        </select>
        <ChevronDown className="w-5 h-5 text-primary-400 absolute right-[calc(50%-3rem)] top-1 pointer-events-none opacity-50 group-hover:opacity-100 transition-opacity" />
      </div>

      {/* Session Presets */}
      <div className="flex gap-3 mb-12 flex-wrap justify-center">
        {presets.map((preset) => (
          <button
            key={preset}
            onClick={() => selectPreset(preset)}
            className={`px-5 py-2 rounded-full transition-all duration-300 text-sm font-semibold tracking-wide ${
              minutes === preset
                ? "bg-primary-600 text-white shadow-md shadow-primary-500/20"
                : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
            }`}
          >
            {preset} min
          </button>
        ))}
      </div>

      {/* Timer Text */}
      <div className="text-[7rem] md:text-[11rem] font-bold tracking-tighter tabular-nums leading-none mb-14 text-gray-800 dark:text-gray-100 transition-colors duration-500">
        {format(seconds)}
      </div>

      {/* Action Buttons */}
      <div className="flex gap-4">
        <button
          onClick={toggleRunning}
          className={`w-40 py-4 rounded-2xl font-bold text-lg transition-all duration-300 flex items-center justify-center gap-2 ${
            running
              ? "bg-yellow-100 text-yellow-800 hover:bg-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-500 dark:hover:bg-yellow-900/50"
              : "bg-primary-600 text-white hover:bg-primary-700 shadow-lg shadow-primary-600/20"
          }`}
        >
          {running ? (
            <><Pause className="w-5 h-5" /> Pause</>
          ) : (
            <><Play className="w-5 h-5" fill="currentColor" /> Start</>
          )}
        </button>

        <button
          onClick={resetTimer}
          className="w-40 py-4 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-bold rounded-2xl text-lg transition-colors flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-5 h-5" /> Reset
        </button>
      </div>
    </div>
  );
}

TimerWidget.propTypes = {
  onComplete: PropTypes.func.isRequired,
  defaultMinutes: PropTypes.number,
  defaultSubject: PropTypes.string,
  presets: PropTypes.arrayOf(PropTypes.number),
};
