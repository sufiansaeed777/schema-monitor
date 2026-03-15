"use client";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 max-w-md text-center">
        <div className="text-red-400 text-4xl mb-4">!</div>
        <h2 className="text-xl font-semibold text-white mb-2">Something went wrong</h2>
        <p className="text-gray-400 text-sm mb-6">
          {error.message || "An unexpected error occurred. Please try again."}
        </p>
        <button
          onClick={reset}
          className="bg-emerald-500 hover:bg-emerald-600 px-6 py-2 rounded-lg font-medium text-white transition"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}
