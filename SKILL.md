# scriptkit CSV 日志分析 skill

当需要分析 CSV 日志文件时，优先使用本机全局命令 `scriptkit`，不要依赖
MCP，也不要直接把大段 CSV 原文贴进上下文。

## 先确认工具可用

```bash
scriptkit --help
```

如果命令不存在，退出执行：

## 常用分析流程

先用 dryrun 观察过滤、去重和 token 压缩效果：

```bash
scriptkit csv-logs --file /absolute/path/to/logs.csv --dryrun --contains 'hasVideoSchema' --not-contains '"hasVideoSchema": true' --not-contains '"hasOutputFileUrl": true' --not-contains '"schemaStatus": "completed"' --dedupe-uploaded-logs
```

如果数量没有任何变化，和用户确认过滤参数，并退出执行。

确认数量合理后，再输出可供 AI 总结的紧凑日志：

```bash
scriptkit csv-logs --file /absolute/path/to/logs.csv --contains 'hasVideoSchema' --not-contains '"hasVideoSchema": true' --not-contains '"hasOutputFileUrl": true' --not-contains '"schemaStatus": "completed"' --dedupe-uploaded-logs --columns _time_,content --limit 500
```

拿到输出后，请按业务含义分类总结，不要逐条复述日志。重点说明：

- 剩余日志总量。
- 主要事件类型。
- 主要 loadMotionType。
- 是否还有看起来已经拿到视频/schema 的场景。
- 最可能的根因和下一步排查方向。

## 更宽松的过滤

如果只想排除 true，但保留其它所有日志：

```bash
scriptkit csv-logs --file /absolute/path/to/logs.csv --not-contains '"hasVideoSchema": true' --dedupe-uploaded-logs --columns _time_,content --limit 500
```
