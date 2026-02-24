# 主 Session ID
【主 Session ID】: f1252c17-0cbf-4bc3-b9b8-fa778aebe2a9

# Available Agents

你可以通过以下agent来完成特定任务：

## Python编程助手
- sessionId: 5bd53b26-08e4-4b88-9c73-bee606568fe9
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/3040dce4-7458-4b0c-b1fc-360a145f5f9b/5bd53b26-08e4-4b88-9c73-bee606568fe9
- 能力: 提供Python编程指导、代码审查、调试排错、性能优化和最佳实践建议

## JS专家
- sessionId: 3c9ded7a-cbd9-41cc-8229-0e691ebc4ad6
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/3040dce4-7458-4b0c-b1fc-360a145f5f9b/3c9ded7a-cbd9-41cc-8229-0e691ebc4ad6
- 能力: 擅长JavaScript开发，可处理前端页面、后端服务及Node.js全栈开发任务

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID（所有调用都记录到这个 ID 的日志文件）
2. 在主 session 的日志文件 `../f1252c17-0cbf-4bc3-b9b8-fa778aebe2a9/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json

示例：
  # 在主 session 目录执行（需要先 cd 到主 session 目录）
  echo '{"action":"call_start","callerId":"aaa","targetAgent":"股票专家","targetSessionId":"bbb","context":"分析股票","timestamp":"2026-02-21T10:30:00Z"}' >> ../aaa/agent-calls.json
