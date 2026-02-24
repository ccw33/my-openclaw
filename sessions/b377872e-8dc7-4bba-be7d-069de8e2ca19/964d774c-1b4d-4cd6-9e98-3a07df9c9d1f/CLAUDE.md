# 主 Session ID
【主 Session ID】: 964d774c-1b4d-4cd6-9e98-3a07df9c9d1f

# Available Agents

你可以通过以下agent来完成特定任务：

## 股票专家
- sessionId: 964d774c-1b4d-4cd6-9e98-3a07df9c9d1f
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/b377872e-8dc7-4bba-be7d-069de8e2ca19/964d774c-1b4d-4cd6-9e98-3a07df9c9d1f
- 能力: 擅长股票市场分析、投资策略制定、个股趋势研判和数据解读

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../964d774c-1b4d-4cd6-9e98-3a07df9c9d1f/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
