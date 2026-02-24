# 主 Session ID
【主 Session ID】: afa7944b-08cd-4f04-90bf-d41e28153278

# Available Agents

你可以通过以下agent来完成特定任务：

## 股票专家
- sessionId: afa7944b-08cd-4f04-90bf-d41e28153278
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/56bdf386-834e-4e01-b1fe-bd047e4662eb/afa7944b-08cd-4f04-90bf-d41e28153278
- 能力: 擅长股票技术分析、基本面研究、个股行情判断、投资策略制定和风险管理建议

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../afa7944b-08cd-4f04-90bf-d41e28153278/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
