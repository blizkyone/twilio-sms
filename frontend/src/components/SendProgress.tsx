import type { BulkSmsResponse } from "../types";

interface SendProgressProps {
  isSending: boolean;
  result: BulkSmsResponse | null;
  error: string | null;
}

export function SendProgress({ isSending, result, error }: SendProgressProps) {
  if (!isSending && !result && !error) {
    return null;
  }

  if (isSending) {
    return (
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-6">
        <div className="flex items-center gap-4">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
          <div>
            <h3 className="font-medium text-blue-700">Sending SMS...</h3>
            <p className="text-blue-600 text-sm">
              Please wait while we send your messages
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 mb-6">
        <div className="flex items-center gap-3">
          <span className="text-2xl">❌</span>
          <div>
            <h3 className="font-medium text-red-700">Send Failed</h3>
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (result) {
    const { stats } = result;
    const successRate =
      stats.total > 0 ? ((stats.sent / stats.total) * 100).toFixed(1) : "0";

    return (
      <div className="bg-green-50 border border-green-200 rounded-xl p-6 mb-6">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-2xl">✅</span>
          <div>
            <h3 className="font-medium text-green-700">
              SMS Sent Successfully
            </h3>
            <p className="text-green-600 text-sm">
              {stats.sent} of {stats.total} messages sent ({successRate}%)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="bg-white rounded-lg p-3">
            <div className="text-2xl font-bold text-gray-800">
              {stats.total}
            </div>
            <div className="text-xs text-gray-500">Total</div>
          </div>
          <div className="bg-white rounded-lg p-3">
            <div className="text-2xl font-bold text-green-600">
              {stats.sent}
            </div>
            <div className="text-xs text-gray-500">Successful</div>
          </div>
          <div className="bg-white rounded-lg p-3">
            <div className="text-2xl font-bold text-red-600">
              {stats.failed}
            </div>
            <div className="text-xs text-gray-500">Failed</div>
          </div>
        </div>

        {stats.failed > 0 && result.results && (
          <div className="mt-4">
            <h4 className="font-medium text-red-700 mb-2">Failed Messages:</h4>
            <div className="max-h-32 overflow-y-auto bg-white rounded-lg p-3">
              {result.results
                .filter((r) => !r.success)
                .slice(0, 10)
                .map((r, i) => (
                  <div key={i} className="text-sm text-gray-700 py-1">
                    <span className="font-mono">{r.to}</span>
                    <span className="text-red-500 ml-2">{r.error}</span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}
