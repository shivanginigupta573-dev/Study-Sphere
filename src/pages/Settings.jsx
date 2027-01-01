import React, { useRef } from "react";
import { Download, Upload, Settings as SettingsIcon } from "lucide-react";
import { toast } from "sonner";
import EmptyState from "../Components/EmptyState";
import { useTasks } from "../contexts/TasksContext";
import {
  downloadBackup,
  importBackupFile,
} from "../utils/backup";

export default function Settings() {
  const fileInputRef = useRef(null);
  const { replaceState } = useTasks();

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

  return (
    <div className="animate-in fade-in duration-500 max-w-5xl mx-auto pb-10">
      <header className="mb-6">
        <h1 className="text-3xl font-bold text-primary-600 dark:text-primary-400 tracking-tight">
          Settings
        </h1>
      </header>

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
        icon={<SettingsIcon className="w-10 h-10 text-primary-500 dark:text-primary-400 opacity-80" />}
        title="Preferences & Account"
        description="Edit your profile details using the bottom left sidebar menu. More advanced settings will appear here soon."
      />
    </div>
  );
}
