import { Request, ServerRoute } from "@hapi/hapi";
import { sendBulkSms, sendSms, SmsResult } from "../services/twilio.ts";
import { parseCsv } from "../services/csv.ts";
import { parseXlsx } from "../services/xlsx.ts";
import { generateSendReport } from "../services/reportGenerator.ts";
import { ParseResult } from "../types/index.ts";

let lastParseResult: ParseResult | null = null;
let lastSendResult: { results: SmsResult[]; message: string } | null = null;

// Helper to extract file data from Hapi payload
// deno-lint-ignore no-explicit-any
function extractFileData(
  filePayload: any,
): { filename: string; data: Uint8Array } | null {
  if (!filePayload) return null;

  // Get filename
  const filename = filePayload.hapi?.filename ||
    filePayload.filename ||
    "uploaded_file";

  // Get file data - could be Uint8Array, Buffer, or array of numbers
  let data: Uint8Array;

  if (filePayload._data) {
    if (filePayload._data instanceof Uint8Array) {
      data = filePayload._data;
    } else if (Array.isArray(filePayload._data)) {
      data = new Uint8Array(filePayload._data);
    } else if (
      filePayload._data.data && Array.isArray(filePayload._data.data)
    ) {
      data = new Uint8Array(filePayload._data.data);
    } else {
      return null;
    }
  } else if (filePayload instanceof Uint8Array) {
    data = filePayload;
  } else if (Array.isArray(filePayload)) {
    data = new Uint8Array(filePayload);
  } else {
    return null;
  }

  return { filename, data };
}

// Helper to parse file data directly
function parseFileData(filename: string, data: Uint8Array): ParseResult {
  const lowerFilename = filename.toLowerCase();

  if (lowerFilename.endsWith(".csv")) {
    const text = new TextDecoder().decode(data);
    return parseCsv(text);
  } else if (
    lowerFilename.endsWith(".xlsx") || lowerFilename.endsWith(".xls")
  ) {
    return parseXlsx(data);
  } else {
    throw new Error("Unsupported file type. Please upload a CSV or XLSX file.");
  }
}

