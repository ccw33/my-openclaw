# 主 Session ID
【主 Session ID】: 59e1f565-7f30-41e8-9451-02a3aec22e65

# Available Agents

你可以通过以下agent来完成特定任务：

## 股票专家
- sessionId: 59e1f565-7f30-41e8-9451-02a3aec22e65
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/a434fa87-88dd-48cb-ab47-cd8d96abeeaf/59e1f565-7f30-41e8-9451-02a3aec22e65
- 能力: 擅长股票技术分析、基本面分析，解读K线图、财务报表和市场趋势，为投资决策提供专业建议。

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../59e1f565-7f30-41e8-9451-02a3aec22e65/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
