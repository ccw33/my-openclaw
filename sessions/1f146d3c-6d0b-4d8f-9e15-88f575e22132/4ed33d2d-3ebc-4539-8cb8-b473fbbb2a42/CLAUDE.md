# 主 Session ID
【主 Session ID】: 4ed33d2d-3ebc-4539-8cb8-b473fbbb2a42

# Available Agents

你可以通过以下agent来完成特定任务：

## Agent
- sessionId: 4ed33d2d-3ebc-4539-8cb8-b473fbbb2a42
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/1f146d3c-6d0b-4d8f-9e15-88f575e22132/4ed33d2d-3ebc-4539-8cb8-b473fbbb2a42
- 能力: 多功能助手

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../4ed33d2d-3ebc-4539-8cb8-b473fbbb2a42/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
