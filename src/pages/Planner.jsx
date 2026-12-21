import React from "react";
import ScheduleForm from "../Components/ScheduleForm";
import TaskList from "../Components/TaskList";
import { useTasks } from "../contexts/TasksContext";

export default function Planner() {
  const { tasks, addTask, removeTask, markDone } = useTasks();

  return (
    <div className="animate-in fade-in zoom-in duration-500">
      <h1 className="text-4xl font-extrabold mb-8 tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-400 dark:to-purple-400 drop-shadow-sm">
        Study Planner
      </h1>
      <ScheduleForm addTask={addTask} />
      <TaskList
        tasks={tasks}
        removeTask={(idx) => removeTask(idx, tasks[idx])}
        markDone={(idx) => markDone(idx, tasks[idx])}
      />
    </div>
  );
}
