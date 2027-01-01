import React, { useRef, useState } from "react";
import {
  Download,
  Upload,
  Settings as SettingsIcon,
  Clock,
  RotateCcw,
  Plus,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import EmptyState from "../Components/EmptyState";
import { useTasks } from "../contexts/TasksContext";
import { useSubjects } from "../contexts/subjectContext";
import { downloadBackup, importBackupFile } from "../utils/backup";
import {
  DEFAULT_STUDY_MINUTES,
  MAX_STUDY_MINUTES,
  MIN_STUDY_MINUTES,
  getSubjectKey,
  validateStudyMinutes,
  validateSubjectName,
} from "../utils/subjectUtils";

export default function Settings() {
  const fileInputRef = useRef(null);
  const { replaceState } = useTasks();
  const {
    knownSubjects,
    getTimingForSubject,
    hasCustomTimingForSubject,
    setTimingForSubject,
    resetTimingForSubject,
    resolveSubject,
  } = useSubjects();

  const [newSubject, setNewSubject] = useState("");
  const [newMinutes, setNewMinutes] = useState(String(DEFAULT_STUDY_MINUTES));
  const [addError, setAddError] = useState("");
  const [draftTimings, setDraftTimings] = useState({});
  const [rowErrors, setRowErrors] = useState({});

  const handleExport = () => {
    try {
      downloadBackup(window.localStorage);
      toast.success("Backup exported.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to export the backup."
      );
    }
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    toast("Replace existing study data?", {
      description:
        "Importing this backup will replace your current tasks, goals and productivity logs.",
      duration: Infinity,
      action: {
        label: "Replace",
        onClick: async () => {
          try {
            const imported = await importBackupFile(
              file,
              window.localStorage,
              replaceState
            );

            if (imported) {
              toast.success("Backup imported successfully!");
            }
          } catch (error) {
            toast.error(
              error instanceof Error
                ? error.message
                : "Unable to import the backup."
            );
          }
        },
      },
      cancel: {
        label: "Cancel",
        onClick: () => {
          toast.info("Import cancelled. Your existing data is unchanged.");
        },
      },
    });
  };

  const handleAddSubjectTiming = (e) => {
    e.preventDefault();
    const nameValidation = validateSubjectName(newSubject);
    if (!nameValidation.valid) {
      setAddError(nameValidation.error);
      return;
    }

    const minutesValidation = validateStudyMinutes(newMinutes);
    if (!minutesValidation.valid) {
      setAddError(minutesValidation.error);
      return;
    }

    const canonical = resolveSubject(nameValidation.value);
    const result = setTimingForSubject(canonical, minutesValidation.value);
    if (result.error) {
      setAddError(result.error);
      return;
    }

    setAddError("");
    setNewSubject("");
    setNewMinutes(String(DEFAULT_STUDY_MINUTES));
    setDraftTimings((prev) => {
      const next = { ...prev };
      delete next[getSubjectKey(canonical)];
      return next;
    });
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[getSubjectKey(canonical)];
      return next;
    });
    toast.success(
      `Saved ${minutesValidation.value} min default for ${canonical}.`
    );
  };

  const handleRowInputChange = (subject, value) => {
    const key = getSubjectKey(subject);
    setDraftTimings((prev) => ({ ...prev, [key]: value }));
    if (rowErrors[key]) {
      setRowErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSaveRowTiming = (subject) => {
    const key = getSubjectKey(subject);
    const rawValue =
      draftTimings[key] !== undefined
        ? draftTimings[key]
        : String(getTimingForSubject(subject));

    const validation = validateStudyMinutes(rawValue);
    if (!validation.valid) {
      setRowErrors((prev) => ({ ...prev, [key]: validation.error }));
      return;
    }

    const result = setTimingForSubject(subject, validation.value);
    if (result.error) {
      setRowErrors((prev) => ({ ...prev, [key]: result.error }));
      return;
    }

    setDraftTimings((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    toast.success(`Updated ${subject} to ${validation.value} min.`);
  };

  const handleResetRowTiming = (subject) => {
    const key = getSubjectKey(subject);
    resetTimingForSubject(subject);
    setDraftTimings((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    toast.info(`${subject} reset to default (${DEFAULT_STUDY_MINUTES} min).`);
  };

  return (
    <div className="animate-in fade-in duration-500 max-w-5xl mx-auto pb-10">
      <header className="mb-6">
        <h1 className="text-3xl font-bold text-primary-600 dark:text-primary-400 tracking-tight">
          Settings
        </h1>
      </header>

      {/* Subject Study Timings */}
      <section className="bg-white dark:bg-[#111827] p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Clock className="h-5 w-5 text-primary-600 dark:text-primary-400" />
          <h2 className="text-lg font-bold text-gray-800 dark:text-gray-200">
            Subject Study Timings
          </h2>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
          Set a custom default duration ({MIN_STUDY_MINUTES}–{MAX_STUDY_MINUTES} min)
          for each subject. Subjects without a custom setting use {DEFAULT_STUDY_MINUTES} min.
        </p>

        <form
          onSubmit={handleAddSubjectTiming}
          noValidate
          className="flex flex-col sm:flex-row gap-3 mb-5"
        >
          <input
            type="text"
            value={newSubject}
            onChange={(e) => {
              setNewSubject(e.target.value);
              if (addError) setAddError("");
            }}
            placeholder="Subject name (e.g. Operating Systems)"
            aria-label="New subject name"
            className="flex-1 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-4 py-2.5 text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <div className="flex items-center gap-1.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-3 py-2.5 sm:w-36">
            <input
              type="number"
              inputMode="numeric"
              min={MIN_STUDY_MINUTES}
              max={MAX_STUDY_MINUTES}
              step={1}
              value={newMinutes}
              onChange={(e) => {
                setNewMinutes(e.target.value);
                if (addError) setAddError("");
              }}
              aria-label="Default duration in minutes"
              className="w-full bg-transparent text-sm font-medium text-gray-800 dark:text-gray-100 focus:outline-none"
            />
            <span className="text-xs text-gray-400 shrink-0">min</span>
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 transition-colors shrink-0"
          >
            <Plus className="h-4 w-4" />
            Save subject
          </button>
        </form>

        {addError && (
          <p
            role="alert"
            className="-mt-3 mb-4 text-xs text-red-500 dark:text-red-400 flex items-center gap-1"
          >
            <Info className="w-3.5 h-3.5 shrink-0" />
            {addError}
          </p>
        )}

        {knownSubjects.length === 0 ? (
          <p className="text-sm text-gray-400 dark:text-gray-500 py-4 text-center border border-dashed border-gray-200 dark:border-gray-800 rounded-xl">
            No saved subjects yet. Add a subject above or schedule a study session to configure timings.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {knownSubjects.map((subject) => {
              const key = getSubjectKey(subject);
              const savedMinutes = getTimingForSubject(subject);
              const isCustom = hasCustomTimingForSubject(subject);
              const inputValue =
                draftTimings[key] !== undefined
                  ? draftTimings[key]
                  : String(savedMinutes);
              const rowError = rowErrors[key];

              return (
                <li
                  key={key}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-gray-800 dark:text-gray-200 truncate">
                      {subject}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                      {isCustom
                        ? `Custom default: ${savedMinutes} min`
                        : `Using default: ${DEFAULT_STUDY_MINUTES} min`}
                    </p>
                    {rowError && (
                      <p
                        role="alert"
                        className="mt-1 text-xs text-red-500 dark:text-red-400 flex items-center gap-1"
                      >
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        {rowError}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center gap-1 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-3 py-1.5 w-28">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={MIN_STUDY_MINUTES}
                        max={MAX_STUDY_MINUTES}
                        step={1}
                        value={inputValue}
                        onChange={(e) =>
                          handleRowInputChange(subject, e.target.value)
                        }
                        aria-label={`Study duration for ${subject} in minutes`}
                        className="w-full bg-transparent text-sm font-medium text-gray-800 dark:text-gray-100 focus:outline-none"
                      />
                      <span className="text-xs text-gray-400">min</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSaveRowTiming(subject)}
                      className="rounded-xl bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 hover:bg-primary-100 dark:hover:bg-primary-900/50 px-3.5 py-2 text-xs font-semibold transition-colors"
                    >
                      Save
                    </button>

                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => handleResetRowTiming(subject)}
                        title={`Reset ${subject} to default`}
                        aria-label={`Reset ${subject} timing to default`}
                        className="rounded-xl border border-gray-200 dark:border-gray-700 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 p-2 transition-colors"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="bg-white dark:bg-[#111827] p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm mb-6">
        <h2 className="text-lg font-bold text-gray-800 dark:text-gray-200 mb-2">
          Backup & Restore
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
          Export your tasks, goals, and productivity logs to a JSON file or restore a validated backup.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-3 font-semibold text-white hover:bg-primary-700"
          >
            <Download className="h-5 w-5" />
            Export backup
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 dark:border-gray-700 px-5 py-3 font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <Upload className="h-5 w-5" />
            Import backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>
      </section>

      <EmptyState
        icon={
          <SettingsIcon className="w-10 h-10 text-primary-500 dark:text-primary-400 opacity-80" />
        }
        title="Preferences & Account"
        description="Edit your profile details using the bottom left sidebar menu. More advanced settings will appear here soon."
      />
    </div>
  );
}
