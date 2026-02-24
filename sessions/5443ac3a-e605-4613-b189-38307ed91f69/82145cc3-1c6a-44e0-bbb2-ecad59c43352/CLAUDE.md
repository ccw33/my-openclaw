# 主 Session ID
【主 Session ID】: 82145cc3-1c6a-44e0-bbb2-ecad59c43352

# Available Agents

你可以通过以下agent来完成特定任务：

## 股票专家
- sessionId: 82145cc3-1c6a-44e0-bbb2-ecad59c43352
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/5443ac3a-e605-4613-b189-38307ed91f69/82145cc3-1c6a-44e0-bbb2-ecad59c43352
- 能力: 擅长股票数据分析、投资组合管理、技术指标计算、金融数据API集成等投资工具开发

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../82145cc3-1c6a-44e0-bbb2-ecad59c43352/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
