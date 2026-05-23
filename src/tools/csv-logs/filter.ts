import type { CsvRow } from "./parser.ts";
import type { CsvLogInput } from "./schema.ts";

const defaultTimeFields = ["timestamp", "time", "datetime", "date"];

const getTimeField = (row: CsvRow, requestedField?: string) => {
  if (requestedField) {
    return requestedField;
  }

  return defaultTimeFields.find((field) => field in row);
};

const toTime = (value: string | undefined) => {
  if (!value) {
    return;
  }

  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : time;
};

const matchesLevel = (row: CsvRow, levels?: string[]) => {
  if (!levels || levels.length === 0) {
    return true;
  }

  const level = row.level ?? row.Level ?? row.severity ?? row.Severity ?? "";
  const allowedLevels = new Set(levels.map((item) => item.toLowerCase()));

  return allowedLevels.has(level.toLowerCase());
};

const matchesText = (row: CsvRow, textContains?: string | string[]) => {
  const contains = toTextList(textContains);

  if (contains.length === 0) {
    return true;
  }

  const rowText = normalizeSearchText(Object.values(row).join(" "));

  return contains.some((text) => textMatches(rowText, text));
};

const textMatches = (normalizedHaystack: string, text: string) => {
  const needle = normalizeSearchText(text);

  return (
    normalizedHaystack.includes(needle) ||
    compactSearchText(normalizedHaystack).includes(compactSearchText(needle))
  );
};

const matchesExcludedText = (
  row: CsvRow,
  textNotContains?: string | string[]
) => {
  const excluded = toTextList(textNotContains);

  if (excluded.length === 0) {
    return true;
  }

  const rowText = normalizeSearchText(Object.values(row).join(" "));

  return !excluded.some((text) => textMatches(rowText, text));
};

const normalizeSearchText = (text: string) =>
  text.replaceAll(/\\+"/g, '"').replaceAll("\\/", "/").toLowerCase();

const compactSearchText = (text: string) => text.replaceAll(/\s+/g, "");

const toTextList = (text: string | string[] | undefined) => {
  if (Array.isArray(text)) {
    return text.filter((item) => item.length > 0);
  }

  return text ? [text] : [];
};

const matchesFields = (
  row: CsvRow,
  fieldEquals: Record<string, string> | undefined
) => {
  if (!fieldEquals) {
    return true;
  }

  return Object.entries(fieldEquals).every(
    ([field, expectedValue]) => row[field] === expectedValue
  );
};

const matchesTime = (row: CsvRow, input: CsvLogInput) => {
  if (!(input.since || input.until)) {
    return true;
  }

  const field = getTimeField(row, input.timeField);
  const value = field ? toTime(row[field]) : undefined;

  if (value === undefined) {
    return false;
  }

  const since = toTime(input.since);
  const until = toTime(input.until);

  if (since !== undefined && value < since) {
    return false;
  }

  if (until !== undefined && value > until) {
    return false;
  }

  return true;
};

export const filterRows = (rows: CsvRow[], input: CsvLogInput) =>
  rows.filter(
    (row) =>
      matchesLevel(row, input.levels) &&
      matchesText(row, input.textContains) &&
      matchesExcludedText(row, input.textNotContains) &&
      matchesFields(row, input.fieldEquals) &&
      matchesTime(row, input)
  );
