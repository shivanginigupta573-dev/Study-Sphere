import React from "react";
import { Link } from "react-router-dom";
import { Compass, LayoutDashboard, Home as HomeIcon } from "lucide-react";

export default function NotFound() {
  return (
    <div className="animate-in fade-in duration-500 max-w-3xl mx-auto w-full py-10 px-4">
      <div className="bg-white dark:bg-[#111827] p-8 sm:p-12 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm flex flex-col items-center justify-center text-center transition-colors duration-500 min-h-[420px]">
        <div
          className="w-20 h-20 bg-primary-50 dark:bg-primary-900/20 rounded-full flex items-center justify-center mb-6"
          aria-hidden="true"
        >
          <Compass className="w-10 h-10 text-primary-600 dark:text-primary-400" />
        </div>
        <p className="text-sm font-semibold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-2">
          404 · Page Not Found
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 mb-3 tracking-tight">
          Looks like you wandered off the study plan
        </h1>
        <p className="text-gray-500 dark:text-gray-400 max-w-md mb-8">
          The page you are looking for does not exist or may have been moved. Head back to your dashboard to stay on track.
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
          <Link
            to="/dashboard"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <HomeIcon className="w-4 h-4" aria-hidden="true" />
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
