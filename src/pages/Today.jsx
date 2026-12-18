import React from "react";
import TaskList from "../Components/TaskList";
import EmptyState from "../Components/EmptyState";
import { useTasks } from "../contexts/TasksContext";
import { getTodayLocalDate, normalizeLocalDateKey } from "../utils/dateUtils";

export default function Today() {
  const { tasks, removeTask, markDone } = useTasks();
  const todayDate = getTodayLocalDate();

  // Filter for today's local-date tasks while keeping each task's original index and reference
  const todayEntries = tasks
    .map((task, originalIndex) => ({ task, originalIndex }))
    .filter(({ task }) => normalizeLocalDateKey(task?.date) === todayDate);

  const todayTasks = todayEntries.map(({ task }) => task);

  function handleRemoveTask(filteredIndex) {
    const entry = todayEntries[filteredIndex];
    if (!entry) return;
    removeTask(entry.originalIndex, entry.task);
  }

  function handleMarkDone(filteredIndex) {
    const entry = todayEntries[filteredIndex];
    if (!entry) return;
    markDone(entry.originalIndex, entry.task);
  }

  return (
    <div className="animate-in fade-in duration-500 max-w-5xl mx-auto pb-10">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold text-primary-600 dark:text-primary-400 tracking-tight">
          Today's Focus
        </h1>
        {todayTasks.length > 0 && (
          <span className="bg-primary-50 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300 px-3 py-1 rounded-full font-semibold text-sm">
            {todayTasks.length} session{todayTasks.length !== 1 ? "s" : ""} planned
          </span>
        )}
      </header>

      {todayTasks.length === 0 ? (
        <EmptyState
          icon={
            <svg className="w-10 h-10 text-primary-500 dark:text-primary-400 opacity-80" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
          }
          title="Nothing scheduled yet"
          description="Your schedule for today is completely clear. Head over to the Home dashboard to plan your upcoming study sessions."
        />
      ) : (
        <div className="bg-white dark:bg-[#111827] p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm transition-colors duration-500">
          <TaskList
            tasks={todayTasks}
            removeTask={handleRemoveTask}
            markDone={handleMarkDone}
          />
        </div>
      )}
    </div>
  );
}
