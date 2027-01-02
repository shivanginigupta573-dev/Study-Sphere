import React, { useState, useRef, useImperativeHandle, forwardRef } from "react";
import PropTypes from "prop-types";
import { Info, Clock } from "lucide-react";
import { getTodayLocalDate } from "../utils/dateUtils";

const ScheduleForm = forwardRef(function ScheduleForm({ addTask }, ref) {
  const subjectInputRef = useRef(null);

  useImperativeHandle(ref, () => ({
    focus: () => subjectInputRef.current?.focus(),
  }));

  const [subject, setSubject] = useState("");
  const [minutes, setMinutes] = useState("25");
  const [customMinutes, setCustomMinutes] = useState("");
  const [subjectError, setSubjectError] = useState("");
  const [minutesError, setMinutesError] = useState("");

  const isCustom = minutes === "custom";

  function submit(e) {
    e.preventDefault();

    const trimmedSubject = subject.trim();
    if (!trimmedSubject) {
      setSubjectError("Please add a subject before scheduling.");
      return;
    }

    const finalMinutes = Number(isCustom ? customMinutes : minutes);
    if (!Number.isInteger(finalMinutes) || finalMinutes < 1 || finalMinutes > 480) {
      setMinutesError("Enter a whole number from 1 to 480.");
      return;
    }

    addTask({
      subject: trimmedSubject,
      minutes: finalMinutes,
      date: getTodayLocalDate(),
    });

    setSubject("");
    setMinutes("25");
    setCustomMinutes("");
    setSubjectError("");
    setMinutesError("");
  }

  function handleSubjectChange(e) {
    setSubject(e.target.value);
    if (subjectError) setSubjectError("");
  }

  return (
    <form onSubmit={submit} noValidate className="bg-white dark:bg-[#111827] p-6 rounded-2xl mb-8 border border-gray-100 dark:border-gray-800 shadow-sm transition-all duration-300">
      <h3 className="font-bold mb-4 text-gray-800 dark:text-gray-200">What do you want to study today?</h3>
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="flex-1 w-full">
 
          <label htmlFor="schedule-subject-input" className="sr-only">Subject</label>
          <input 
            ref={subjectInputRef}
            id="schedule-subject-input"
            value={subject}
            onChange={handleSubjectChange}
            placeholder="e.g. DSA, DBMS, Machine Learning..."
            aria-invalid={!!subjectError}
            aria-describedby={subjectError ? "schedule-subject-error" : undefined}
            className={`w-full p-3 rounded-xl bg-gray-50 dark:bg-gray-800 border focus:outline-none focus:ring-2 placeholder-gray-400 text-sm transition-all ${
              subjectError
                ? "border-red-400 dark:border-red-500 ring-2 ring-red-300 dark:ring-red-500/40 focus:ring-red-400"
                : "border-gray-200 dark:border-gray-700 focus:ring-primary-500"
            }`}
          />
          {subjectError && (
            <p id="schedule-subject-error" className="mt-1.5 ml-1 text-xs text-red-500 dark:text-red-400 flex items-center gap-1">
              <Info className="w-3.5 h-3.5 shrink-0" />
              {subjectError}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-800 p-1.5 rounded-xl border border-gray-200 dark:border-gray-700 w-full sm:w-auto focus-within:ring-2 focus-within:ring-primary-500">
          <Clock className="w-4 h-4 ml-2 text-gray-500" />
          <select
            aria-label="Session length"
            value={minutes}
            onChange={(e) => {
              setMinutes(e.target.value);
              setMinutesError("");
            }}
            aria-label="Session duration"
            className="p-1.5 bg-transparent dark:bg-gray-800 focus:outline-none font-semibold text-gray-700 dark:text-gray-300 text-sm cursor-pointer"
          >
            <option value="15">15 min</option>
            <option value="25">25 min</option>
            <option value="30">30 min</option>
            <option value="45">45 min</option>
            <option value="60">60 min</option>
            <option value="custom">Custom</option>
          </select>

          {isCustom && (
            <input
              type="number"
              min="1"
              max="480"
              value={customMinutes}
              onChange={(e) => {
                setCustomMinutes(e.target.value);
                setMinutesError("");
              }}
              placeholder="min"
              aria-label="Custom duration in minutes"
              aria-invalid={!!minutesError}
              className="w-20 p-1.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          )}
        </div>

        <button type="submit" className="w-full sm:w-auto px-6 py-3 bg-primary-800 text-white font-semibold rounded-xl hover:bg-primary-900 transition-colors duration-300 text-sm shadow-sm">
          Add to Today
        </button>
      </div>

      {minutesError && (
        <p role="alert" className="mt-2 text-xs text-red-500 dark:text-red-400">
          {minutesError}
        </p>
      )}
    </form>
  );
});

ScheduleForm.propTypes = {
  addTask: PropTypes.func.isRequired,
};

export default ScheduleForm;