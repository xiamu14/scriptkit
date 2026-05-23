# scriptkit

Local command-line script tools for AI-assisted analysis.

## Setup

```bash
bun install
```

## Install local global command

```bash
bun link
```

After installation, the global command is:

```bash
scriptkit --help
```

## CSV logs

Reads a CSV log file, filters rows, removes duplicates, and returns compact text
for AI analysis.

Supported inputs include:

- `--file`: absolute CSV log file path
- `--level`: allowed log levels
- `--contains`: case-insensitive search across the row
- `--not-contains`: case-insensitive exclusion across the row
- `--field`: exact field match as `key=value`
- `--since` / `--until`: timestamp range
- `--dedupe-by`: fields used to remove duplicate rows
- `--dedupe-uploaded-logs`: remove duplicate uploaded application logs
- `--columns`: fields included in the output
- `--limit`: maximum returned rows

Dryrun only prints token comparison and does not print parsed rows:

```bash
scriptkit csv-logs --file /absolute/path/to/logs.csv --dryrun
```

Filtering and dedupe options are also supported:

```bash
scriptkit csv-logs --file /absolute/path/to/logs.csv --dryrun --contains '"hasVideoSchema": false' --not-contains '"ignored": true' --dedupe-by traceId,message
```

## Check

```bash
bun test
bun run typecheck
bun run check
```

## MCP fallback

The old MCP server is still available as a fallback:

```bash
bun run mcp.ts
```

Stable local URL mode:

```bash
bun run dev
```

MCP endpoint:

```text
http://mcpkit.localhost:1355/mcp
```

Health check:

```text
http://mcpkit.localhost:1355/health
```


## 下载 CSV 前的源头去重建议

同一条前端上报日志通常会在后端出现两份：

- `ApplicationController`
- `ResponseInterceptor`

它们通常不是两次真实业务事件，而是同一次
`/application/error-report` 请求在后端两个位置各打了一条日志。

如果日志平台支持查询过滤，下载 CSV 时优先只保留
`ApplicationController`：

```text
content 包含 "\"context\":\"ApplicationController\""
```

或者直接排除 `ResponseInterceptor`：

```text
content 不包含 "\"context\":\"ResponseInterceptor\""
```

推荐下载条件：

```text
content 包含 "MotionVideoSkeletonStuck"
AND content 包含 "hasVideoSchema"
AND content 不包含 "\"context\":\"ResponseInterceptor\""
```

这样下载出来的 CSV 会更干净，后续分析时不需要再处理一倍的重复后端日志。
