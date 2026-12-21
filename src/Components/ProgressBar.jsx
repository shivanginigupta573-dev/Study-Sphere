import React from "react";
import { calculateProgress } from "../utils/calcStats";

export default function ProgressBar({ title, value, max, valueLabel }) {
  const { percent } = calculateProgress(value, max);
  return (
    <div className="p-3 rounded bg-white/40 dark:bg-gray-800/60 border">
      <div className="flex justify-between gap-2 mb-2">
        <div>{title}</div>
        <div className="text-sm text-gray-500">
          {valueLabel ? `${valueLabel} (${percent}%)` : `${percent}%`}
        </div>
      </div>
      <div className="w-full h-3 bg-gray-200 dark:bg-gray-700 rounded overflow-hidden">
        <div style={{ width: `${percent}%` }} className="h-3 bg-emerald-500 rounded transition-all duration-300"></div>
      </div>
    </div>
  );
}
