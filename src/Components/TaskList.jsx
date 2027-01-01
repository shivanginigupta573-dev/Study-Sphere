import React, { useEffect, useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import EmptyState from "./EmptyState";

import {
  AlertTriangle,
  Clock,
  Check,
  X,
  EllipsisVertical,
  Plus,
} from "lucide-react";

const dotColors = [
  "bg-primary-500",
  "bg-yellow-400",
  "bg-purple-400",
  "bg-blue-400",
  "bg-red-400",
];

function ConfirmDeleteModal({ onConfirm, onCancel }) {
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef(null);
  const deleteRef = useRef(null);

  // Focus the safe option on open, and return focus to the opener on close
  useEffect(() => {
    const opener = document.activeElement;
    cancelRef.current?.focus();
    return () => opener?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onCancel();
      } else if (event.key === "Tab") {
        // Only two focusable controls, so Tab and Shift+Tab both swap between them
        event.preventDefault();
        const next = document.activeElement === cancelRef.current ? deleteRef : cancelRef;
        next.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="bg-white dark:bg-[#111827] rounded-2xl p-6 shadow-xl border border-gray-100 dark:border-gray-800 max-w-sm w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-red-500">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 id={titleId} className="font-semibold text-gray-900 dark:text-gray-100">
              Delete session
            </h3>
            <p id={descriptionId} className="text-sm text-gray-500 dark:text-gray-400">
              This action cannot be undone.
            </p>
          </div>
        </div>

        <div className="flex gap-2 justify-end">
          <button
            ref={cancelRef}
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900"
          >
            Cancel
          </button>
          <button
            ref={deleteRef}
            onClick={onConfirm}
            className="px-4 py-2 text-sm font-medium text-white bg-red-500 rounded-lg hover:bg-red-600 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TaskList({ tasks, removeTask, markDone, onAddSession }) {
  const [deleteIndex, setDeleteIndex] = useState(null);
  const listRef = useRef(null);

  return (
    <div ref={listRef} tabIndex={-1} className="space-y-3 focus:outline-hidden">
      {tasks.length === 0 ? (
        <EmptyState
          icon={
            <svg
              className="w-8 h-8 text-primary-600 dark:text-primary-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M8 7V3m8 4V3M4 11h16M5 5h14a1 1 0 011 1v14H4V6a1 1 0 011-1z"
              />
            </svg>
          }
          title="No sessions planned yet"
          description="Your study schedule is looking a little empty. Add your first session to start building a consistent study routine."
          actionLabel={onAddSession ? "Add a study session" : undefined}
          onAction={onAddSession}
        />
      ) : (
        <>
          {tasks.map((t, i) => (
            <div
              key={t.id ?? `${t.subject}-${t.date}-${i}`}
              className="group flex items-center justify-between p-4 bg-gray-50/50 dark:bg-gray-800/30 rounded-xl border border-gray-100 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-3 h-3 rounded-full ${dotColors[i % dotColors.length]}`}
                />
                <h4 className="font-semibold text-gray-800 dark:text-gray-200 text-sm">
                  {t.subject}
                </h4>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium">
                  <Clock className="w-3.5 h-3.5" />
                  {t.minutes} min
                </div>

                <div className="flex gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                  <button
                    onClick={() => markDone(i)}
                    className="rounded-md text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500"
                    title="Mark Done"
                    aria-label={`Mark ${t.subject} as done`}
                  >
                    <Check className="w-5 h-5" />
                  </button>

                  <button
                    onClick={() => setDeleteIndex(i)}
                    className="rounded-md text-red-500 hover:text-red-600 dark:hover:text-red-400 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500"
                    title="Delete"
                    aria-label={`Delete ${t.subject} session`}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div
                  className="group-hover:hidden group-focus-within:hidden text-gray-400 px-1"
                  aria-hidden="true"
                >
                  <EllipsisVertical className="w-5 h-5" />
                </div>
              </div>
            </div>
          ))}

          <button
            onClick={onAddSession}
            className="w-full py-3 mt-2 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 border border-gray-100 dark:border-gray-800 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add another session
          </button>
        </>
      )}

      {deleteIndex !== null && (
        <ConfirmDeleteModal
          onConfirm={() => {
            removeTask(deleteIndex);
            setDeleteIndex(null);
            // The Delete button that opened the dialog is gone, so keep focus in the list
            listRef.current?.focus();
          }}
          onCancel={() => setDeleteIndex(null)}
        />
      )}
    </div>
  );
}

TaskList.propTypes = {
  tasks: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      subject: PropTypes.string,
      minutes: PropTypes.number,
      date: PropTypes.string,
    })
  ),
  removeTask: PropTypes.func.isRequired,
  markDone: PropTypes.func.isRequired,
  onAddSession: PropTypes.func,
};
