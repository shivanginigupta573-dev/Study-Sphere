
import React from "react";
import { Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import EmptyState from "./EmptyState";

ChartJS.register(ArcElement, Tooltip, Legend);

export default function DonutChart({ data }) {
  // Show an empty state when there is no meaningful study data.
  if (!data || data.length === 0 || data.every((item) => !item.percent || item.percent <= 0)) {
    return (
      <EmptyState
        icon={<span className="text-2xl">📊</span>}
        title="No study data yet"
        description="Complete a study session to see your subject-wise progress here."
        compact
      />
    );
  }

  const labels = data.map((item) => item.subject);
  const values = data.map((item) => item.percent);

  const colors = ["#06b6d4", "#8b5cf6", "#f97316", "#ef4444", "#10b981"];

  const dataset = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: colors.slice(0, values.length),
      },
    ],
  };

  return (
    <div className="p-4 rounded bg-white/40 dark:bg-gray-800/60 border dark:border-gray-700">
      <Doughnut data={dataset} />
    </div>
  );
}
