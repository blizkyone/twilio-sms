import type {
  BulkSmsResponse,
  PreviewResponse,
  StatusResponse,
} from "../types";

const API_BASE = import.meta.env.VITE_API_URL || "";

// Token getter function - will be set by the App component
let tokenGetter: (() => Promise<string | null>) | null = null;

/**
 * Set the token getter function (called from App component with useAuth)
 */
export function setTokenGetter(getter: () => Promise<string | null>) {
  tokenGetter = getter;
}

/**
 * Get auth token from Clerk (if available)
 */
async function getAuthHeaders(): Promise<HeadersInit> {
  let token: string | null = null;

  // Try the token getter first (set via useAuth hook)
  if (tokenGetter) {
    token = await tokenGetter();
  }

  // Fallback to window.Clerk
  if (!token) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    token = await (window as any).Clerk?.session?.getToken();
  }

  if (token) {
    return {
      Authorization: `Bearer ${token}`,
    };
  }

  return {};
}

/**
 * Check Twilio status
 */
export async function checkStatus(): Promise<StatusResponse> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE}/api/sms/status`, { headers });

  if (!response.ok) {
    throw new Error("Failed to check status");
  }

  return response.json();
}

/**
 * Preview phone numbers from uploaded file
 * Sends the file directly and returns parsed results
 */
export async function previewFile(file: File): Promise<PreviewResponse> {
  const authHeaders = await getAuthHeaders();
  const formData = new FormData();
  formData.append("file", file);
  formData.append("filename", file.name);

  const response = await fetch(`${API_BASE}/api/sms/preview`, {
    method: "POST",
    headers: authHeaders,
    body: formData,
  });

  const result = await response.json();

  if (!response.ok || result.error) {
    throw new Error(result.error || "Preview failed");
  }

  return result;
}

/**
 * Download report as Markdown
 */
export async function downloadReport(): Promise<void> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE}/api/sms/report`, { headers });

  if (!response.ok) {
    throw new Error("Failed to download report");
  }

  const result = await response.json();

  if (result.error) {
    throw new Error(result.error);
  }

  // Create blob from report markdown
  const blob = new Blob([result.report], { type: "text/markdown" });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = result.filename ||
    `report_${new Date().toISOString().slice(0, 10)}.md`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

/**
 * Download parsing report as Markdown (before sending)
 */
export async function downloadParseReport(): Promise<void> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE}/api/sms/parse-report`, { headers });

  if (!response.ok) {
    throw new Error("Failed to download report");
  }

  const result = await response.json();

  if (result.error) {
    throw new Error(result.error);
  }

  // Create blob from report markdown
  const blob = new Blob([result.report], { type: "text/markdown" });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = result.filename ||
    `parse-report_${new Date().toISOString().slice(0, 10)}.md`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

/**
 * Send bulk SMS to provided phone numbers
 */
export async function sendBulkSms(
  phones: string[],
  message: string,
): Promise<BulkSmsResponse> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE}/api/sms/send`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ phones, message }),
  });

  const result = await response.json();

  if (!response.ok || result.error) {
    throw new Error(result.error || "Send failed");
  }

  return result;
}

/**
 * Send single SMS
 */
export async function sendSingleSms(
  phone: string,
  message: string,
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE}/api/sms/send-single`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ to: phone, message }),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Send failed");
  }

  return result;
}
