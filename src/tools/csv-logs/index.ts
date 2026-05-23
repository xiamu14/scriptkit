import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { toErrorMessage } from "../../utils/errors.ts";
import { readTextFile } from "../../utils/file.ts";
import { dedupeRows } from "./dedupe.ts";
import { filterRows } from "./filter.ts";
import { parseCsv } from "./parser.ts";
import {
  type CsvLogInput,
  type CsvLogResult,
  csvLogInputSchema,
} from "./schema.ts";
import { toCompactLogText } from "./toon.ts";

export const parseCsvLogs = async (
  input: CsvLogInput
): Promise<CsvLogResult> => {
  const { text } = await readTextFile(input.filePath);
  const rows = parseCsv(text);
  const filteredRows = filterRows(rows, input);
  const deduped = dedupeRows(filteredRows, {
    dedupeUploadedLogs: input.dedupeUploadedLogs,
    requestedFields: input.dedupeBy,
  });
  const limitedRows = deduped.rows.slice(0, input.limit ?? 500);
  const summary = {
    duplicateRowsRemoved: deduped.duplicateRowsRemoved,
    inputRows: rows.length,
    matchedRows: filteredRows.length,
    returnedRows: limitedRows.length,
  };

  return {
    output: toCompactLogText(limitedRows, summary, input.columns),
    summary,
  };
};

export const registerCsvLogTools = (server: McpServer) => {
  server.registerTool(
    "parse_csv_logs",
    {
      description:
        "Read a CSV log file, filter rows, remove duplicates, and return compact text for AI analysis.",
      inputSchema: csvLogInputSchema,
      title: "Parse CSV logs",
    },
    async (input) => {
      try {
        const result = await parseCsvLogs(input);

        return {
          content: [
            {
              text: result.output,
              type: "text",
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              text: toErrorMessage(error),
              type: "text",
            },
          ],
          isError: true,
        };
      }
    }
  );
};
