import React, {
  useState,
  useRef,
  useMemo,
  useEffect,
  useImperativeHandle,
  forwardRef,
} from "react";
import PropTypes from "prop-types";
import { Info } from "lucide-react";
import { toast } from "sonner";
import { getTodayLocalDate } from "../utils/dateUtils";
import { useSubjects } from "../contexts/subjectContext";
import DurationControls from "./DurationControls";
import {
  DEFAULT_STUDY_MINUTES,
  applyManualHoursMinutesEdit,
  applyPresetToDurationState,
  createDurationState,
  getSubjectKey,
  parseHoursMinutes,
  splitMinutesToHoursMinutes,
  validateSubjectName,
} from "../utils/subjectUtils";

const ScheduleForm = forwardRef(function ScheduleForm({ addTask }, ref) {
  const subjectInputRef = useRef(null);
  const comboContainerRef = useRef(null);

  const {
    knownSubjects,
    customTimings,
    getSuggestions,
    getTimingForSubject,
    hasCustomTimingForSubject,
    rememberSubject,
    setTimingForSubject,
    resolveSubject,
  } = useSubjects();

  useImperativeHandle(ref, () => ({
    focus: () => subjectInputRef.current?.focus(),
  }));

  const defaultDuration = createDurationState(DEFAULT_STUDY_MINUTES);

  const [subject, setSubject] = useState("");
  const [selectedPreset, setSelectedPreset] = useState(
    defaultDuration.selectedPreset
  );
  const [hours, setHours] = useState(defaultDuration.hours);
  const [minutes, setMinutes] = useState(defaultDuration.minutes);
  const [rememberForSubject, setRememberForSubject] = useState(false);
  const [subjectError, setSubjectError] = useState("");
  const [durationError, setDurationError] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const lastMatchedKeyRef = useRef("");

  const suggestions = useMemo(
    () => getSuggestions(subject),
    [getSuggestions, subject]
  );

  // Close suggestions when clicking outside the combobox.
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        comboContainerRef.current &&
        !comboContainerRef.current.contains(event.target)
      ) {
        setIsDropdownOpen(false);
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  function applySubjectTiming(name) {
    const next = createDurationState(getTimingForSubject(name));
    setSelectedPreset(next.selectedPreset);
    setHours(next.hours);
    setMinutes(next.minutes);
    setDurationError("");
  }

  function handleSubjectChange(e) {
    const value = e.target.value;
    setSubject(value);
    setIsDropdownOpen(true);
    setHighlightedIndex(-1);
    if (subjectError) setSubjectError("");

    const key = getSubjectKey(value);
    if (!key) {
      lastMatchedKeyRef.current = "";
      return;
    }

    const matched = knownSubjects.find((item) => getSubjectKey(item) === key);
    if (matched && key !== lastMatchedKeyRef.current) {
      lastMatchedKeyRef.current = key;
      applySubjectTiming(matched);
    } else if (!matched) {
      lastMatchedKeyRef.current = "";
    }
  }

  function handleSelectSuggestion(selectedSubject) {
    setSubject(selectedSubject);
    setSubjectError("");
    setIsDropdownOpen(false);
    setHighlightedIndex(-1);
    lastMatchedKeyRef.current = getSubjectKey(selectedSubject);
    applySubjectTiming(selectedSubject);
    subjectInputRef.current?.focus();
  }

  function handleSubjectKeyDown(e) {
    if (!isDropdownOpen || suggestions.length === 0) {
      if (e.key === "ArrowDown" && suggestions.length > 0) {
        setIsDropdownOpen(true);
        setHighlightedIndex(0);
        e.preventDefault();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : suggestions.length - 1
      );
    } else if (e.key === "Enter" && highlightedIndex >= 0) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[highlightedIndex]);
    } else if (e.key === "Escape") {
      setIsDropdownOpen(false);
      setHighlightedIndex(-1);
    }
  }

  function handlePresetSelect(preset) {
    const next = applyPresetToDurationState(preset);
    setSelectedPreset(next.selectedPreset);
    setHours(next.hours);
    setMinutes(next.minutes);
    setDurationError("");
  }

  function handleHoursChange(nextHours) {
    const next = applyManualHoursMinutesEdit(nextHours, minutes);
    setSelectedPreset(next.selectedPreset);
    setHours(next.hours);
    setDurationError(next.error);
  }

  function handleMinutesChange(nextMinutes) {
    const next = applyManualHoursMinutesEdit(hours, nextMinutes);
    setSelectedPreset(next.selectedPreset);
    setMinutes(next.minutes);
    setDurationError(next.error);
  }

  function handleBlurFormat() {
    const parsed = parseHoursMinutes(hours, minutes);
    if (parsed.valid) {
      const formatted = splitMinutesToHoursMinutes(parsed.value);
      setHours(formatted.hours);
      setMinutes(formatted.minutes);
    }
  }

  function submit(e) {
    e.preventDefault();

    const nameValidation = validateSubjectName(subject);
    if (!nameValidation.valid) {
      setSubjectError(nameValidation.error);
      return;
    }

    const durationValidation = parseHoursMinutes(hours, minutes);
    if (!durationValidation.valid) {
      setDurationError(durationValidation.error);
      return;
    }

    const canonicalSubject = resolveSubject(nameValidation.value);
    const chosenMinutes = durationValidation.value;

    setSubjectError("");
    setDurationError("");

    addTask({
      subject: canonicalSubject,
      minutes: chosenMinutes,
      date: getTodayLocalDate(),
    });

    rememberSubject(canonicalSubject);

    if (rememberForSubject) {
      const saveResult = setTimingForSubject(canonicalSubject, chosenMinutes);
      if (!saveResult.error) {
        toast.success(
          `Saved ${chosenMinutes} min default for ${canonicalSubject}.`
        );
      }
    }

    const reset = createDurationState(DEFAULT_STUDY_MINUTES);
    setSubject("");
    setSelectedPreset(reset.selectedPreset);
    setHours(reset.hours);
    setMinutes(reset.minutes);
    setRememberForSubject(false);
    setIsDropdownOpen(false);
    setHighlightedIndex(-1);
    lastMatchedKeyRef.current = "";
  }

  const listboxId = "schedule-subject-suggestions";
  const showSuggestions = isDropdownOpen && suggestions.length > 0;
  const activeSubjectPreview = validateSubjectName(subject).valid
    ? resolveSubject(subject)
    : "";
  const savedTimingMinutes =
    activeSubjectPreview && hasCustomTimingForSubject(activeSubjectPreview)
      ? getTimingForSubject(activeSubjectPreview)
      : null;

  return (
    <form
      onSubmit={submit}
      noValidate
      className="bg-white dark:bg-[#111827] p-5 sm:p-6 rounded-2xl mb-8 border border-gray-100 dark:border-gray-800 shadow-sm transition-all duration-300 space-y-4"
    >
      <h3 className="font-bold text-gray-800 dark:text-gray-200">
        What do you want to study today?
      </h3>

      {/* Subject combobox + Submit button */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-start">
        <div ref={comboContainerRef} className="relative flex-1 w-full min-w-0">
          <input
            ref={subjectInputRef}
            id="schedule-subject-input"
            type="text"
            role="combobox"
            autoComplete="off"
            value={subject}
            onChange={handleSubjectChange}
            onFocus={() => setIsDropdownOpen(true)}
            onKeyDown={handleSubjectKeyDown}
            placeholder="e.g. DSA, DBMS, Machine Learning..."
            aria-autocomplete="list"
            aria-expanded={showSuggestions}
            aria-controls={listboxId}
            aria-activedescendant={
              showSuggestions && highlightedIndex >= 0
                ? `${listboxId}-option-${highlightedIndex}`
                : undefined
            }
            aria-invalid={!!subjectError}
            aria-describedby={
              subjectError ? "schedule-subject-error" : undefined
            }
            className={`w-full p-3 rounded-xl bg-gray-50 dark:bg-gray-800 border focus:outline-none focus:ring-2 placeholder-gray-400 text-sm transition-all ${
              subjectError
                ? "border-red-400 dark:border-red-500 ring-2 ring-red-300 dark:ring-red-500/40 focus:ring-red-400"
                : "border-gray-200 dark:border-gray-700 focus:ring-primary-500"
            }`}
          />

          {showSuggestions && (
            <ul
              id={listboxId}
              role="listbox"
              aria-label="Subject suggestions"
              className="absolute left-0 right-0 z-30 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#111827] shadow-lg py-1"
            >
              {suggestions.map((item, idx) => {
                const timing = customTimings[getSubjectKey(item)];
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li
                    key={getSubjectKey(item)}
                    id={`${listboxId}-option-${idx}`}
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectSuggestion(item);
                    }}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2 text-sm cursor-pointer transition-colors ${
                      isHighlighted
                        ? "bg-primary-50 text-primary-800 dark:bg-primary-900/40 dark:text-primary-200"
                        : "text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
                    }`}
                  >
                    <span className="truncate font-medium">{item}</span>
                    <span className="text-xs text-gray-400 dark:text-gray-500 shrink-0">
                      {timing ? `${timing} min` : `${DEFAULT_STUDY_MINUTES} min`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {subjectError && (
            <p
              id="schedule-subject-error"
              role="alert"
              className="mt-1.5 ml-1 text-xs text-red-500 dark:text-red-400 flex items-center gap-1 transition-all duration-200"
            >
              <Info className="w-3.5 h-3.5 shrink-0" />
              {subjectError}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="w-full sm:w-auto px-6 py-3 bg-primary-800 text-white font-semibold rounded-xl hover:bg-primary-900 transition-colors duration-300 text-sm shadow-sm shrink-0"
        >
          Add to Today
        </button>
      </div>

      {/* Flexible Study Duration section */}
      <DurationControls
        selectedPreset={selectedPreset}
        hours={hours}
        minutes={minutes}
        onPresetSelect={handlePresetSelect}
        onHoursChange={handleHoursChange}
        onMinutesChange={handleMinutesChange}
        onBlurFormat={handleBlurFormat}
        error={durationError}
        rememberForSubject={rememberForSubject}
        onRememberChange={setRememberForSubject}
        subjectLabel={activeSubjectPreview}
        savedTimingMinutes={savedTimingMinutes}
        idPrefix="schedule-duration"
      />
    </form>
  );
});

export default ScheduleForm;

ScheduleForm.propTypes = {
  addTask: PropTypes.func.isRequired,
};
