import { ParseResult } from "../types/index.ts";
import { SmsResult } from "./twilio.ts";

/**
 * Generate a simple SMS sending report (delivery status only)
 */
export function generateSendReport(
  sendResults: SmsResult[],
  message: string,
): string {
  const now = new Date();
  const dateStr = now.toISOString().split("T")[0];
  const timeStr = now.toTimeString().split(" ")[0];

  const sent = sendResults.filter((r) => r.success).length;
  const failed = sendResults.filter((r) => !r.success).length;
  const total = sendResults.length;

  let report = `# SMS Delivery Report

**Date:** ${dateStr}  
**Time:** ${timeStr}

---

## Summary

| Metric | Count |
|--------|-------|
| Total Attempted | ${total} |
| Successful | ${sent} |
| Failed | ${failed} |

---

## Message Sent

\`\`\`
${message}
\`\`\`

---

## Successful Deliveries (${sent})

| Phone | Message ID |
|-------|------------|
${
    sendResults
      .filter((r) => r.success)
      .map((r) => `| ${r.to} | ${r.messageId || "N/A"} |`)
      .join("\n") || "| No successful messages | |"
  }

---

## Failed Deliveries (${failed})

| Phone | Error |
|-------|-------|
${
    sendResults
      .filter((r) => !r.success)
      .map((r) => `| ${r.to} | ${r.error || "Unknown"} |`)
      .join("\n") || "| No failed messages | |"
  }

---

*Report generated automatically by SMS Bulk Sender*
`;

  return report;
}

/**
 * Generate a full report with parsing info + sending results
 */
export function generateReport(
  parseResult: ParseResult,
  sendResults: SmsResult[],
  message: string,
): string {
  const now = new Date();
  const dateStr = now.toISOString().split("T")[0];
  const timeStr = now.toTimeString().split(" ")[0];

  const sent = sendResults.filter((r) => r.success).length;
  const failed = sendResults.filter((r) => !r.success).length;

  let report = `# SMS Sending Report

**Date:** ${dateStr}  
**Time:** ${timeStr}

---

## Summary

| Metric | Count |
|--------|-------|
| Total Rows | ${parseResult.stats.total} |
| Valid Numbers | ${parseResult.stats.valid} |
| Messages Sent | ${sent} |
| Messages Failed | ${failed} |
| Invalid Entries | ${parseResult.stats.invalid} |
| Empty Entries | ${parseResult.stats.empty} |
| Duplicates | ${parseResult.stats.duplicates} |
| Missing Country Code | ${parseResult.stats.missingCode} |

---

## Message Sent

\`\`\`
${message}
\`\`\`

---

## Delivery Results

### Successful (${sent})

| Phone | Message ID |
|-------|------------|
${
    sendResults
      .filter((r) => r.success)
      .map((r) => `| ${r.to} | ${r.messageId || "N/A"} |`)
      .join("\n") || "| No successful messages | |"
  }

### Failed (${failed})

| Phone | Error |
|-------|-------|
${
    sendResults
      .filter((r) => !r.success)
      .map((r) => `| ${r.to} | ${r.error || "Unknown"} |`)
      .join("\n") || "| No failed messages | |"
  }

---

## Invalid Entries (${parseResult.stats.invalid})

| Cell | Value | Reason |
|------|-------|--------|
${
    parseResult.invalidEntries
      .map((e) => `| ${e.sheetName}!${e.cell} | ${e.value} | ${e.reason} |`)
      .join("\n") || "| No invalid entries | | |"
  }

---

## Missing Country Code (${parseResult.stats.missingCode})

| Cell | Value |
|------|-------|
${
    parseResult.missingCodeEntries
      .map((e) => `| ${e.sheetName}!${e.cell} | ${e.value} |`)
      .join("\n") || "| No entries missing country code | |"
  }

---

## Duplicate Entries (${parseResult.stats.duplicates})

| Cell | Value |
|------|-------|
${
    parseResult.duplicateEntries
      .map((e) => `| ${e.sheetName}!${e.cell} | ${e.value} |`)
      .join("\n") || "| No duplicate entries | |"
  }

---

## Empty Entries (${parseResult.stats.empty})

| Cell |
|------|
${
    parseResult.emptyEntries
      .map((e) => `| ${e.sheetName}!${e.cell} |`)
      .join("\n") || "| No empty entries |"
  }

---

*Report generated automatically by SMS Bulk Sender*
`;

  return report;
}
