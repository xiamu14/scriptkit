import { z } from "zod/v4";

export const csvLogInputSchema = {
  columns: z
    .array(z.string().min(1))
    .optional()
    .describe("Columns to include in the compact output."),
  dedupeBy: z
    .array(z.string().min(1))
    .optional()
    .describe("Columns used to remove duplicate rows."),
  dedupeUploadedLogs: z
    .boolean()
    .optional()
    .describe(
      "Remove duplicate application error-report rows that share the same uploaded payload."
    ),
  fieldEquals: z
    .record(z.string(), z.string())
    .optional()
    .describe("Exact field matches required for a row to be kept."),
  filePath: z
    .string()
    .min(1)
    .describe("Absolute or relative CSV log file path."),
  levels: z
    .array(z.string().min(1))
    .optional()
    .describe("Allowed log levels. Matching is case-insensitive."),
  limit: z
    .number()
    .int()
    .positive()
    .max(5000)
    .optional()
    .describe("Maximum rows to return after filtering and dedupe."),
  since: z
    .string()
    .optional()
    .describe("Keep rows at or after this timestamp, if timeField exists."),
  textContains: z
    .union([z.string(), z.array(z.string().min(1))])
    .optional()
    .describe("Case-insensitive text search across the row."),
  textNotContains: z
    .union([z.string(), z.array(z.string().min(1))])
    .optional()
    .describe("Case-insensitive text exclusion across the row."),
  timeField: z
    .string()
    .optional()
    .describe("Timestamp column used with since/until."),
  until: z
    .string()
    .optional()
    .describe("Keep rows at or before this timestamp, if timeField exists."),
};

export const csvLogInputObjectSchema = z.object(csvLogInputSchema);

export type CsvLogInput = z.infer<typeof csvLogInputObjectSchema>;

export interface CsvLogSummary {
  duplicateRowsRemoved: number;
  inputRows: number;
  matchedRows: number;
  returnedRows: number;
}

export interface CsvLogResult {
  output: string;
  summary: CsvLogSummary;
}
