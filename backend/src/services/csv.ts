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

// Check if a value looks like a phone number
function looksLikePhone(value: string): boolean {
  const digitsOnly = value.replace(/[^\d]/g, "");
  return digitsOnly.length >= 7 && digitsOnly.length <= 15;
}

// Check if a string matches a phone header pattern
function isPhoneHeader(value: string): boolean {
  const trimmed = value.trim();
  for (const pattern of PHONE_HEADER_PATTERNS) {
    if (pattern.test(trimmed)) {
      return true;
    }
  }
  return false;
}

// Check if a string is a header (non-numeric, common header patterns)
function isHeaderCell(value: string): boolean {
  const trimmed = value.trim();
  if (isPhoneHeader(trimmed)) return true;
  // If it's mostly letters, it's probably a header
  const letters = trimmed.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ]/g, "");
  const digits = trimmed.replace(/[^\d]/g, "");
  return letters.length > digits.length && letters.length > 3;
}

// Find the column index that contains phone numbers
function findPhoneColumn(
  rows: string[][],
): { columnIndex: number; hasHeader: boolean } {
  if (rows.length === 0) return { columnIndex: 0, hasHeader: false };

  const numCols = Math.max(...rows.map((r) => r.length));
  const columnScores: Record<
    number,
    { headerMatch: number; phoneCount: number }
  > = {};

  // Initialize scores
  for (let col = 0; col < numCols; col++) {
    columnScores[col] = { headerMatch: 0, phoneCount: 0 };
  }

  // Check first row for headers
  if (rows.length > 0) {
    for (let col = 0; col < rows[0].length; col++) {
      const value = rows[0][col]?.trim() || "";
      if (isPhoneHeader(value)) {
        columnScores[col].headerMatch = 10;
        console.log(`Found phone header "${value}" in column ${col}`);
      }
    }
  }

  // Check rows 2-11 for phone-like values
  const maxCheckRows = Math.min(11, rows.length);
  for (let col = 0; col < numCols; col++) {
    for (let row = 1; row < maxCheckRows; row++) {
      const value = rows[row]?.[col]?.trim() || "";
      if (looksLikePhone(value)) {
        columnScores[col].phoneCount++;
      }
    }
  }

  // Find best column
  let bestCol = 0;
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

  console.log("CSV Column analysis:", columnScores);
  console.log(`Selected column ${bestCol}, hasHeader: ${hasHeader}`);

  return { columnIndex: bestCol, hasHeader };
}

export function parseCsv(content: string): ParseResult {
  const lines = content.split(/\r?\n/).filter((l) => l.trim());

  // Parse CSV into 2D array
  const rows: string[][] = lines.map((line) => {
    // Handle quoted values with commas inside
    const values: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"' && (i === 0 || line[i - 1] !== "\\")) {
        inQuotes = !inQuotes;
      } else if (char === "," && !inQuotes) {
        values.push(current.trim().replace(/^"|"$/g, ""));
        current = "";
      } else {
        current += char;
      }
    }
    values.push(current.trim().replace(/^"|"$/g, ""));
    return values;
  });

  const { columnIndex: phoneCol, hasHeader } = findPhoneColumn(rows);
  const startRow = hasHeader ? 1 : 0;

  const validPhones: string[] = [];
  const invalidEntries: InvalidEntry[] = [];
  const emptyEntries: EmptyEntry[] = [];
  const duplicateEntries: DuplicateEntry[] = [];
  const missingCodeEntries: MissingCodeEntry[] = [];
  const warningEntries: WarningEntry[] = [];
  const seenPhones = new Set<string>();

  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i];
    const rowNumber = i + 1;
    const rawPhone = row[phoneCol]?.trim() || "";

    if (!rawPhone) {
      emptyEntries.push({
        row: rowNumber,
        column: phoneCol + 1,
        cell: `${String.fromCharCode(65 + phoneCol)}${rowNumber}`,
        sheetName: "CSV",
      });
      continue;
    }

    // Skip if this looks like a header
    if (isHeaderCell(rawPhone)) {
      console.log(
        `Skipping header-like value at row ${rowNumber}: "${rawPhone}"`,
      );
      continue;
    }

    // Clean phone number (remove spaces, dashes, parentheses, dots, and Unicode control chars)
    const cleanedPhone = rawPhone.replace(
      /[\s\-\(\)\.\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,
      "",
    );

    // Ensure phone starts with + for validation
    const normalizedPhone = cleanedPhone.startsWith("+")
      ? cleanedPhone
      : `+${cleanedPhone}`;

    // Check for missing country code (exactly 10 digits without country code prefix)
    if (
      !cleanedPhone.startsWith("+") && MISSING_CODE_REGEX.test(cleanedPhone)
    ) {
      missingCodeEntries.push({
        row: rowNumber,
        column: phoneCol + 1,
        cell: `${String.fromCharCode(65 + phoneCol)}${rowNumber}`,
        value: rawPhone,
        sheetName: "CSV",
      });
      continue;
    }

    // Validate phone format: must be +1, +52, or +521 followed by exactly 10 digits
    if (!VALID_PHONE_REGEX.test(normalizedPhone)) {
      const possibleCountry = identifyCountry(normalizedPhone);
      const countryHint = possibleCountry
        ? ` (Possible country: ${possibleCountry})`
        : "";

      invalidEntries.push({
        row: rowNumber,
        column: phoneCol + 1,
        cell: `${String.fromCharCode(65 + phoneCol)}${rowNumber}`,
        value: rawPhone,
        reason:
          `Invalid format. Expected +1 or +52 followed by 10 digits${countryHint}`,
        sheetName: "CSV",
      });
      continue;
    }

    // Check for +521 prefix (valid but should be changed to +52)
    if (normalizedPhone.startsWith("+521")) {
      warningEntries.push({
        row: rowNumber,
        column: phoneCol + 1,
        cell: `${String.fromCharCode(65 + phoneCol)}${rowNumber}`,
        value: rawPhone,
        reason: "Uses +521 format - should be changed to +52",
        sheetName: "CSV",
      });
      // Still add to valid phones, just with a warning
    }

    // Check for duplicates
    if (seenPhones.has(normalizedPhone)) {
      duplicateEntries.push({
        row: rowNumber,
        column: phoneCol + 1,
        cell: `${String.fromCharCode(65 + phoneCol)}${rowNumber}`,
        value: rawPhone,
        sheetName: "CSV",
      });
      continue;
    }

    seenPhones.add(normalizedPhone);
    validPhones.push(normalizedPhone);
  }

  console.log(
    `CSV Parse complete: ${validPhones.length} valid, ${invalidEntries.length} invalid, ${emptyEntries.length} empty, ${missingCodeEntries.length} missing code, ${warningEntries.length} warnings`,
  );

  return {
    validPhones,
    invalidEntries,
    emptyEntries,
    duplicateEntries,
    missingCodeEntries,
    warningEntries,
    stats: {
      total: rows.length,
      valid: validPhones.length,
      invalid: invalidEntries.length,
      empty: emptyEntries.length,
      duplicates: duplicateEntries.length,
      missingCode: missingCodeEntries.length,
      warnings: warningEntries.length,
    },
  };
}
