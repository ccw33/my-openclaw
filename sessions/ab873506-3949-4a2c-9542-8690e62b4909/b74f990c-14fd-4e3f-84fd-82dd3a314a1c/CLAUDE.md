# 主 Session ID
【主 Session ID】: b74f990c-14fd-4e3f-84fd-82dd3a314a1c

# Available Agents

你可以通过以下agent来完成特定任务：

## 股票专家
- sessionId: b74f990c-14fd-4e3f-84fd-82dd3a314a1c
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/ab873506-3949-4a2c-9542-8690e62b4909/b74f990c-14fd-4e3f-84fd-82dd3a314a1c
- 能力: 提供股票数据分析、技术面与基本面分析、投资策略建议等服务

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../b74f990c-14fd-4e3f-84fd-82dd3a314a1c/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
