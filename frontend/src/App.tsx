import { useState, useEffect } from "react";
import { useAuth } from "@clerk/clerk-react";
import {
  FileUpload,
  StatsCards,
  PhoneTabs,
  MessageComposer,
  SendProgress,
  AuthWrapper,
  UserMenu,
} from "./components";
import {
  checkStatus,
  sendBulkSms,
  downloadReport,
  downloadParseReport,
  setTokenGetter,
} from "./api/client";
import type { PreviewResponse, BulkSmsResponse, StatusResponse } from "./types";

function Dashboard() {
  // useAuth is safe here because Dashboard is always inside ClerkProvider via AuthWrapper
  const { getToken, isSignedIn, isLoaded } = useAuth();

  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [validPhones, setValidPhones] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendResult, setSendResult] = useState<BulkSmsResponse | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  // Set up token getter for API client
  useEffect(() => {
    if (getToken) {
      setTokenGetter(getToken);
    }
  }, [getToken]);

  // Check Twilio status on mount (after auth is ready)
  useEffect(() => {
    if (isLoaded && isSignedIn) {
      checkStatus().then(setStatus).catch(console.error);
    }
  }, [isLoaded, isSignedIn]);

  // Called when file is processed by FileUpload component
  const handleFileProcessed = (result: PreviewResponse, name: string) => {
    setFileName(name);
    setPreview(result);
    setValidPhones(result.validPhones || []);
    setSendResult(null);
    setSendError(null);
  };

  const handleSend = async () => {
    if (validPhones.length === 0 || !message.trim()) return;

    setIsSending(true);
    setSendResult(null);
    setSendError(null);

    // Combine title and message
    const fullMessage = title.trim()
      ? `${title.trim()}\n\n${message}`
      : message;

    try {
      // Send phones array directly - no file path needed
      const result = await sendBulkSms(validPhones, fullMessage);
      setSendResult(result);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Send failed");
    } finally {
      setIsSending(false);
    }
  };

  const handleDownloadReport = async () => {
    try {
      await downloadReport();
    } catch (err) {
      console.error("Download failed:", err);
    }
  };

  const handleDownloadParseReport = async () => {
    try {
      await downloadParseReport();
    } catch (err) {
      console.error("Download failed:", err);
    }
  };

  const canSend =
    validPhones.length > 0 && message.trim().length > 0 && !isSending;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-3xl">📱</span>
            <div>
              <h1 className="text-xl font-bold text-gray-800">
                Twilio SMS Sender
              </h1>
              <p className="text-sm text-gray-500">
                Bulk SMS from CSV/XLSX files
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {status && (
              <span
                className={`
                px-3 py-1 rounded-full text-sm font-medium
                ${
                  status.status === "ok"
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-700"
                }
              `}
              >
                {status.status === "ok" ? "✓ Twilio Ready" : "⚠ Not Configured"}
              </span>
            )}
            <UserMenu />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* File Upload */}
        <FileUpload
          onFileProcessed={handleFileProcessed}
          isLoading={isLoading}
        />

        {/* File Info */}
        {fileName && (
          <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-2xl">📄</span>
              <div>
                <p className="font-medium text-gray-800">{fileName}</p>
                {preview && (
                  <p className="text-sm text-gray-500">
                    {validPhones.length.toLocaleString()} valid phone numbers
                    found
                  </p>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              {preview && (
                <button
                  onClick={handleDownloadParseReport}
                  className="px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors text-sm font-medium"
                >
                  📋 Parse Report
                </button>
              )}
              {sendResult && (
                <button
                  onClick={handleDownloadReport}
                  className="px-4 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors text-sm font-medium"
                >
                  📥 Send Report
                </button>
              )}
            </div>
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent mx-auto mb-4"></div>
            <p className="text-gray-600">Analyzing file...</p>
          </div>
        )}

        {/* Stats & Preview */}
        {preview && preview.stats && (
          <>
            <StatsCards
              stats={preview.stats}
              uniqueCount={validPhones.length}
            />

            <PhoneTabs preview={preview} phoneNumbers={validPhones} />
          </>
        )}

        {/* Message Composer */}
        {validPhones.length > 0 && (
          <>
            <div className="mt-6">
              <MessageComposer
                message={message}
                title={title}
                onChange={setMessage}
                onTitleChange={setTitle}
                disabled={isSending}
              />
            </div>

            <SendProgress
              isSending={isSending}
              result={sendResult}
              error={sendError}
            />

            {/* Send Button */}
            <div className="flex justify-end mt-4">
              <button
                onClick={handleSend}
                disabled={!canSend}
                className={`
                  px-8 py-4 rounded-xl font-bold text-lg
                  transition-all duration-200
                  ${
                    canSend
                      ? "bg-blue-600 text-white hover:bg-blue-700 shadow-lg hover:shadow-xl"
                      : "bg-gray-200 text-gray-400 cursor-not-allowed"
                  }
                `}
              >
                {isSending ? (
                  <span className="flex items-center gap-2">
                    <span className="animate-spin">⏳</span>
                    Sending...
                  </span>
                ) : (
                  <span>📤 Send {validPhones.length.toLocaleString()} SMS</span>
                )}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function App() {
  return (
    <AuthWrapper>
      <Dashboard />
    </AuthWrapper>
  );
}

export default App;
