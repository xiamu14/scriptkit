import { isAbsolute } from "node:path";
import { toErrorMessage } from "../../utils/errors.ts";
import { createCsvLogsDryRun, formatCsvLogsDryRun } from "./dryrun.ts";
import { parseCsvLogs } from "./index.ts";
import type { CsvLogInput } from "./schema.ts";

interface CsvLogsCliArgs {
  columns?: string[];
  dedupeBy?: string[];
  dedupeUploadedLogs: boolean;
  dryrun: boolean;
  fieldEquals?: Record<string, string>;
  filePath?: string;
  levels?: string[];
  limit?: number;
  since?: string;
  textContains?: string[];
  textNotContains?: string[];
  timeField?: string;
  until?: string;
}

const helpText = [
  "Usage:",
  "  bun run csv-logs --file /absolute/path/to/logs.csv --dryrun",
  "  bun run csv-logs --file /absolute/path/to/logs.csv --dryrun --contains '\"hasVideoSchema\": false'",
  "",
  "Options:",
  "  --contains TEXT",
  "  --not-contains TEXT",
  "  --field key=value",
  "  --dedupe-by col1,col2",
  "  --dedupe-uploaded-logs",
  "  --columns col1,col2",
  "  --level error,warn",
  "  --limit 200",
  "  --since ISO_TIME --until ISO_TIME --time-field timestamp",
].join("\n");

const readValue = (args: string[], index: number, name: string) => {
  const value = args[index + 1];

  if (!value || value.startsWith("--")) {
    throw new Error(`Missing value for ${name}`);
  }

  return value;
};

const splitList = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

const parseFieldEquals = (value: string) => {
  const separatorIndex = value.indexOf("=");

  if (separatorIndex <= 0) {
    throw new Error("--field must use key=value");
  }

  return {
    key: value.slice(0, separatorIndex),
    value: value.slice(separatorIndex + 1),
  };
};

const setFieldEquals = (parsed: CsvLogsCliArgs, value: string) => {
  const field = parseFieldEquals(value);

  parsed.fieldEquals = {
    ...parsed.fieldEquals,
    [field.key]: field.value,
  };
};

const setOptionValue = (
  parsed: CsvLogsCliArgs,
  option: string,
  value: string
) => {
  switch (option) {
    case "--columns":
      parsed.columns = splitList(value);
      return;
    case "--contains":
      parsed.textContains = [...(parsed.textContains ?? []), value];
      return;
    case "--not-contains":
      parsed.textNotContains = [...(parsed.textNotContains ?? []), value];
      return;
    case "--dedupe-by":
      parsed.dedupeBy = splitList(value);
      return;
    case "--field":
      setFieldEquals(parsed, value);
      return;
    case "--file":
      parsed.filePath = value;
      return;
    case "--level":
      parsed.levels = splitList(value);
      return;
    case "--limit":
      parsed.limit = Number(value);
      return;
    case "--since":
      parsed.since = value;
      return;
    case "--time-field":
      parsed.timeField = value;
      return;
    case "--until":
      parsed.until = value;
      return;
    default:
      throw new Error(`Unknown argument: ${option}`);
  }
};

export const parseCsvLogsCliArgs = (args: string[]): CsvLogsCliArgs => {
  const parsed: CsvLogsCliArgs = {
    dedupeUploadedLogs: false,
    dryrun: false,
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--dryrun") {
      parsed.dryrun = true;
      continue;
    }

    if (arg === "--dedupe-uploaded-logs") {
      parsed.dedupeUploadedLogs = true;
      continue;
    }

    if (
      arg === "--columns" ||
      arg === "--contains" ||
      arg === "--dedupe-by" ||
      arg === "--field" ||
      arg === "--file" ||
      arg === "--level" ||
      arg === "--limit" ||
      arg === "--not-contains" ||
      arg === "--since" ||
      arg === "--time-field" ||
      arg === "--until"
    ) {
      setOptionValue(parsed, arg, readValue(args, index, arg));
      index += 1;
      continue;
    }

    if (arg?.startsWith("--")) {
      const separatorIndex = arg.indexOf("=");

      if (separatorIndex > 0) {
        setOptionValue(
          parsed,
          arg.slice(0, separatorIndex),
          arg.slice(separatorIndex + 1)
        );
        continue;
      }
    }

    if (arg === "--help" || arg === "-h") {
      console.log(helpText);
      process.exit(0);
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  if (parsed.limit !== undefined && !Number.isInteger(parsed.limit)) {
    throw new Error("--limit must be an integer");
  }

  return parsed;
};

const toCsvLogInput = (parsedArgs: CsvLogsCliArgs): CsvLogInput => {
  if (!parsedArgs.filePath) {
    throw new Error("Missing required argument: --file");
  }

  if (!isAbsolute(parsedArgs.filePath)) {
    throw new Error("--file must be an absolute path");
  }

  return {
    columns: parsedArgs.columns,
    dedupeBy: parsedArgs.dedupeBy,
    dedupeUploadedLogs: parsedArgs.dedupeUploadedLogs,
    fieldEquals: parsedArgs.fieldEquals,
    filePath: parsedArgs.filePath,
    levels: parsedArgs.levels,
    limit: parsedArgs.limit,
    since: parsedArgs.since,
    textContains: parsedArgs.textContains,
    textNotContains: parsedArgs.textNotContains,
    timeField: parsedArgs.timeField,
    until: parsedArgs.until,
  };
};

export const runCsvLogsCli = async (args: string[]) => {
  const parsedArgs = parseCsvLogsCliArgs(args);
  const input = toCsvLogInput(parsedArgs);

  if (parsedArgs.dryrun) {
    console.log(formatCsvLogsDryRun(await createCsvLogsDryRun(input)));
    return;
  }

  const result = await parseCsvLogs(input);
  console.log(result.output);
};

if (import.meta.main) {
  try {
    await runCsvLogsCli(Bun.argv.slice(2));
  } catch (error) {
    console.error(toErrorMessage(error));
    console.error(helpText);
    process.exit(1);
  }
}
