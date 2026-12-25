
import React from "react";
import PropTypes from "prop-types";

export default function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  compact = false,
}) {
  return (
    <div
      className={`bg-white dark:bg-[#111827] ${
        compact ? "p-6 min-h-[180px]" : "p-8 md:p-12 min-h-[280px]"
      } rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm flex flex-col items-center justify-center text-center transition-colors duration-300`}
      role="status"
    >
      {icon && (
        <div
          className={`${
            compact ? "w-14 h-14 mb-4" : "w-20 h-20 mb-6"
          } bg-primary-50 dark:bg-primary-900/20 rounded-full flex items-center justify-center`}
          aria-hidden="true"
        >
          {icon}
        </div>
      )}

      <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200 mb-2">
        {title}
      </h2>

      {description && (
        <p className="text-gray-500 dark:text-gray-400 max-w-md">
          {description}
        </p>
      )}

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-5 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 dark:focus:ring-offset-[#111827]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

EmptyState.propTypes = {
  icon: PropTypes.node,
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  actionLabel: PropTypes.string,
  onAction: PropTypes.func,
  compact: PropTypes.bool,
};
