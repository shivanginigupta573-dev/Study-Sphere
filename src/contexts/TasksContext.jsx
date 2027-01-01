import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { getTodayLocalDate } from "../utils/dateUtils";
import {
  LOGS_STORAGE_KEY,
  TASKS_STORAGE_KEY,
  inspectInitialTaskState,
  isValidTaskId,
  tasksReducer,
  writeStoredArray,
} from "../utils/taskState";

const TasksContext = createContext(undefined);

function getBrowserStorage() {
  return typeof window !== "undefined" ? window.localStorage : undefined;
}

export function TasksProvider({ children }) {
  const [initialMeta] = useState(() =>
    inspectInitialTaskState(getBrowserStorage())
  );
  const [state, dispatch] = useReducer(tasksReducer, initialMeta.state);

  const tasksRef = useRef(state.tasks);
  const logsRef = useRef(state.logs);

  useEffect(() => {
    tasksRef.current = state.tasks;
  }, [state.tasks]);

  useEffect(() => {
    logsRef.current = state.logs;
  }, [state.logs]);

  useEffect(() => {
    if (
      state.tasks === initialMeta.state.tasks &&
      !initialMeta.shouldPersistTasks
    ) {
      return;
    }
    writeStoredArray(getBrowserStorage(), TASKS_STORAGE_KEY, state.tasks);
  }, [state.tasks, initialMeta]);

  useEffect(() => {
    if (
      state.logs === initialMeta.state.logs &&
      !initialMeta.shouldPersistLogs
    ) {
      return;
    }
    writeStoredArray(getBrowserStorage(), LOGS_STORAGE_KEY, state.logs);
  }, [state.logs, initialMeta]);

  const addTask = useCallback((task) => {
    dispatch({
      type: "ADD_TASK",
      payload: { task, now: new Date() },
    });
  }, []);

  const removeTask = useCallback((index, expectedTask) => {
    const target = expectedTask ?? tasksRef.current[index];
    if (!target || typeof target !== "object") {
      return;
    }

    dispatch({
      type: "REMOVE_TASK",
      payload: { taskId: target.id, index, expectedTask: target },
    });
  }, []);

  const markDone = useCallback((index, expectedTask) => {
    const target = expectedTask ?? tasksRef.current[index];
    if (!target || typeof target !== "object") {
      return;
    }

    const taskId = target.id;
    const hasTaskId = isValidTaskId(taskId);

    const alreadyCompleted =
      hasTaskId && logsRef.current.some((entry) => entry?.taskId === taskId);
    if (alreadyCompleted) {
      return;
    }

    const hasMatchingTask = hasTaskId
      ? tasksRef.current.some((task) => task?.id === taskId)
      : Number.isInteger(index) &&
        index >= 0 &&
        index < tasksRef.current.length &&
        tasksRef.current[index] === target;

    if (!hasMatchingTask) {
      return;
    }

    dispatch({
      type: "MARK_DONE",
      payload: { taskId, index, expectedTask: target, now: new Date() },
    });

    toast.success(
      "Session logged for analytics!",
      hasTaskId ? { id: `task-done-${taskId}` } : undefined
    );
  }, []);

  const logSession = useCallback(
    (subject, minutes, date = getTodayLocalDate()) => {
      dispatch({
        type: "LOG_SESSION",
        payload: { subject, minutes, date, now: new Date() },
      });
    },
    []
  );

  const replaceState = useCallback((tasks, logs) => {
    dispatch({
      type: "REPLACE_STATE",
      payload: { tasks, logs },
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
      replaceState,
    }),
    [state.tasks, state.logs, addTask, removeTask, markDone, logSession, replaceState]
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
