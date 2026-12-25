
import React from "react";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from "chart.js";
import EmptyState from "./EmptyState";

ChartJS.register(
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

export default function LineChart({ data }) {
  if (!data || data.length === 0 || data.every((item) => !item.hours || item.hours <= 0)) {
    return (
      <EmptyState
        icon={<span className="text-2xl">📈</span>}
        title="No weekly activity yet"
        description="Log a study session to see your weekly study hours here."
        compact
      />
    );
  }

  const labels = data.map((item) => item.date.slice(5));

  const dataset = {
    labels,
    datasets: [
      {
        label: "Hours",
        data: data.map((item) => item.hours),
        fill: false,
        borderColor: "#06b6d4",
        tension: 0.3,
      },
    ],
  };

  return (
    <div className="p-4 rounded bg-white/40 dark:bg-gray-800/60 border dark:border-gray-700">
      <Line data={dataset} />
    </div>
  );
}
