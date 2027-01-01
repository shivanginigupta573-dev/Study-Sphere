
import ReactCalendarHeatmap from "react-calendar-heatmap";
import "react-calendar-heatmap/dist/styles.css";
import { getLocalStartOfDay } from "../utils/dateUtils";

export default function HeatmapView({ values = [] }) {
  const today = getLocalStartOfDay();

  // Show the latest 365 days instead of only the current calendar year.
  const startDate = new Date(today);
  startDate.setDate(startDate.getDate() - 364);

  const parseLocalDate = (value) => {
    if (typeof value !== "string") return new Date(value);

    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (match) {
      const [, year, month, day] = match;
      return new Date(Number(year), Number(month) - 1, Number(day));
    }

    return new Date(value);
  };

  const activityValues = values.filter((value) => {
    const date = parseLocalDate(value.date);

    if (Number.isNaN(date.getTime())) return false;

    const localDate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate()
    );

    return localDate >= startDate && localDate <= today;
  });

  return (
    <div className="heatmap-view w-full overflow-x-auto">
      <ReactCalendarHeatmap
        startDate={startDate}
        endDate={today}
        values={activityValues}
        gutterSize={4}
        showMonthLabels={true}
        showWeekdayLabels={true}
        classForValue={(value) => {
          if (!value || value.count === 0) return "heat-0";
          if (value.count <= 1) return "heat-1";
          if (value.count <= 2) return "heat-2";
          if (value.count <= 3) return "heat-3";
          return "heat-4";
        }}
        titleForValue={(value) =>
          value
            ? `${value.date}: ${value.count} activities`
            : "No activity"
        }
      />

      <style>{`
        .heatmap-view .react-calendar-heatmap {
          width: 100%;
          min-width: 650px;
        }

        .heatmap-view .react-calendar-heatmap text {
          fill: #64748b;
          font-size: 10px;
        }

        .heatmap-view .react-calendar-heatmap rect {
          rx: 3px;
          ry: 3px;
          stroke: transparent;
          stroke-width: 1px;
          transition: fill 0.2s ease, stroke 0.2s ease,
            opacity 0.2s ease;
        }

        .heatmap-view rect.heat-0 {
          fill: #f1f5f9 !important;
        }

        .heatmap-view rect.heat-1 {
          fill: #dbeafe !important;
        }

        .heatmap-view rect.heat-2 {
          fill: #93c5fd !important;
        }

        .heatmap-view rect.heat-3 {
          fill: #3b82f6 !important;
        }

        .heatmap-view rect.heat-4 {
          fill: #1d4ed8 !important;
        }

        .heatmap-view .react-calendar-heatmap rect:hover {
          stroke: #1e40af;
          stroke-width: 2px;
          opacity: 0.85;
          cursor: pointer;
        }

        html.dark .heatmap-view text {
          fill: #cbd5e1;
        }

        html.dark .heatmap-view rect.heat-0 {
          fill: #1e293b !important;
        }

        html.dark .heatmap-view rect.heat-1 {
          fill: #1e3a5f !important;
        }

        html.dark .heatmap-view rect.heat-2 {
          fill: #1d4ed8 !important;
        }

        html.dark .heatmap-view rect.heat-3 {
          fill: #2563eb !important;
        }

        html.dark .heatmap-view rect.heat-4 {
          fill: #60a5fa !important;
        }

        html.dark .heatmap-view rect:hover {
          stroke: #93c5fd;
        }
      `}</style>
    </div>
  );
}
