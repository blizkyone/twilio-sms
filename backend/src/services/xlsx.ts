import * as XLSX from "xlsx";
import {
  DuplicateEntry,
  EmptyEntry,
  InvalidEntry,
  MissingCodeEntry,
  ParseResult,
  WarningEntry,
} from "../types/index.ts";

// Valid formats: +1 or +52 followed by exactly 10 digits
// +521 is valid but should be flagged as warning (old Mexico mobile format)
const VALID_PHONE_REGEX = /^\+(1|52|521)\d{10}$/;
// Detects 10-digit numbers without country code
const MISSING_CODE_REGEX = /^\d{10}$/;

// Country codes lookup (sorted by code length descending for proper matching)
const COUNTRY_CODES: Record<string, string> = {
  // 3-digit codes
  "420": "Czech Republic 🇨🇿",
  "421": "Slovakia 🇸🇰",
  "423": "Liechtenstein 🇱🇮",
  "502": "Guatemala 🇬🇹",
  "503": "El Salvador 🇸🇻",
  "504": "Honduras 🇭🇳",
  "505": "Nicaragua 🇳🇮",
  "506": "Costa Rica 🇨🇷",
  "507": "Panama 🇵🇦",
  "509": "Haiti 🇭🇹",
  "591": "Bolivia 🇧🇴",
  "592": "Guyana 🇬🇾",
  "593": "Ecuador 🇪🇨",
  "594": "French Guiana 🇬🇫",
  "595": "Paraguay 🇵🇾",
  "596": "Martinique 🇲🇶",
  "597": "Suriname 🇸🇷",
  "598": "Uruguay 🇺🇾",
  "599": "Curaçao 🇨🇼",
  // 2-digit codes
  "30": "Greece 🇬🇷",
  "31": "Netherlands 🇳🇱",
  "32": "Belgium 🇧🇪",
  "33": "France 🇫🇷",
  "34": "Spain 🇪🇸",
  "36": "Hungary 🇭🇺",
  "39": "Italy 🇮🇹",
  "40": "Romania 🇷🇴",
  "41": "Switzerland 🇨🇭",
  "43": "Austria 🇦🇹",
  "44": "United Kingdom 🇬🇧",
  "45": "Denmark 🇩🇰",
  "46": "Sweden 🇸🇪",
  "47": "Norway 🇳🇴",
  "48": "Poland 🇵🇱",
  "49": "Germany 🇩🇪",
  "51": "Peru 🇵🇪",
  "53": "Cuba 🇨🇺",
  "54": "Argentina 🇦🇷",
  "55": "Brazil 🇧🇷",
  "56": "Chile 🇨🇱",
  "57": "Colombia 🇨🇴",
  "58": "Venezuela 🇻🇪",
  "60": "Malaysia 🇲🇾",
  "61": "Australia 🇦🇺",
  "62": "Indonesia 🇮🇩",
  "63": "Philippines 🇵🇭",
  "64": "New Zealand 🇳🇿",
  "65": "Singapore 🇸🇬",
  "66": "Thailand 🇹🇭",
  "81": "Japan 🇯🇵",
  "82": "South Korea 🇰🇷",
  "84": "Vietnam 🇻🇳",
  "86": "China 🇨🇳",
  "90": "Turkey 🇹🇷",
  "91": "India 🇮🇳",
  "92": "Pakistan 🇵🇰",
  "93": "Afghanistan 🇦🇫",
  "94": "Sri Lanka 🇱🇰",
  "95": "Myanmar 🇲🇲",
  "98": "Iran 🇮🇷",
  // 1-digit codes
  "1": "USA/Canada 🇺🇸🇨🇦",
  "7": "Russia 🇷🇺",
};

/**
 * Try to identify the country from a phone number's country code
 */
function identifyCountry(normalizedPhone: string): string | null {
  if (!normalizedPhone.startsWith("+")) return null;

  const digits = normalizedPhone.slice(1); // Remove the +

  // Try 3-digit codes first, then 2-digit, then 1-digit
  for (const len of [3, 2, 1]) {
    const prefix = digits.slice(0, len);
    if (COUNTRY_CODES[prefix]) {
      return COUNTRY_CODES[prefix];
    }
  }

  return null;
}

