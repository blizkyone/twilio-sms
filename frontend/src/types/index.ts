/**
 * Invalid entry from parsing
 */
export interface InvalidEntry {
  row: number;
  column: number;
  cell: string;
  value: string;
  reason: string;
  sheetName: string;
}

/**
 * Empty entry from parsing
 */
export interface EmptyEntry {
  row: number;
  column: number;
  cell: string;
  sheetName: string;
}

/**
 * Duplicate entry from parsing
 */
export interface DuplicateEntry {
  row: number;
  column: number;
  cell: string;
  value: string;
  sheetName: string;
}

/**
 * Missing country code entry
 */
export interface MissingCodeEntry {
  row: number;
  column: number;
  cell: string;
  value: string;
  sheetName: string;
}

/**
 * Warning entry (valid but should be reviewed)
 */
export interface WarningEntry {
  row: number;
  column: number;
  cell: string;
  value: string;
  reason: string;
  sheetName: string;
}

/**
 * Parse statistics
 */
export interface ParseStats {
  total: number;
  valid: number;
  invalid: number;
  empty: number;
  duplicates: number;
  missingCode: number;
  warnings: number;
}

/**
 * Preview response from API
 */
export interface PreviewResponse {
  success: boolean;
  fileName: string;
  validPhones: string[];
  invalidEntries: InvalidEntry[];
  emptyEntries: EmptyEntry[];
  duplicateEntries: DuplicateEntry[];
  missingCodeEntries: MissingCodeEntry[];
  warningEntries: WarningEntry[];
  totalNumbers: number;
  stats: ParseStats;
}

/**
 * SMS result
 */
export interface SmsResult {
  to: string;
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Bulk SMS response
 */
export interface BulkSmsResponse {
  success: boolean;
  results: SmsResult[];
  stats: {
    total: number;
    sent: number;
    failed: number;
  };
}

/**
 * Status response
 */
export interface StatusResponse {
  status: string;
  message: string;
  authEnabled?: boolean;
}
