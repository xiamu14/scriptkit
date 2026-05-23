#!/usr/bin/env bun

import { runCsvLogsCli } from "./tools/csv-logs/cli.ts";
import { toErrorMessage } from "./utils/errors.ts";

const version = "0.1.0";

const helpText = [
  "Usage:",
  "  scriptkit <command> [options]",
  "",
  "Commands:",
  "  csv-logs          Parse, filter, dedupe, and compact CSV logs",
  "  parse-csv-logs    Alias for csv-logs",
  "",
  "Examples:",
  "  scriptkit csv-logs --file /absolute/path/to/logs.csv --dryrun",
  "  scriptkit csv-logs --file /absolute/path/to/logs.csv --contains '\"hasVideoSchema\": false'",
  "",
  "Options:",
  "  -h, --help        Show this help",
  "  --version         Show version",
].join("\n");

const isHelpFlag = (value: string | undefined) =>
  value === "--help" || value === "-h";

export const runScriptkitCli = async (args: string[]) => {
  const [command, ...commandArgs] = args;

  if (!command || isHelpFlag(command)) {
    console.log(helpText);
    return;
  }

  if (command === "--version") {
    console.log(`scriptkit ${version}`);
    return;
  }

  if (command === "csv-logs" || command === "parse-csv-logs") {
    await runCsvLogsCli(commandArgs);
    return;
  }

  throw new Error(`Unknown command: ${command}`);
};

if (import.meta.main) {
  try {
    await runScriptkitCli(Bun.argv.slice(2));
  } catch (error) {
    console.error(toErrorMessage(error));
    console.error(helpText);
    process.exit(1);
  }
}
