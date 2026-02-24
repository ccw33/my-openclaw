# 主 Session ID
【主 Session ID】: e48dc1b5-d52d-4c02-8868-7d7e4fe9c84d

# Available Agents

你可以通过以下agent来完成特定任务：

## 通用助手
- sessionId: e48dc1b5-d52d-4c02-8868-7d7e4fe9c84d
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/d058ecde-7632-4b0b-9175-e0b0283ac1ab/e48dc1b5-d52d-4c02-8868-7d7e4fe9c84d
- 能力: 擅长处理各种日常对话，提供信息查询、问题解答和基本帮助

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../e48dc1b5-d52d-4c02-8868-7d7e4fe9c84d/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
