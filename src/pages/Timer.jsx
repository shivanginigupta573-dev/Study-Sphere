import React, { useMemo } from "react";
import { toast } from "sonner";
import TimerWidget from "../Components/TimerWidget";
import { useTasks } from "../contexts/TasksContext";
import { useSubjects } from "../contexts/subjectContext";
import {
  STARTER_TIMER_SUBJECTS,
  collectKnownSubjects,
} from "../utils/subjectUtils";

export default function Timer() {
  const { logSession } = useTasks();
  const {
    knownSubjects,
    getTimingForSubject,
    hasCustomTimingForSubject,
    setTimingForSubject,
    rememberSubject,
    resolveSubject,
  } = useSubjects();

  const timerSubjects = useMemo(
    () =>
      collectKnownSubjects({
        savedSubjects: knownSubjects,
        extraSubjects: STARTER_TIMER_SUBJECTS,
      }),
    [knownSubjects]
  );

  function onComplete(minutes, subject) {
    const canonicalSubject = resolveSubject(subject);
    rememberSubject(canonicalSubject);
    logSession(canonicalSubject, minutes);
    toast.success(`Session logged: ${minutes} mins for ${canonicalSubject}`);
  }

  function handleSaveSubjectTiming(subject, minutes) {
    const canonicalSubject = resolveSubject(subject);
    const result = setTimingForSubject(canonicalSubject, minutes);
    if (result.error) {
      toast.error(result.error);
      return result;
    }
    toast.success(`Saved ${minutes} min default for ${canonicalSubject}.`);
    return result;
  }

  return (
    <div className="animate-in fade-in duration-500 max-w-5xl mx-auto pb-10">
      <header className="mb-6">
        <h1 className="text-3xl font-bold text-indigo-400 tracking-tight">
          Focus Timer
        </h1>
      </header>

      <TimerWidget
        onComplete={onComplete}
        subjects={timerSubjects}
        getTimingForSubject={getTimingForSubject}
        hasCustomTimingForSubject={hasCustomTimingForSubject}
        onSaveSubjectTiming={handleSaveSubjectTiming}
      />
    </div>
  );
}
