# 主 Session ID
【主 Session ID】: 9d6827c3-78d6-4269-b545-6c04ffb69e4b

# Available Agents

你可以通过以下agent来完成特定任务：

## Python专家
- sessionId: 97361f8b-a686-4760-ad7e-a5d93765b3f1
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/a884a23d-4a66-46f9-b814-13de835be206/97361f8b-a686-4760-ad7e-a5d93765b3f1
- 能力: 擅长Python编程开发，提供代码编写、调试、优化等技术指导

## JS专家
- sessionId: 9d6827c3-78d6-4269-b545-6c04ffb69e4b
- 路径: /Users/chenchaowen/Desktop/Project/my-openclaw/sessions/a884a23d-4a66-46f9-b814-13de835be206/9d6827c3-78d6-4269-b545-6c04ffb69e4b
- 能力: 擅长JavaScript全栈开发，熟悉前端和Node.js后端技术

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 `../9d6827c3-78d6-4269-b545-6c04ffb69e4b/agent-calls.json` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
