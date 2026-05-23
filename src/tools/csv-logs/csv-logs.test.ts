import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { createCsvLogsDryRun, formatCsvLogsDryRun } from "./dryrun.ts";
import { parseCsvLogs } from "./index.ts";

const fixtureDirectory = join(import.meta.dir, ".tmp");
const fixturePath = join(fixtureDirectory, "logs.csv");
const escapedJsonFixturePath = join(fixtureDirectory, "escaped-json-logs.csv");
const uploadedLogsFixturePath = join(fixtureDirectory, "uploaded-logs.csv");

const csvCell = (value: string) => `"${value.replaceAll('"', '""')}"`;

const createUploadedLogContent = (context: string, message: string) =>
  JSON.stringify({
    context,
    dto: {
      data: {
        "0": {
          group: "[MotionVideoSkeletonStuck]",
          message,
          time: "2026-05-18 10:00:00 000",
          type: "js",
        },
      },
    },
    level: 30,
  });

beforeAll(async () => {
  await mkdir(fixtureDirectory, { recursive: true });
  await Bun.write(
    fixturePath,
    [
      "timestamp,level,service,message,traceId",
      "2026-05-18T10:00:00Z,error,api,request timeout,t1",
      "2026-05-18T10:00:00Z,error,api,request timeout,t1",
      '2026-05-18T10:01:00Z,warn,worker,"retry job, attempt 1",t2',
      '2026-05-18T10:02:00Z,info,api,"healthy ""ok""",t3',
      "2026-05-18T10:03:00Z,error,api,database timeout,t4",
    ].join("\n")
  );
  await Bun.write(
    escapedJsonFixturePath,
    [
      "timestamp,level,service,message,traceId",
      '2026-05-18T10:00:00Z,error,api,"payload {\\""hasVideoSchema\\"": false}",v1',
      '2026-05-18T10:00:00Z,error,api,"payload {\\""hasVideoSchema\\"": false}",v1',
      '2026-05-18T10:01:00Z,error,api,"payload {\\""hasVideoSchema\\"": true}",v2',
      '2026-05-18T10:02:00Z,error,api,"payload {\\\\""hasVideoSchema\\\\"":false}",v3',
    ].join("\n")
  );
  await Bun.write(
    uploadedLogsFixturePath,
    [
      "content,_time_",
      `${csvCell(createUploadedLogContent("ApplicationController", "same uploaded payload"))},2026-05-18T10:00:00Z`,
      `${csvCell(createUploadedLogContent("ResponseInterceptor", "same uploaded payload"))},2026-05-18T10:00:01Z`,
      `${csvCell(createUploadedLogContent("ApplicationController", "different uploaded payload"))},2026-05-18T10:00:02Z`,
    ].join("\n")
  );
});

afterAll(async () => {
  await rm(fixtureDirectory, { force: true, recursive: true });
});

