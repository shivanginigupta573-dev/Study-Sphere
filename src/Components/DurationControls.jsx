import React from "react";
import PropTypes from "prop-types";
import { Clock, Info } from "lucide-react";
import { formatStudyDuration } from "../utils/calcStats";
import {
  DEFAULT_STUDY_MINUTES,
  MAX_STUDY_MINUTES,
  MIN_STUDY_MINUTES,
  STUDY_DURATION_PRESETS,
  parseHoursMinutes,
} from "../utils/subjectUtils";

/**
 * Flexible Study Duration selector:
 * 1. Quick duration preset buttons (15, 25, 30, 45, 60, 90 min; default 25)
 * 2. Always-visible custom Hours + Minutes inputs below the presets
 * 3. Optional "Remember for this subject" checkbox
 */
export default function DurationControls({
  selectedPreset = DEFAULT_STUDY_MINUTES,
  hours = "00",
  minutes = String(DEFAULT_STUDY_MINUTES),
  onPresetSelect,
  onHoursChange,
  onMinutesChange,
  onBlurFormat,
  error = "",
  rememberForSubject = false,
  onRememberChange,
  subjectLabel = "",
  savedTimingMinutes = null,
  idPrefix = "duration",
  compact = false,
}) {
  const parsed = parseHoursMinutes(hours, minutes);
  const displayDuration = parsed.valid
    ? formatStudyDuration(parsed.value)
    : "Invalid";
  const errorId = `${idPrefix}-error`;
  const hoursId = `${idPrefix}-hours`;
  const minutesId = `${idPrefix}-minutes`;

  return (
    <div
      className={`w-full min-w-0 rounded-2xl border border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900/40 ${
        compact ? "p-3.5" : "p-4"
      }`}
    >
      {/* Header + Selected Duration Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          <Clock className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" aria-hidden="true" />
          <span>Study Duration</span>
        </div>

        <span
          aria-live="polite"
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums transition-colors ${
            error || !parsed.valid
              ? "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400"
              : "bg-primary-50 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300"
          }`}
        >
          Selected: {displayDuration}
        </span>
      </div>

      {/* Quick Duration Presets */}
      <div
        role="group"
        aria-label="Quick duration presets"
        className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3.5"
      >
        {STUDY_DURATION_PRESETS.map((preset) => {
          const isSelected = selectedPreset === preset;
          return (
            <button
              key={preset}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onPresetSelect(preset)}
              className={`px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-1 dark:focus:ring-offset-gray-900 ${
                isSelected
                  ? "bg-primary-600 text-white border-primary-600 shadow-sm shadow-primary-600/20"
                  : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-primary-300 dark:hover:border-primary-600 hover:text-primary-700 dark:hover:text-primary-300"
              }`}
            >
              {preset} min
            </button>
          );
        })}
      </div>

      {/* Custom Time Input (Hours | Minutes) — always visible */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-gray-200/70 dark:border-gray-800">
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 shrink-0">
            Custom:
          </span>

          <div
            className={`inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-gray-800 border px-2.5 py-1.5 transition-colors ${
              error
                ? "border-red-400 dark:border-red-500 ring-2 ring-red-200 dark:ring-red-500/30"
                : selectedPreset === null
                  ? "border-primary-400 dark:border-primary-500 ring-1 ring-primary-200 dark:ring-primary-900/60"
                  : "border-gray-200 dark:border-gray-700"
            }`}
          >
            <label
              htmlFor={hoursId}
              className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500"
            >
              Hours
            </label>
            <input
              id={hoursId}
              type="number"
              inputMode="numeric"
              min={0}
              max={Math.floor(MAX_STUDY_MINUTES / 60)}
              step={1}
              value={hours}
              onChange={(e) => onHoursChange(e.target.value)}
              onBlur={onBlurFormat}
              placeholder="00"
              aria-label="Hours"
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
              className="w-12 bg-transparent text-center text-sm font-bold tabular-nums text-gray-800 dark:text-gray-100 focus:outline-none placeholder-gray-300 dark:placeholder-gray-600"
            />

            <span
              className="text-gray-300 dark:text-gray-600 font-bold select-none"
              aria-hidden="true"
            >
              |
            </span>

            <label
              htmlFor={minutesId}
              className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500"
            >
              Minutes
            </label>
            <input
              id={minutesId}
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_STUDY_MINUTES}
              step={1}
              value={minutes}
              onChange={(e) => onMinutesChange(e.target.value)}
              onBlur={onBlurFormat}
              placeholder="25"
              aria-label="Minutes"
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
              className="w-12 bg-transparent text-center text-sm font-bold tabular-nums text-gray-800 dark:text-gray-100 focus:outline-none placeholder-gray-300 dark:placeholder-gray-600"
            />
          </div>
        </div>

        <span className="text-[11px] text-gray-400 dark:text-gray-500 shrink-0">
          {MIN_STUDY_MINUTES}–{MAX_STUDY_MINUTES} min total
        </span>
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-2 text-xs text-red-500 dark:text-red-400 flex items-center gap-1"
        >
          <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      {/* Remember for this subject */}
      {typeof onRememberChange === "function" && (
        <div className="mt-3 pt-2.5 border-t border-gray-200/70 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none text-gray-600 dark:text-gray-300 font-medium">
            <input
              type="checkbox"
              checked={rememberForSubject}
              onChange={(e) => onRememberChange(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 dark:border-gray-600 text-primary-600 focus:ring-primary-500 accent-primary-600"
            />
            <span>Remember for this subject</span>
            {subjectLabel && (
              <span className="text-gray-400 dark:text-gray-500 font-normal">
                ({subjectLabel})
              </span>
            )}
          </label>

          {savedTimingMinutes !== null && savedTimingMinutes !== undefined && (
            <span className="text-primary-600 dark:text-primary-400 font-medium">
              Saved: {formatStudyDuration(savedTimingMinutes)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

DurationControls.propTypes = {
  selectedPreset: PropTypes.number,
  hours: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  minutes: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onPresetSelect: PropTypes.func.isRequired,
  onHoursChange: PropTypes.func.isRequired,
  onMinutesChange: PropTypes.func.isRequired,
  onBlurFormat: PropTypes.func,
  error: PropTypes.string,
  rememberForSubject: PropTypes.bool,
  onRememberChange: PropTypes.func,
  subjectLabel: PropTypes.string,
  savedTimingMinutes: PropTypes.number,
  idPrefix: PropTypes.string,
  compact: PropTypes.bool,
};
