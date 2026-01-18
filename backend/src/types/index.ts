export interface InvalidEntry {
  row: number;
  column: number;
  cell: string;
  value: string;
  reason: string;
  sheetName: string;
}

export interface EmptyEntry {
  row: number;
  column: number;
  cell: string;
  sheetName: string;
}

export interface DuplicateEntry {
  row: number;
  column: number;
  cell: string;
  value: string;
  sheetName: string;
}

export interface MissingCodeEntry {
  row: number;
  column: number;
  cell: string;
  value: string;
  sheetName: string;
}

export interface WarningEntry {
  row: number;
  column: number;
  cell: string;
  value: string;
  reason: string;
  sheetName: string;
}

export interface ParseStats {
  total: number;
  valid: number;
  invalid: number;
  empty: number;
  duplicates: number;
  missingCode: number;
  warnings: number;
}

export interface ParseResult {
  validPhones: string[];
  invalidEntries: InvalidEntry[];
  emptyEntries: EmptyEntry[];
  duplicateEntries: DuplicateEntry[];
  missingCodeEntries: MissingCodeEntry[];
  warningEntries: WarningEntry[];
  stats: ParseStats;
}