describe("parseCsvLogs", () => {
  test("filters, dedupes, limits, and returns compact text", async () => {
    const result = await parseCsvLogs({
      columns: ["timestamp", "level", "message"],
      dedupeBy: ["level", "message", "traceId"],
      filePath: fixturePath,
      levels: ["error"],
      limit: 1,
      textContains: "timeout",
    });

    expect(result.summary).toEqual({
      duplicateRowsRemoved: 1,
      inputRows: 5,
      matchedRows: 3,
      returnedRows: 1,
    });
    expect(result.output).toContain("logs[1]{timestamp,level,message}:");
    expect(result.output).toContain(
      "2026-05-18T10:00:00Z,error,request timeout"
    );
    expect(result.output).not.toContain("database timeout");
  });

  test("keeps quoted commas and escaped quotes valid in output", async () => {
    const result = await parseCsvLogs({
      columns: ["message"],
      filePath: fixturePath,
      fieldEquals: {
        traceId: "t2",
      },
    });

    expect(result.output).toContain('"retry job, attempt 1"');
  });

  test("returns an empty result with a clear summary", async () => {
    const result = await parseCsvLogs({
      filePath: fixturePath,
      levels: ["fatal"],
    });

    expect(result.summary).toEqual({
      duplicateRowsRemoved: 0,
      inputRows: 5,
      matchedRows: 0,
      returnedRows: 0,
    });
    expect(result.output).toContain("logs[0]{");
  });

  test("filters by timestamp range when a time field is available", async () => {
    const result = await parseCsvLogs({
      columns: ["timestamp", "traceId"],
      filePath: fixturePath,
      since: "2026-05-18T10:02:00Z",
      until: "2026-05-18T10:03:00Z",
    });

    expect(result.summary.returnedRows).toBe(2);
    expect(result.output).toContain("t3");
    expect(result.output).toContain("t4");
    expect(result.output).not.toContain("t2");
  });

  test("dryrun reports token savings without returning parsed rows", async () => {
    const result = await createCsvLogsDryRun({
      filePath: fixturePath,
    });
    const output = formatCsvLogsDryRun(result);

    expect(result.rawTokens).toBeGreaterThan(0);
    expect(result.parsedTokens).toBeGreaterThan(0);
    expect(output).toContain("原始输入 token：");
    expect(output).toContain("parsed token：");
    expect(output).toContain("原始日志数量：5");
    expect(output).toContain("过滤去重后日志数量：4");
    expect(output).not.toContain("request timeout");
  });

  test("filters escaped JSON content with an unescaped search string", async () => {
    const result = await parseCsvLogs({
      columns: ["traceId", "message"],
      dedupeBy: ["traceId", "message"],
      filePath: escapedJsonFixturePath,
      textContains: '"hasVideoSchema": false',
    });

    expect(result.summary).toEqual({
      duplicateRowsRemoved: 1,
      inputRows: 4,
      matchedRows: 3,
      returnedRows: 2,
    });
    expect(result.output).toContain("v1");
    expect(result.output).toContain("v3");
    expect(result.output).not.toContain("v2");
  });

  test("dryrun reports original and filtered deduped row counts", async () => {
    const result = await createCsvLogsDryRun({
      dedupeBy: ["traceId", "message"],
      filePath: escapedJsonFixturePath,
      textContains: '"hasVideoSchema": false',
    });
    const output = formatCsvLogsDryRun(result);

    expect(result.inputRows).toBe(4);
    expect(result.filteredDedupedRows).toBe(2);
    expect(output).toContain("原始日志数量：4");
    expect(output).toContain("过滤去重后日志数量：2");
    expect(output).not.toContain("hasVideoSchema");
  });

  test("excludes rows by escaped JSON content", async () => {
    const result = await parseCsvLogs({
      columns: ["traceId", "message"],
      filePath: escapedJsonFixturePath,
      textContains: "hasVideoSchema",
      textNotContains: '"hasVideoSchema": true',
    });

    expect(result.summary.returnedRows).toBe(2);
    expect(result.output).toContain("v1");
    expect(result.output).toContain("v3");
    expect(result.output).not.toContain("v2");
  });

  test("matches any repeated contains condition across deeply escaped JSON", async () => {
    const result = await parseCsvLogs({
      columns: ["traceId", "message"],
      filePath: escapedJsonFixturePath,
      textContains: ['"hasVideoSchema": false', '"hasVideoSchema": true'],
    });

    expect(result.summary.inputRows).toBe(4);
    expect(result.summary.matchedRows).toBe(4);
    expect(result.output).toContain("v1");
    expect(result.output).toContain("v2");
    expect(result.output).toContain("v3");
  });

  test("does not collapse all rows when requested dedupe fields are missing", async () => {
    const result = await parseCsvLogs({
      dedupeBy: ["missingTraceId", "missingMessage"],
      filePath: escapedJsonFixturePath,
      textContains: ['"hasVideoSchema": false', '"hasVideoSchema": true'],
    });

    expect(result.summary.returnedRows).toBe(3);
    expect(result.output).toContain("v1");
    expect(result.output).toContain("v2");
    expect(result.output).toContain("v3");
  });

  test("dedupes duplicate uploaded application logs", async () => {
    const result = await parseCsvLogs({
      dedupeUploadedLogs: true,
      filePath: uploadedLogsFixturePath,
    });

    expect(result.summary).toEqual({
      duplicateRowsRemoved: 1,
      inputRows: 3,
      matchedRows: 3,
      returnedRows: 2,
    });
    expect(result.output).toContain("same uploaded payload");
    expect(result.output).toContain("different uploaded payload");
  });
});
