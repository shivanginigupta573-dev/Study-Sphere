import React from "react";
import {
  formatStudyDuration,
  formatWeeklyComparison,
  heatmapValues,
  subjectDistribution,
  thisWeekStats,
  weeklyHours,
} from "../utils/calcStats";
import { useTasks } from "../contexts/TasksContext";
import HeatmapView from "../Components/HeatmapView";
import LineChart from "../Components/LineChart";
import DonutChart from "../Components/DonutChart";
import ProgressBar from "../Components/ProgressBar";

const GOAL_MINUTES = 60 * 10;

export default function Dashboard() {
  const { logs } = useTasks();

  const weekly = weeklyHours(logs);
  const dist = subjectDistribution(logs);
  const heat = heatmapValues(logs);
  const stats = thisWeekStats(logs);
  const comparison = formatWeeklyComparison(stats);
  const comparisonColorClass =
    comparison.tone === "positive"
      ? "text-primary-600 dark:text-primary-400"
      : comparison.tone === "negative"
        ? "text-amber-600 dark:text-amber-400"
        : "text-gray-400 dark:text-gray-500";

  const totalMinutes = logs.reduce((sum, entry) => {
    const mins = Number(entry?.minutes);
    return sum + (Number.isFinite(mins) && mins > 0 ? mins : 0);
  }, 0);

  return (
    <div className="animate-in fade-in duration-500 max-w-5xl mx-auto pb-10">
      <header className="mb-6">
        <h1 className="text-3xl font-bold text-primary-600 dark:text-primary-400 tracking-tight">
          Analytics Overview
        </h1>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-[#111827] p-5 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
          <p className="text-xs text-gray-500 font-semibold mb-1">This Week</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {formatStudyDuration(stats.totalMinutes)}
          </p>
          <p className={`text-xs font-medium mt-1 ${comparisonColorClass}`}>
            {comparison.text}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] p-5 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
          <p className="text-xs text-gray-500 font-semibold mb-1">Days Studied</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {stats.activeDays}/{stats.totalDays}
          </p>
          <p className="text-xs text-gray-400 font-medium mt-1">
            Last week: {stats.previousWeekActiveDays}/{stats.totalDays}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] p-5 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
          <p className="text-xs text-gray-500 font-semibold mb-1">Completed Sessions</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {stats.completedSessions}
          </p>
          <p className="text-xs text-gray-400 font-medium mt-1">
            Last week: {stats.previousWeekSessions}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] p-5 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
          <p className="text-xs text-gray-500 font-semibold mb-1">Most Studied</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100 truncate">
            {stats.mostStudied}
          </p>
          <p className="text-xs text-gray-400 font-medium mt-1">
            Avg {formatStudyDuration(stats.averageDailyMinutes)}/day
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-white dark:bg-[#111827] p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-500">
          <h3 className="font-bold text-gray-800 dark:text-gray-200 mb-6">Activity Heatmap</h3>
          <HeatmapView values={heat} />
        </div>

        <div className="bg-white dark:bg-[#111827] p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md hover:-translate-y-1 flex flex-col justify-center items-center transition-all duration-500">
          <h3 className="font-bold text-gray-800 dark:text-gray-200 mb-6 self-start w-full">Subject Distribution</h3>
          <div className="w-full max-w-[200px] flex-1 flex items-center justify-center">
            <DonutChart data={dist} />
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#111827] p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-500">
          <h3 className="font-bold text-gray-800 dark:text-gray-200 mb-6">Weekly Hours</h3>
          <LineChart data={weekly} />
        </div>

        <div className="bg-white dark:bg-[#111827] p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md hover:-translate-y-1 flex flex-col justify-center transition-all duration-500">
          <h3 className="font-bold text-gray-800 dark:text-gray-200 mb-6">Goal Progress</h3>
          <ProgressBar
            title="Total Time Logged"
            value={totalMinutes}
            max={GOAL_MINUTES}
            valueLabel={`${formatStudyDuration(totalMinutes)} / ${formatStudyDuration(GOAL_MINUTES)}`}
          />
        </div>
      </div>
    </div>
  );
}
