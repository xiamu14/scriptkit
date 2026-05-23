import { readTextFile } from "../../utils/file.ts";
import { countTokens } from "../../utils/token.ts";
import { parseCsvLogs } from "./index.ts";
import type { CsvLogInput } from "./schema.ts";

export interface CsvLogsDryRunResult {
  filteredDedupedRows: number;
  inputRows: number;
  parsedTokens: number;
  rawTokens: number;
  savedTokens: number;
  savingRatio: number;
}

export const createCsvLogsDryRun = async (
  input: CsvLogInput
): Promise<CsvLogsDryRunResult> => {
  const { text } = await readTextFile(input.filePath);
  const parsed = await parseCsvLogs(input);
  const rawTokens = countTokens(text);
  const parsedTokens = countTokens(parsed.output);
  const savedTokens = rawTokens - parsedTokens;
  const savingRatio = rawTokens === 0 ? 0 : savedTokens / rawTokens;
  const filteredDedupedRows =
    parsed.summary.matchedRows - parsed.summary.duplicateRowsRemoved;

  return {
    filteredDedupedRows,
    inputRows: parsed.summary.inputRows,
    parsedTokens,
    rawTokens,
    savedTokens,
    savingRatio,
  };
};

export const formatCsvLogsDryRun = (result: CsvLogsDryRunResult) =>
  [
    `原始日志数量：${result.inputRows}`,
    `过滤去重后日志数量：${result.filteredDedupedRows}`,
    `原始输入 token：${result.rawTokens}`,
    `parsed token：${result.parsedTokens}`,
    `节省 token：${result.savedTokens}`,
    `优化比例：${(result.savingRatio * 100).toFixed(2)}%`,
  ].join("\n");
