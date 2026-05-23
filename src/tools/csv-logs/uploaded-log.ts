import type { CsvRow } from "./parser.ts";

interface UploadedLogItem {
  group?: unknown;
  message?: unknown;
  time?: unknown;
  type?: unknown;
}

const tryParseJson = (value: string): unknown => {
  try {
    return JSON.parse(value);
  } catch {
    return;
  }
};

const getRecord = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

const getNestedRecord = (
  value: Record<string, unknown> | undefined,
  path: string[]
) => {
  let current = value;

  for (const key of path) {
    current = getRecord(current?.[key]);

    if (!current) {
      return;
    }
  }

  return current;
};

const getUploadedLogItem = (
  content: Record<string, unknown>
): UploadedLogItem | undefined => {
  const fromController = getNestedRecord(content, ["dto", "data", "0"]);

  if (fromController) {
    return fromController;
  }

  return getNestedRecord(content, ["reqData", "body", "data", "0"]);
};

export const getUploadedLogDedupeKey = (row: CsvRow) => {
  const content = row.content;

  if (!content) {
    return;
  }

  const parsedContent = getRecord(tryParseJson(content));

  if (!parsedContent) {
    return;
  }

  const item = getUploadedLogItem(parsedContent);

  if (!item) {
    return;
  }

  const keyParts = [item.group, item.type, item.time, item.message].map(
    (part) => (typeof part === "string" ? part : JSON.stringify(part ?? ""))
  );

  return keyParts.join("\u001f");
};
