import Twilio from "twilio";

const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
const fromNumber = Deno.env.get("TWILIO_PHONE_NUMBER");

if (!accountSid || !authToken || !fromNumber) {
  console.warn("⚠️ Twilio credentials not fully configured");
}

const client = accountSid && authToken ? Twilio(accountSid, authToken) : null;

export interface SmsResult {
  to: string;
  success: boolean;
  messageId?: string;
  error?: string;
}

export async function sendSms(to: string, message: string): Promise<SmsResult> {
  if (!client || !fromNumber) {
    return {
      to,
      success: false,
      error: "Twilio not configured",
    };
  }

  try {
    const result = await client.messages.create({
      body: message,
      from: fromNumber,
      to: to,
    });

    return {
      to,
      success: true,
      messageId: result.sid,
    };
  } catch (error) {
    return {
      to,
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function sendBulkSms(
  phones: string[],
  message: string,
): Promise<SmsResult[]> {
  const results: SmsResult[] = [];
  const RATE_LIMIT_DELAY = 100; // 100ms between messages

  for (const phone of phones) {
    const result = await sendSms(phone, message);
    results.push(result);

    // Rate limiting
    await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_DELAY));
  }

  return results;
}
