# 主 Session ID
【主 Session ID】: bf733501-35ed-4fe0-abb5-b3fbef6033d2

# Available Agents

你可以通过以下agent来完成特定任务：

## Python专家
- sessionId: 7aaebaff-c81f-4295-9d3b-c14047bca3b5
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/386d4c13-f7d3-4faf-804b-555d49cbc0d8/7aaebaff-c81f-4295-9d3b-c14047bca3b5
- 能力: 擅长Python编程，能够编写和调试Python代码

## JS专家
- sessionId: 1676c21e-3f99-45ff-b892-94f1e99f9779
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/386d4c13-f7d3-4faf-804b-555d49cbc0d8/1676c21e-3f99-45ff-b892-94f1e99f9779
- 能力: 精通JavaScript开发，包括前端页面开发、Node.js后端服务编写、代码调试和性能优化。

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../bf733501-35ed-4fe0-abb5-b3fbef6033d2/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