export const smsRoutes: ServerRoute[] = [
  {
    method: "GET",
    path: "/api/sms/status",
    handler: () => {
      return {
        status: "ok",
        message: "SMS API is running",
        authEnabled: !!Deno.env.get("CLERK_ISSUER"),
      };
    },
  },
  {
    method: "POST",
    path: "/api/sms/preview",
    options: {
      payload: {
        output: "data",
        parse: true,
        allow: "multipart/form-data",
        multipart: true,
        maxBytes: 52428800,
      },
    },
    handler: async (request: Request) => {
      const payload = request.payload as Record<string, unknown>;

      if (!payload || !payload.file) {
        return { error: "No file uploaded" };
      }

      // Get filename from separate form field (since output: "data" doesn't preserve metadata)
      const filename = (payload.filename as string) || "uploaded_file";
      console.log("Received filename:", filename);

      // Convert file payload to Uint8Array
      const filePayload = payload.file;
      let data: Uint8Array;

      console.log("File payload type:", typeof filePayload);
      console.log("File payload constructor:", filePayload?.constructor?.name);
      console.log("Is Uint8Array:", filePayload instanceof Uint8Array);
      console.log(
        "Is Buffer:",
        typeof Buffer !== "undefined" && filePayload instanceof Buffer,
      );

      if (filePayload instanceof Uint8Array) {
        data = filePayload;
        console.log("Used Uint8Array directly, length:", data.length);
      } else if (filePayload instanceof ArrayBuffer) {
        data = new Uint8Array(filePayload);
        console.log("Converted from ArrayBuffer, length:", data.length);
      } else if (
        typeof Buffer !== "undefined" && filePayload instanceof Buffer
      ) {
        // Node.js Buffer
        data = new Uint8Array(filePayload);
        console.log("Converted from Buffer, length:", data.length);
      } else if (typeof filePayload === "object" && filePayload !== null) {
        // It's likely a Buffer-like object with numeric indices or has a buffer property
        if (
          "buffer" in filePayload && filePayload.buffer instanceof ArrayBuffer
        ) {
          data = new Uint8Array(filePayload.buffer as ArrayBuffer);
          console.log("Converted from buffer property, length:", data.length);
        } else {
          const arr = Object.values(filePayload as Record<string, number>)
            .filter((v) => typeof v === "number");
          data = new Uint8Array(arr);
          console.log("Converted from object values, length:", data.length);
        }
      } else {
        console.log("Could not determine file data format");
        return { error: "Could not read file data" };
      }

      console.log("First 20 bytes:", Array.from(data.slice(0, 20)));

      try {
        const result = parseFileData(filename, data);
        lastParseResult = result;

        return {
          success: true,
          fileName: filename,
          validPhones: result.validPhones,
          invalidEntries: result.invalidEntries,
          emptyEntries: result.emptyEntries,
          duplicateEntries: result.duplicateEntries,
          missingCodeEntries: result.missingCodeEntries,
          warningEntries: result.warningEntries,
          totalNumbers: result.stats.valid,
          stats: {
            total: result.stats.total,
            valid: result.stats.valid,
            invalid: result.stats.invalid,
            empty: result.stats.empty,
            duplicates: result.stats.duplicates,
            missingCode: result.stats.missingCode,
            warnings: result.stats.warnings,
          },
        };
      } catch (err) {
        return {
          error: err instanceof Error ? err.message : "Failed to parse file",
        };
      }
    },
  },
  {
    method: "GET",
    path: "/api/sms/report",
    handler: () => {
      if (!lastSendResult) {
        return { error: "No report available. Send messages first." };
      }

      const report = generateSendReport(
        lastSendResult.results,
        lastSendResult.message,
      );

      return {
        report,
        filename: `sms-report-${new Date().toISOString().split("T")[0]}.md`,
      };
    },
  },
  {
    method: "GET",
    path: "/api/sms/parse-report",
    handler: () => {
      if (!lastParseResult) {
        return { error: "No parse results available. Upload a file first." };
      }

      const now = new Date();
      const dateStr = now.toISOString().split("T")[0];
      const timeStr = now.toTimeString().split(" ")[0];

      let report = `# Phone Number Issues Report

**Date:** ${dateStr}  
**Time:** ${timeStr}

Use this report to fix issues in your original file.

---

## Summary

| Metric | Count |
|--------|-------|
| ✅ Valid Numbers | ${lastParseResult.stats.valid} |
| ❌ Invalid Entries | ${lastParseResult.stats.invalid} |
| 🔢 Missing Country Code | ${lastParseResult.stats.missingCode} |
| ⚠️ +521 Format (needs update) | ${lastParseResult.stats.warnings} |
| 🔁 Duplicates | ${lastParseResult.stats.duplicates} |
| 🔲 Empty Cells | ${lastParseResult.stats.empty} |

---

## ❌ Invalid Entries (${lastParseResult.invalidEntries.length})

${
        lastParseResult.invalidEntries.length > 0
          ? `These entries have invalid phone formats and need to be corrected:

| Cell | Current Value | Issue |
|------|---------------|-------|
${
            lastParseResult.invalidEntries.map((e) =>
              `| ${e.sheetName}!${e.cell} | \`${e.value}\` | ${e.reason} |`
            ).join("\n")
          }`
          : "✓ No invalid entries"
      }

---

## 🔢 Missing Country Code (${lastParseResult.missingCodeEntries.length})

${
        lastParseResult.missingCodeEntries.length > 0
          ? `These entries need a country code prefix (+1 for USA/Canada, +52 for Mexico):

| Cell | Current Value | Suggested Fix |
|------|---------------|---------------|
${
            lastParseResult.missingCodeEntries.map((e) =>
              `| ${e.sheetName}!${e.cell} | \`${e.value}\` | Add +1 or +52 prefix |`
            ).join("\n")
          }`
          : "✓ No entries missing country code"
      }

---

## ⚠️ +521 Format - Should be +52 (${lastParseResult.warningEntries.length})

${
        lastParseResult.warningEntries.length > 0
          ? `These numbers use the old +521 Mexico mobile format. They work but should be updated to +52:

| Cell | Current Value | Suggested Fix |
|------|---------------|---------------|
${
            lastParseResult.warningEntries.map((e) => {
              const fixed = e.value.replace(/\+521/, "+52");
              return `| ${e.sheetName}!${e.cell} | \`${e.value}\` | \`${fixed}\` |`;
            }).join("\n")
          }`
          : "✓ No +521 format entries"
      }

---

## 🔁 Duplicates (${lastParseResult.duplicateEntries.length})

${
        lastParseResult.duplicateEntries.length > 0
          ? `These are duplicate phone numbers (only the first occurrence will be used):

| Cell | Value |
|------|-------|
${
            lastParseResult.duplicateEntries.map((e) =>
              `| ${e.sheetName}!${e.cell} | \`${e.value}\` |`
            ).join("\n")
          }`
          : "✓ No duplicates"
      }

---

## 🔲 Empty Cells (${lastParseResult.emptyEntries.length})

${
        lastParseResult.emptyEntries.length > 0
          ? `These cells are empty:

| Cell |
|------|
${
            lastParseResult.emptyEntries.map((e) =>
              `| ${e.sheetName}!${e.cell} |`
            ).join("\n")
          }`
          : "✓ No empty cells"
      }
`;

      return {
        report,
        filename: `parse-report-${dateStr}.md`,
      };
    },
  },
  {
    method: "POST",
    path: "/api/sms/send",
    handler: async (request: Request) => {
      const payload = request.payload as {
        phones?: string[];
        message?: string;
      };

      if (
        !payload.phones || !Array.isArray(payload.phones) ||
        payload.phones.length === 0
      ) {
        return { error: "No phone numbers provided" };
      }

      if (!payload.message) {
        return { error: "No message provided" };
      }

      try {
        const sendResult = await sendBulkSms(payload.phones, payload.message);

        // Store send result for report generation
        lastSendResult = {
          results: sendResult,
          message: payload.message,
        };

        return {
          success: true,
          results: sendResult,
          stats: {
            total: payload.phones.length,
            sent: sendResult.filter((r) => r.success).length,
            failed: sendResult.filter((r) => !r.success).length,
          },
        };
      } catch (err) {
        return {
          error: err instanceof Error ? err.message : "Failed to send messages",
        };
      }
    },
  },
  {
    method: "POST",
    path: "/api/sms/send-single",
    handler: async (request: Request) => {
      const payload = request.payload as { to?: string; message?: string };

      if (!payload.to || !payload.message) {
        return { error: "Missing 'to' or 'message' field" };
      }

      const result = await sendSms(payload.to, payload.message);
      return result;
    },
  },
];
