import React, { useRef } from "react";
import { Link } from "react-router-dom";
import ScheduleForm from "../Components/ScheduleForm";
import TaskList from "../Components/TaskList";
import HeatmapView from "../Components/HeatmapView";
import useProfile from "../utils/useProfile";
import { useTasks } from "../contexts/TasksContext";
import {
  formatStudyDuration,
  formatWeeklyComparison,
  heatmapValues,
  thisWeekStats,
} from "../utils/calcStats";

import {
  Eye,
  Clock,
  Zap,
  BookOpen,
  ChartNoAxesColumn,
  Quote,
  Send,
} from "lucide-react";

export default function Home() {
  const scheduleFormRef = useRef(null);
  const { profile } = useProfile();
  const { tasks, addTask, removeTask, markDone, logs } = useTasks();

  const heat = heatmapValues(logs);
  const stats = thisWeekStats(logs);
  const comparison = formatWeeklyComparison(stats);
  const comparisonColorClass =
    comparison.tone === "positive"
      ? "text-primary-600 dark:text-primary-400"
      : comparison.tone === "negative"
        ? "text-amber-600 dark:text-amber-400"
        : "text-gray-400 dark:text-gray-500";

  // --- Calculate dynamic greeting based on local time ---
  const currentHour = new Date().getHours();
  let greeting = "Good evening,"; // Default (5:00 PM - 4:59 AM)
  if (currentHour >= 5 && currentHour < 12) {
    greeting = "Good morning,";   // 5:00 AM - 11:59 AM
  } else if (currentHour >= 12 && currentHour < 17) {
    greeting = "Good afternoon,"; // 12:00 PM - 4:59 PM
  }

  return (
    <div className="animate-in fade-in duration-500 max-w-5xl mx-auto pb-10">
      {/* Hero Header */}
      <header className="mb-8 bg-white dark:bg-[#111827] rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden flex flex-col md:flex-row relative">
        <div className="p-8 md:p-10 flex-1 z-10 flex flex-col justify-center">
          <h2 className="text-2xl text-gray-800 dark:text-gray-200 font-medium">{greeting}</h2>
          <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 dark:text-white mt-2 flex items-center gap-2 tracking-tight">
            {profile.name || "User"} <span className="text-yellow-400 animate-pulse">✨</span>
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-3 font-medium text-lg">Let's make today a productive one.</p>
        </div>

        {/* Hero Image */}
        <div className="md:w-1/2 relative h-48 md:h-auto">
           <div className="absolute inset-0 bg-gradient-to-r from-white via-white/80 dark:from-[#111827] dark:via-[#111827]/80 to-transparent z-10"></div>
           <img
             src="/study_desk_hero.png"
             alt="Aesthetic study desk"
             className="absolute inset-0 w-full h-full object-cover object-center"
           />
        </div>
      </header>

      {/* Main Schedule Form */}
      <ScheduleForm ref={scheduleFormRef} addTask={addTask} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Today's Plan */}
        <div className="lg:col-span-2 bg-white dark:bg-[#111827] p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <h3 className="font-bold text-gray-800 dark:text-gray-200">Today's Plan</h3>
              <span className="bg-primary-50 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300 text-xs px-2.5 py-1 rounded-full font-semibold">
                {tasks.length} sessions
              </span>
            </div>
            <button className="text-primary-600 dark:text-primary-400 text-sm font-semibold hover:underline">View all</button>
          </div>
          <TaskList
            tasks={tasks}
            removeTask={(idx) => removeTask(idx, tasks[idx])}
            markDone={(idx) => markDone(idx, tasks[idx])}
            onAddSession={() => scheduleFormRef.current?.focus()}
          />
        </div>

        {/* Focus Session Link */}
        <div className="bg-white dark:bg-[#111827] p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm flex flex-col items-center justify-center text-center transition-colors duration-500 relative overflow-hidden group">
          <div className="absolute inset-0 opacity-10 dark:opacity-20 transition-transform duration-700 group-hover:scale-105">
             <img src="/study_desk_hero.png" alt="Focus background" className="w-full h-full object-cover blur-sm" />
          </div>
          <div className="relative z-10 flex flex-col items-center">
            <div className="w-16 h-16 bg-white/80 dark:bg-[#111827]/80 backdrop-blur-md rounded-2xl mb-6 flex items-center justify-center border border-gray-200 dark:border-gray-700 shadow-lg">
              <Eye className="w-8 h-8 text-primary-600 dark:text-primary-400" />
            </div>
            <h4 className="font-bold text-xl text-gray-800 dark:text-gray-200 mb-2">Ready to focus?</h4>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-8 max-w-[200px]">Eliminate distractions and get deep work done.</p>
            <Link to="/timer" className="w-full py-3.5 bg-primary-800 hover:bg-primary-900 text-white font-semibold rounded-xl transition-colors shadow-lg block">
              Start Focus Session
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Consistency (Heatmap) */}
        <div className="bg-white dark:bg-[#111827] p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
          <h3 className="font-bold text-gray-800 dark:text-gray-200 mb-6">Consistency</h3>
          <div className="overflow-x-auto pb-2">
            <HeatmapView values={heat} />
          </div>
          <div className="flex justify-between items-center mt-4 text-xs font-semibold text-gray-500">
             <span>
               <strong className="text-gray-800 dark:text-gray-200">
                 {stats.activeDays}/{stats.totalDays}
               </strong>{" "}
               days studied this week
             </span>
             <div className="flex items-center gap-1">
               Less
               <div className="w-3 h-3 rounded bg-gray-100 dark:bg-gray-800 ml-1"></div>
               <div className="w-3 h-3 rounded bg-primary-200 dark:bg-primary-900"></div>
               <div className="w-3 h-3 rounded bg-primary-400 dark:bg-primary-700"></div>
               <div className="w-3 h-3 rounded bg-primary-600 dark:bg-primary-500"></div>
               <div className="w-3 h-3 rounded bg-primary-800 dark:bg-primary-300"></div>
               <span className="ml-1">More</span>
             </div>
          </div>
        </div>

        {/* This Week Stats */}
        <div className="bg-white dark:bg-[#111827] p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 relative">
          {stats.totalMinutes === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-8">
              <div className="w-14 h-14 rounded-full bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center mb-4">
                <Clock className="w-7 h-7 text-primary-600 dark:text-primary-400" />
              </div>
              <h3 className="font-bold text-gray-800 dark:text-gray-200">
                No study activity this week
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 max-w-sm">
                Complete a study session to see your weekly progress and insights here.
              </p>
            </div>
          ) : (
            <>
              <div className="flex justify-between items-center mb-6">
                <h3 className="font-bold text-gray-800 dark:text-gray-200">This Week</h3>
                <button className="text-primary-600 dark:text-primary-400 text-sm font-semibold hover:underline">
                  View insights
                </button>
              </div>

              <div className="grid grid-cols-2 gap-6">
                {/* Total Study Time */}
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-full bg-primary-50 dark:bg-primary-900/40 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 font-semibold mb-1">Total Study Time</p>
                    <p className="text-xl font-bold text-gray-900 dark:text-gray-100">
                      {formatStudyDuration(stats.totalMinutes)}
                    </p>
                    <p className={`text-xs font-medium mt-1 ${comparisonColorClass}`}>
                      {comparison.text}
                    </p>
                  </div>
                </div>

                {/* Longest Session */}
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-full bg-yellow-50 dark:bg-yellow-900/40 flex items-center justify-center shrink-0">
                    <Zap className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 font-semibold mb-1">Longest Session</p>
                    <p className="text-xl font-bold text-gray-900 dark:text-gray-100">
                      {stats.longestSession} min
                    </p>
                    <p className="text-xs text-gray-400 font-medium mt-1">Record</p>
                  </div>
                </div>

                {/* Most Studied */}
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-900/40 flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 font-semibold mb-1">Most Studied</p>
                    <p className="text-xl font-bold text-gray-900 dark:text-gray-100">
                      {stats.mostStudied}
                    </p>
                    <p className="text-xs text-gray-400 font-medium mt-1">Focus subject</p>
                  </div>
                </div>

                {/* Completed Sessions */}
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-full bg-green-50 dark:bg-green-900/40 flex items-center justify-center shrink-0">
                    <ChartNoAxesColumn className="w-5 h-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 font-semibold mb-1">Completed</p>
                    <p className="text-xl font-bold text-gray-900 dark:text-gray-100">
                      {stats.completedSessions} sessions
                    </p>
                    <p className="text-xs text-gray-400 font-medium mt-1">Keep going!</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Footer Quote */}
      <div className="mt-8 bg-[#F5F7F5] dark:bg-primary-900/10 p-5 rounded-2xl flex items-center justify-between border border-primary-100/50 dark:border-primary-900/30 text-primary-800 dark:text-primary-200">
        <div className="flex items-center gap-3">
           <Quote className="w-6 h-6 opacity-60" />
           <p className="font-medium">Discipline today, freedom tomorrow.</p>
        </div>
        <Send className="w-8 h-8 opacity-50" />
      </div>
    </div>
  );
}
