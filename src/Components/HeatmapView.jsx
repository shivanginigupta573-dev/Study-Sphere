import ReactCalendarHeatmap from "react-calendar-heatmap";
import "react-calendar-heatmap/dist/styles.css";
import { getLocalStartOfDay } from "../utils/dateUtils";

export default function HeatmapView({ values }) {
  const endDate = getLocalStartOfDay();
  const startDate = new Date(
    endDate.getFullYear(),
    endDate.getMonth(),
    endDate.getDate() - 89
  );

  return (
    <div className="w-full">
      {!values || values.every((value) => !value || value.count === 0) ? (
        <div className="flex flex-col items-center justify-center text-center py-10 px-4 border border-dashed border-gray-200 dark:border-gray-700 rounded-xl">
          <div className="w-14 h-14 rounded-full bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center mb-4">
            <svg
              className="w-7 h-7 text-primary-600 dark:text-primary-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>

          <h3 className="font-semibold text-gray-800 dark:text-gray-200">
            No study activity yet
          </h3>

          <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 max-w-sm">
            Complete your first study session to start building your activity
            history.
          </p>
        </div>
      ) : (
        <ReactCalendarHeatmap
          startDate={startDate}
          endDate={endDate}
          values={values}
          showWeekdayLabels={false}
          classForValue={(value) => {
            if (!value || value.count === 0) return "heat-0";
            if (value.count <= 1) return "heat-1";
            if (value.count <= 2) return "heat-2";
            if (value.count <= 3) return "heat-3";
            return "heat-4";
          }}
        />
      )}

      <style>{`
        .react-calendar-heatmap text {
          fill: #6b7280;
          font-size: 10px;
        }

        .react-calendar-heatmap rect {
          rx: 3px;
          ry: 3px;
        }

        /* Light Mode – Primary scale */
        rect.heat-0 { fill: #f3f4f6 !important; }
        rect.heat-1 { fill: #c4ded0 !important; }
        rect.heat-2 { fill: #9ac5b2 !important; }
        rect.heat-3 { fill: #4b8b74 !important; }
        rect.heat-4 { fill: #31594b !important; }

        /* Dark Mode – Primary scale */
        html.dark .react-calendar-heatmap text { fill: #9ca3af; }
        html.dark rect.heat-0 { fill: #1f2937 !important; }
        html.dark rect.heat-1 { fill: #223b33 !important; }
        html.dark rect.heat-2 { fill: #28473d !important; }
        html.dark rect.heat-3 { fill: #3a6f5d !important; }
        html.dark rect.heat-4 { fill: #6ca891 !important; }

        .react-calendar-heatmap rect:hover {
          stroke: #3a6f5d;
          stroke-width: 1px;
          transition: all 0.2s ease-in-out;
        }
      `}</style>
    </div>
  );
}
