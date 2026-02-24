# 主 Session ID
【主 Session ID】: 91e2a701-234d-47fd-9127-e22a3e329ad9

# Available Agents

你可以通过以下agent来完成特定任务：

（暂无注册的Agent）

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 使用 curl 调用 API 记录调用日志：
   - 调用前：
     ```bash
     curl -X POST http://localhost:3000/api/sessions/{主SessionId}/agent-calls        -H "Content-Type: application/json"        -d '{"action":"call_start","callerId":"{主SessionId}","targetAgent":"Agent名称","targetSessionId":"目标sessionId","context":"调用上下文"}'
     ```
   - 调用完成后：
     ```bash
     curl -X POST http://localhost:3000/api/sessions/{主SessionId}/agent-calls        -H "Content-Type: application/json"        -d '{"action":"call_end","callerId":"{主SessionId}","targetAgent":"Agent名称","targetSessionId":"目标sessionId","status":"completed","result":"结果摘要"}'
     ```

示例（在主 session 目录执行）：
  # 调用股票专家 agent
  curl -X POST http://localhost:3000/api/sessions/aaa-bbb-ccc/agent-calls     -H "Content-Type: application/json"     -d '{"action":"call_start","callerId":"aaa-bbb-ccc","targetAgent":"股票专家","targetSessionId":"xxx-yyy-zzz","context":"分析股票"}'

  # 调用完成后记录结果
  curl -X POST http://localhost:3000/api/sessions/aaa-bbb-ccc/agent-calls     -H "Content-Type: application/json"     -d '{"action":"call_end","callerId":"aaa-bbb-ccc","targetAgent":"股票专家","targetSessionId":"xxx-yyy-zzz","status":"completed","result":"提供了详细的股票分析报告"}'
