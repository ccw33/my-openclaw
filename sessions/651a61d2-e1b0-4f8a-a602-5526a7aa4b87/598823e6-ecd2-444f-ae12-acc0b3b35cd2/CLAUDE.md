# 主 Session ID
【主 Session ID】: 598823e6-ecd2-444f-ae12-acc0b3b35cd2

# Available Agents

你可以通过以下agent来完成特定任务：

（暂无注册的Agent）

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID（所有调用都记录到这个 ID 的日志文件）
2. 在主 session 的日志文件 `../598823e6-ecd2-444f-ae12-acc0b3b35cd2/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json

示例：
  # 在主 session 目录执行（需要先 cd 到主 session 目录）
  echo '{"action":"call_start","callerId":"aaa","targetAgent":"股票专家","targetSessionId":"bbb","context":"分析股票","timestamp":"2026-02-21T10:30:00Z"}' >> ../aaa/agent-calls.json
