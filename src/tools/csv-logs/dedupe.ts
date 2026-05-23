import type { CsvRow } from "./parser.ts";
import { getUploadedLogDedupeKey } from "./uploaded-log.ts";

const fallbackFields = ["timestamp", "time", "level", "severity", "message"];

export interface DedupeRowsOptions {
  dedupeUploadedLogs?: boolean;
  requestedFields?: string[];
}

const getDedupeFields = (row: CsvRow, requestedFields?: string[]) => {
  if (requestedFields && requestedFields.length > 0) {
    const availableRequestedFields = requestedFields.filter(
      (field) => field in row
    );

    if (availableRequestedFields.length > 0) {
      return availableRequestedFields;
    }
  }

  const availableFallbackFields = fallbackFields.filter(
    (field) => field in row
  );
  return availableFallbackFields.length > 0
    ? availableFallbackFields
    : Object.keys(row);
};

const getDedupeKey = (row: CsvRow, options: DedupeRowsOptions) => {
  if (options.dedupeUploadedLogs) {
    const uploadedLogKey = getUploadedLogDedupeKey(row);

    if (uploadedLogKey) {
      return `uploaded-log:${uploadedLogKey}`;
    }
  }

  return getDedupeFields(row, options.requestedFields)
    .map((field) => `${field}=${row[field] ?? ""}`)
    .join("\u001f");
};

export const dedupeRows = (
  rows: CsvRow[],
  requestedFieldsOrOptions?: string[] | DedupeRowsOptions
) => {
  const options = Array.isArray(requestedFieldsOrOptions)
    ? { requestedFields: requestedFieldsOrOptions }
    : (requestedFieldsOrOptions ?? {});
  const seen = new Set<string>();
  const dedupedRows: CsvRow[] = [];

  for (const row of rows) {
    const key = getDedupeKey(row, options);

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    dedupedRows.push(row);
  }

  return {
    duplicateRowsRemoved: rows.length - dedupedRows.length,
    rows: dedupedRows,
  };
};