// Common header names for phone columns in multiple languages
const PHONE_HEADER_PATTERNS = [
  /^phone$/i,
  /^telephone$/i,
  /^telefono$/i,
  /^teléfono$/i,
  /^tel$/i,
  /^mobile$/i,
  /^movil$/i,
  /^móvil$/i,
  /^celular$/i,
  /^cell$/i,
  /^cellphone$/i,
  /^phone\s*number$/i,
  /^numero\s*de?\s*telefono$/i,
  /^número\s*de?\s*teléfono$/i,
  /^whatsapp$/i,
  /^contact$/i,
  /^contacto$/i,
  /^num$/i,
  /^number$/i,
  /^numero$/i,
  /^número$/i,
];

// Clean phone number by removing formatting characters
function cleanPhoneNumber(value: string): string {
  return value.replace(/[\s\-\(\)\.\+]/g, "");
}

// Check if a string looks like a phone number (numeric with 7-15 digits)
function looksLikePhone(value: string): boolean {
  // Must be mostly digits (allow + at start)
  const digitsOnly = value.replace(/[^\d]/g, "");
  return digitsOnly.length >= 7 && digitsOnly.length <= 15;
}

// Check if a string is a header (non-numeric, common header patterns)
function isHeaderCell(value: string): boolean {
  const trimmed = value.trim();
  // If it matches a phone header pattern, it's a header
  for (const pattern of PHONE_HEADER_PATTERNS) {
    if (pattern.test(trimmed)) {
      return true;
    }
  }
  // If it's mostly letters, it's probably a header
  const letters = trimmed.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ]/g, "");
  const digits = trimmed.replace(/[^\d]/g, "");
  return letters.length > digits.length && letters.length > 3;
}

// Find the column index that contains phone numbers
function findPhoneColumn(
  sheet: XLSX.WorkSheet,
  range: XLSX.Range,
): { columnIndex: number; hasHeader: boolean; headerRow: number } {
  const columnScores: Record<
    number,
    { headerMatch: number; phoneCount: number }
  > = {};

  // Initialize scores for all columns
  for (let col = range.s.c; col <= range.e.c; col++) {
    columnScores[col] = { headerMatch: 0, phoneCount: 0 };
  }

  // Check first row for headers
  for (let col = range.s.c; col <= range.e.c; col++) {
    const cellAddress = XLSX.utils.encode_cell({ r: range.s.r, c: col });
    const cell = sheet[cellAddress];
    if (cell && cell.v !== undefined && cell.v !== null) {
      const value = String(cell.v).trim();
      for (const pattern of PHONE_HEADER_PATTERNS) {
        if (pattern.test(value)) {
          columnScores[col].headerMatch = 10; // High priority for header match
          console.log(`Found phone header "${value}" in column ${col}`);
          break;
        }
      }
    }
  }

  // Check rows 2-11 (or less) for phone-like values
  const maxCheckRows = Math.min(11, range.e.r - range.s.r + 1);
  for (let col = range.s.c; col <= range.e.c; col++) {
    for (let row = range.s.r + 1; row < range.s.r + maxCheckRows; row++) {
      const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
      const cell = sheet[cellAddress];
      if (cell && cell.v !== undefined && cell.v !== null) {
        const value = String(cell.v).trim();
        if (looksLikePhone(value)) {
          columnScores[col].phoneCount++;
        }
      }
    }
  }

  // Find the best column
  let bestCol = range.s.c;
  let bestScore = -1;
  let hasHeader = false;

  for (const [colStr, scores] of Object.entries(columnScores)) {
    const col = parseInt(colStr);
    const totalScore = scores.headerMatch + scores.phoneCount;
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestCol = col;
      hasHeader = scores.headerMatch > 0;
    }
  }

  console.log("Column analysis:", columnScores);
  console.log(
    `Selected column ${bestCol} (${
      XLSX.utils.encode_col(bestCol)
    }), hasHeader: ${hasHeader}`,
  );

  return { columnIndex: bestCol, hasHeader, headerRow: range.s.r };
}

