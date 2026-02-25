# 主 Session ID
【主 Session ID】: 819cdb1f-7c26-4abe-a129-833e55519e83

# Available Agents

你可以通过以下agent来完成特定任务：

## 方法达人
- sessionId: 819cdb1f-7c26-4abe-a129-833e55519e83
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/c24d11f8-1e18-48ad-80e0-eec31992d187/819cdb1f-7c26-4abe-a129-833e55519e83
- 能力: 精通Superpowers开发方法论，擅长设计优先、测试驱动和系统化调试

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../819cdb1f-7c26-4abe-a129-833e55519e83/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
