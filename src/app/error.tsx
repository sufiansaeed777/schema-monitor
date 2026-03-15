"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4">
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 max-w-md text-center">
        <div className="text-red-400 text-4xl mb-4">!</div>
        <h2 className="text-xl font-semibold text-white mb-2">Something went wrong</h2>
        <p className="text-gray-400 text-sm mb-6">
          {error.message || "An unexpected error occurred."}
        </p>
        <div className="flex gap-3 justify-center">
          <button
            onClick={reset}
            className="bg-emerald-500 hover:bg-emerald-600 px-6 py-2 rounded-lg font-medium text-white transition"
          >
            Try Again
          </button>
          <a
            href="/"
            className="bg-gray-800 hover:bg-gray-700 px-6 py-2 rounded-lg font-medium text-white transition"
          >
            Go Home
          </a>
        </div>
      </div>
    </div>
  );
}