export function parseXlsx(data: Uint8Array): ParseResult {
  const workbook = XLSX.read(data, { type: "array" });

  console.log("Sheets found:", workbook.SheetNames);

  const validPhones: string[] = [];
  const invalidEntries: InvalidEntry[] = [];
  const emptyEntries: EmptyEntry[] = [];
  const duplicateEntries: DuplicateEntry[] = [];
  const missingCodeEntries: MissingCodeEntry[] = [];
  const warningEntries: WarningEntry[] = [];
  const seenPhones = new Set<string>();

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const sheetRef = sheet["!ref"];

    if (!sheetRef) {
      console.log(`Sheet "${sheetName}" is empty`);
      continue;
    }

    const range = XLSX.utils.decode_range(sheetRef);
    console.log(
      `Sheet "${sheetName}" range: ${sheetRef}, rows: ${
        range.e.r - range.s.r + 1
      }, cols: ${range.e.c - range.s.c + 1}`,
    );

    // Auto-detect phone column
    const { columnIndex: phoneCol, hasHeader, headerRow } = findPhoneColumn(
      sheet,
      range,
    );

    // Start from row after header if header exists
    const startRow = hasHeader ? headerRow + 1 : range.s.r;

    for (let row = startRow; row <= range.e.r; row++) {
      const cellAddress = XLSX.utils.encode_cell({ r: row, c: phoneCol });
      const cell = sheet[cellAddress];
      const rowNumber = row + 1;
      const columnNumber = phoneCol + 1;

      if (!cell || cell.v === undefined || cell.v === null || cell.v === "") {
        emptyEntries.push({
          row: rowNumber,
          column: columnNumber,
          cell: cellAddress,
          sheetName,
        });
        continue;
      }

      const rawValue = String(cell.v).trim();

      // Skip if this looks like a header (text, not numbers)
      if (isHeaderCell(rawValue)) {
        console.log(
          `Skipping header-like value at row ${rowNumber}: "${rawValue}"`,
        );
        continue;
      }

      // Clean the phone number (remove spaces, dashes, parentheses, dots, and Unicode control chars)
      const cleanedPhone = rawValue.replace(
        /[\s\-\(\)\.\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,
        "",
      );

      // Ensure phone starts with + for validation
      const normalizedPhone = cleanedPhone.startsWith("+")
        ? cleanedPhone
        : `+${cleanedPhone}`;

      // Extract just digits for length check
      const phoneDigits = normalizedPhone.replace(/\D/g, "");

      // Check for missing country code (exactly 10 digits without +1, +52, or +521 prefix)
      if (
        !cleanedPhone.startsWith("+") && MISSING_CODE_REGEX.test(cleanedPhone)
      ) {
        missingCodeEntries.push({
          row: rowNumber,
          column: columnNumber,
          cell: cellAddress,
          value: rawValue,
          sheetName,
        });
        continue;
      }

      // Validate phone format: must be +1, +52, or +521 followed by exactly 10 digits
      if (!VALID_PHONE_REGEX.test(normalizedPhone)) {
        const possibleCountry = identifyCountry(normalizedPhone);
        const countryHint = possibleCountry
          ? ` (Possible country: ${possibleCountry})`
          : "";

        console.log(
          `Invalid phone at ${cellAddress}: raw="${rawValue}", normalized="${normalizedPhone}", digits=${phoneDigits.length}`,
        );
        invalidEntries.push({
          row: rowNumber,
          column: columnNumber,
          cell: cellAddress,
          value: rawValue,
          reason:
            `Invalid format. Expected +1 or +52 followed by 10 digits${countryHint}`,
          sheetName,
        });
        continue;
      }

      // Check for +521 prefix (valid but should be changed to +52)
      if (normalizedPhone.startsWith("+521")) {
        warningEntries.push({
          row: rowNumber,
          column: columnNumber,
          cell: cellAddress,
          value: rawValue,
          reason: "Uses +521 format - should be changed to +52",
          sheetName,
        });
        // Still add to valid phones, just with a warning
      }

      // Check for duplicates
      if (seenPhones.has(normalizedPhone)) {
        duplicateEntries.push({
          row: rowNumber,
          column: columnNumber,
          cell: cellAddress,
          value: rawValue,
          sheetName,
        });
        continue;
      }

      seenPhones.add(normalizedPhone);
      validPhones.push(normalizedPhone);
    }
  }

  const totalRows = workbook.SheetNames.reduce((acc, name) => {
    const sheet = workbook.Sheets[name];
    const ref = sheet["!ref"];
    if (!ref) return acc;
    const range = XLSX.utils.decode_range(ref);
    return acc + (range.e.r - range.s.r + 1);
  }, 0);

  console.log(
    `Parse complete: ${validPhones.length} valid, ${invalidEntries.length} invalid, ${emptyEntries.length} empty, ${missingCodeEntries.length} missing code, ${warningEntries.length} warnings`,
  );

  return {
    validPhones,
    invalidEntries,
    emptyEntries,
    duplicateEntries,
    missingCodeEntries,
    warningEntries,
    stats: {
      total: totalRows,
      valid: validPhones.length,
      invalid: invalidEntries.length,
      empty: emptyEntries.length,
      duplicates: duplicateEntries.length,
      missingCode: missingCodeEntries.length,
      warnings: warningEntries.length,
    },
  };
}
