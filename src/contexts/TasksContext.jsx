import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from "react";
import { toast } from "sonner";
import { getTodayLocalDate } from "../utils/dateUtils";
import {
  LOGS_STORAGE_KEY,
  TASKS_STORAGE_KEY,
  loadInitialTaskState,
  tasksReducer,
  writeStoredArray,
} from "../utils/taskState";

const TasksContext = createContext(undefined);

function getBrowserStorage() {
  return typeof window !== "undefined" ? window.localStorage : undefined;
}

export function TasksProvider({ children }) {
  const [state, dispatch] = useReducer(tasksReducer, undefined, () =>
    loadInitialTaskState(getBrowserStorage())
  );

  const tasksRef = useRef(state.tasks);
  const completedTaskRefs = useRef(new WeakSet());

  useEffect(() => {
    tasksRef.current = state.tasks;
  }, [state.tasks]);

  useEffect(() => {
    writeStoredArray(getBrowserStorage(), TASKS_STORAGE_KEY, state.tasks);
  }, [state.tasks]);

  useEffect(() => {
    writeStoredArray(getBrowserStorage(), LOGS_STORAGE_KEY, state.logs);
  }, [state.logs]);

  const addTask = useCallback((task) => {
    dispatch({
      type: "ADD_TASK",
      payload: { task, now: new Date() },
    });
  }, []);

  const removeTask = useCallback((index, expectedTask) => {
    const target = expectedTask ?? tasksRef.current[index];
    if (!target) {
      return;
    }

    dispatch({
      type: "REMOVE_TASK",
      payload: { index, expectedTask: target },
    });
  }, []);

  const markDone = useCallback((index, expectedTask) => {
    const target = expectedTask ?? tasksRef.current[index];
    if (!target) {
      return;
    }

    if (typeof target === "object") {
      if (completedTaskRefs.current.has(target)) {
        return;
      }
      completedTaskRefs.current.add(target);
    }

    dispatch({
      type: "MARK_DONE",
      payload: { index, expectedTask: target, now: new Date() },
    });
    toast.success("Session logged for analytics!");
  }, []);

  const logSession = useCallback((subject, minutes, date = getTodayLocalDate()) => {
    dispatch({
      type: "LOG_SESSION",
      payload: { subject, minutes, date, now: new Date() },
    });
  }, []);

  const value = useMemo(
    () => ({
      tasks: state.tasks,
      logs: state.logs,
      addTask,
      removeTask,
      markDone,
      logSession,
    }),
    [state.tasks, state.logs, addTask, removeTask, markDone, logSession]
  );

  return (
    <TasksContext.Provider value={value}>
      {children}
    </TasksContext.Provider>
  );
}

export function useTasks() {
  const context = useContext(TasksContext);
  if (context === undefined) {
    throw new Error("useTasks must be used within a TasksProvider");
  }
  return context;
}
