# 自动 Agent 调用系统设计

> **Date**: 2026-02-21
> **Status**: 已通过用户审批

## 目标

实现自动 agent 调用机制：主 agent 可自主发现并调用子 agent，记录完整调用链路，并在前端显示。

---

## 1. 核心架构

### 调用流程

```
用户消息
    ↓
主 Session (sessionId=A)
    ↓
主 Agent 分析 → 需要调用子 Agent
    ↓
bash: cd /abs/path/to/sessions/{userId}/{agentSessionId} && claude --print --continue
    ↓
子 Agent 在自己目录中运行 Claude Code
    ↓
结果返回主 Agent，整合后响应用户
```

### 特点

- 利用 Claude Code 原生 bash 工具调用子 agent
- 支持递归调用（agent 可调用其他 agent）
- 所有调用记录在主 session 的日志文件中

---

## 2. CLAUDE.md 结构

每个 session 的 CLAUDE.md 包含三个部分：

```markdown
# 主 Session ID
【主 Session ID】: {mainSessionId}

# Available Agents

你可以通过以下 agent 来完成特定任务：

## 股票专家
- sessionId: {agentSessionId}
- 路径: /abs/path/to/sessions/{userId}/{agentSessionId}
- 能力: 擅长股票分析、投资建议、市场趋势解读

## 小红书运营
- sessionId: {agentSessionId2}
- 路径: /abs/path/to/sessions/{userId}/{agentSessionId2}
- 能力: 擅长小红书内容创作、爆款笔记分析

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID（所有调用都记录到这个 ID 的日志文件）
2. 在主 session 的日志文件 `../{mainSessionId}/agent-calls.json` 中记录调用开始
3. 格式：
   - 调用前写入：{"action": "call_start", "callerId": "当前sessionId", "targetAgent": "名称", "targetSessionId": "目标sessionId", "context": "调用上下文", "timestamp": "ISO时间"}
   - 调用完成后写入：{"action": "call_end", "status": "completed", "result": "结果摘要"}

示例：
  在主 session 目录执行: echo '{"action":"call_start","callerId":"aaa","targetAgent":"股票专家","targetSessionId":"bbb","context":"分析这支股票","timestamp":"2026-02-21T10:30:00Z"}' >> ../aaa/agent-calls.json
```

---

## 3. 日志文件格式

**位置**：`sessions/{userId}/{主SessionId}/agent-calls.json`

**内容**：
```json
{
  "mainSessionId": "aaa-bbb-ccc",
  "calls": [
    {
      "id": "call-uuid-1",
      "timestamp": "2026-02-21T10:30:00Z",
      "callerId": "aaa-bbb-ccc",
      "targetAgent": "股票专家",
      "targetSessionId": "ddd-eee-fff",
      "context": "帮我分析这支股票的价格走势",
      "status": "completed"
    },
    {
      "id": "call-uuid-2",
      "timestamp": "2026-02-21T10:31:00Z",
      "callerId": "ddd-eee-fff",
      "targetAgent": "数据分析专家",
      "targetSessionId": "ggg-hhh-iii",
      "context": "获取近一年的交易数据",
      "status": "completed"
    }
  ]
}
```

---

## 4. API 改动

### `POST /api/chat/stream`

**现有流程不变**，但在返回时增加：

1. 读取主 session 的 `agent-calls.json`
2. 在 SSE 响应中包含调用链路

**响应格式**：
```json
{
  "type": "done",
  "message": {
    "role": "assistant",
    "content": "..."
  },
  "agentCalls": {
    "mainSessionId": "aaa-bbb-ccc",
    "calls": [...]
  }
}
```

---

## 5. 前端显示

### 对话中显示

```
用户: 帮我分析这支股票

🤖 主Agent: [📞 调用股票专家]
📊 股票专家: [📞 调用数据分析专家] 分析完成...
🤖 主Agent: 综合分析结果...
```

### 调用链路面板

在对话区域下方或侧边栏显示：

```
--- 调用链路 ---
主会话 → 股票专家 → 数据分析专家
```

---

## 6. 数据流

```
┌─────────────────────────────────────────────────────────────┐
│                     创建 Session 时                          │
├─────────────────────────────────────────────────────────────┤
│  1. 创建 sessions/{userId}/{sessionId}/ 目录                │
│  2. 生成 CLAUDE.md（包含所有可用 agent + 主SessionID=自己） │
│  3. 创建空的 agent-calls.json                               │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   注册 Agent 时                              │
├─────────────────────────────────────────────────────────────┤
│  1. 保存 agent 到 agents.json                               │
│  2. 更新所有 session 的 CLAUDE.md                           │
│     - 包含所有 agent 信息                                    │
│     - 主SessionID 统一为每个 session 自己的 ID               │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                     聊天时                                   │
├─────────────────────────────────────────────────────────────┤
│  1. 用户发送消息                                            │
│  2. 主 Agent 分析需要调用子 agent                           │
│  3. 通过 bash 在子 agent 目录运行 claude                    │
│  4. 子 agent 调用前/后写入主 session 的 agent-calls.json    │
│  5. API 返回时读取 agent-calls.json                        │
│  6. 前端显示调用链路                                        │
└─────────────────────────────────────────────────────────────┘
```

---

## 7. 需要改动的文件

| 文件 | 改动 |
|------|------|
| `server/routes/sessions.js` | 创建 session 时生成 agent-calls.json |
| `server/routes/agents.js` | 注册/注销 agent 时更新 CLAUDE.md |
| `server/services/claude.js` | 返回时读取 agent-calls.json |
| `server/routes/chat.js` | 将 agentCalls 包含在响应中 |
| `public/js/chat.js` | 显示调用链路 |
| `public/js/ui.js` | 渲染调用链路 UI |

---

## 8. 边界情况处理

1. **日志文件不存在**：创建默认空文件 `{"mainSessionId": "...", "calls": []}`
2. **并发调用**：使用文件锁或 JSON 追加模式
3. **调用超时**：记录超时状态 `status: "timeout"`
4. **递归深度限制**：建议最大 3 层（避免无限循环）

---

## 9. 验证方法

1. 注册两个 agent（A：股票专家，B：数据分析专家）
2. 在主 session 中发送："帮我分析这支股票，需要时可以让数据专家帮忙"
3. 观察：
   - 日志文件中记录了调用链路
   - 前端显示了调用链路
