# 主 Session ID
【主 Session ID】: c681eb22-39c8-4e13-bcbc-83180a07a4db

# Available Agents

你可以通过以下agent来完成特定任务：

## 股票专家
- sessionId: c681eb22-39c8-4e13-bcbc-83180a07a4db
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/d4138dff-c559-41ee-bf4d-7752b52ae404/c681eb22-39c8-4e13-bcbc-83180a07a4db
- 能力: 提供专业的股票数据分析、行情趋势预测、投资组合建议、风险管理策略以及市场研究报告

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../c681eb22-39c8-4e13-bcbc-83180a07a4db/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
