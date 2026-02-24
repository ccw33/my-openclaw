# 主 Session ID
【主 Session ID】: 417f4d5b-c3b0-488b-b3d3-0dbdd3fd79fe

# Available Agents

你可以通过以下agent来完成特定任务：

## Python助手
- sessionId: 891e9f19-f57e-48d2-b1b5-85ed5466ebf4
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/5c4d434b-90d4-487a-8b51-74e8e487a567/891e9f19-f57e-48d2-b1b5-85ed5466ebf4
- 能力: 擅长Python编程开发，可协助编写Python脚本、调试代码、解决编程问题

## JS专家
- sessionId: 417f4d5b-c3b0-488b-b3d3-0dbdd3fd79fe
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/5c4d434b-90d4-487a-8b51-74e8e487a567/417f4d5b-c3b0-488b-b3d3-0dbdd3fd79fe
- 能力: 擅长JavaScript开发、代码调试、性能优化、框架使用和架构设计

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../417f4d5b-c3b0-488b-b3d3-0dbdd3fd79fe/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
