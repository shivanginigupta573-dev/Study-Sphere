import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useTasks } from "./TasksContext";
import { SubjectsContext } from "./subjectContext";
import {
  SUBJECT_PREFERENCES_KEY,
  addSavedSubject,
  collectKnownSubjects,
  getSubjectSuggestions,
  getSubjectTiming,
  hasCustomTiming,
  inspectSubjectPreferences,
  normalizeSubjectPreferences,
  resetSubjectTiming,
  resolveCanonicalSubject,
  setSubjectTiming,
  writeSubjectPreferences,
} from "../utils/subjectUtils";

function getBrowserStorage() {
  return typeof window !== "undefined" ? window.localStorage : undefined;
}

export function SubjectsProvider({ children }) {
  const { tasks, logs } = useTasks();

  const [prefs, setPrefs] = useState(
    () => inspectSubjectPreferences(getBrowserStorage()).prefs
  );
  const prefsRef = useRef(prefs);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  const commitPrefs = useCallback((nextPrefs) => {
    prefsRef.current = nextPrefs;
    setPrefs(nextPrefs);
    writeSubjectPreferences(getBrowserStorage(), nextPrefs);
  }, []);

  // Keep multiple tabs synchronized when subject_preferences changes.
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key && event.key !== SUBJECT_PREFERENCES_KEY) {
        return;
      }
      const next = inspectSubjectPreferences(getBrowserStorage());
      if (next.status === "ok" || next.status === "missing") {
        const normalized = normalizeSubjectPreferences(next.prefs);
        prefsRef.current = normalized;
        setPrefs(normalized);
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const knownSubjects = useMemo(
    () =>
      collectKnownSubjects({
        savedSubjects: prefs.savedSubjects,
        tasks,
        logs,
      }),
    [prefs.savedSubjects, tasks, logs]
  );

  const rememberSubject = useCallback(
    (subject) => {
      const next = addSavedSubject(prefsRef.current, subject);
      if (next.added) {
        commitPrefs(next.prefs);
      }
      return {
        subject: next.subject,
        added: next.added,
        error: next.error,
      };
    },
    [commitPrefs]
  );

  const setTimingForSubject = useCallback(
    (subject, minutes) => {
      const next = setSubjectTiming(prefsRef.current, subject, minutes);
      if (!next.error) {
        commitPrefs(next.prefs);
      }
      return { error: next.error };
    },
    [commitPrefs]
  );

  const resetTimingForSubject = useCallback(
    (subject) => {
      const nextPrefs = resetSubjectTiming(prefsRef.current, subject);
      commitPrefs(nextPrefs);
    },
    [commitPrefs]
  );

  const getTimingForSubject = useCallback(
    (subject) => getSubjectTiming(subject, prefs.customTimings),
    [prefs.customTimings]
  );

  const hasCustomTimingForSubject = useCallback(
    (subject) => hasCustomTiming(subject, prefs.customTimings),
    [prefs.customTimings]
  );

  const getSuggestions = useCallback(
    (query) => getSubjectSuggestions(query, knownSubjects),
    [knownSubjects]
  );

  const resolveSubject = useCallback(
    (name) => resolveCanonicalSubject(name, knownSubjects),
    [knownSubjects]
  );

  const value = useMemo(
    () => ({
      knownSubjects,
      savedSubjects: prefs.savedSubjects,
      customTimings: prefs.customTimings,
      rememberSubject,
      getTimingForSubject,
      hasCustomTimingForSubject,
      setTimingForSubject,
      resetTimingForSubject,
      getSuggestions,
      resolveSubject,
    }),
    [
      knownSubjects,
      prefs.savedSubjects,
      prefs.customTimings,
      rememberSubject,
      getTimingForSubject,
      hasCustomTimingForSubject,
      setTimingForSubject,
      resetTimingForSubject,
      getSuggestions,
      resolveSubject,
    ]
  );

  return (
    <SubjectsContext.Provider value={value}>
      {children}
    </SubjectsContext.Provider>
  );
}

SubjectsProvider.propTypes = {
  children: PropTypes.node.isRequired,
};
