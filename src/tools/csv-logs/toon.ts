import type { CsvRow } from "./parser.ts";
import type { CsvLogSummary } from "./schema.ts";

const needsCsvEscaping = /["\n\r,]/;

const escapeCell = (value: string) => {
  if (needsCsvEscaping.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }

  return value;
};

const getColumns = (rows: CsvRow[], requestedColumns?: string[]) => {
  if (requestedColumns && requestedColumns.length > 0) {
    return requestedColumns;
  }

  return rows[0] ? Object.keys(rows[0]) : [];
};

export const toCompactLogText = (
  rows: CsvRow[],
  summary: CsvLogSummary,
  requestedColumns?: string[]
) => {
  const columns = getColumns(rows, requestedColumns);
  const summaryLines = [
    "summary:",
    `  input_rows: ${summary.inputRows}`,
    `  matched_rows: ${summary.matchedRows}`,
    `  duplicate_rows_removed: ${summary.duplicateRowsRemoved}`,
    `  returned_rows: ${summary.returnedRows}`,
    `  columns: ${columns.join(",")}`,
    "",
    `logs[${rows.length}]{${columns.join(",")}}:`,
  ];

  const rowLines = rows.map(
    (row) =>
      `  ${columns.map((column) => escapeCell(row[column] ?? "")).join(",")}`
  );

  return [...summaryLines, ...rowLines].join("\n");
};
