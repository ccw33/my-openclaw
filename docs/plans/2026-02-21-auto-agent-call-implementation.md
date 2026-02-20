# 自动 Agent 调用实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 实现自动 agent 调用机制，主 agent 可通过 bash 调用子 agent，记录调用链路并在前端显示

**Architecture:** 每个 session 目录包含 CLAUDE.md（含主 SessionID 和调用约定）和 agent-calls.json（调用日志），API 返回时读取日志文件

**Tech Stack:** Node.js + Express + Vanilla JavaScript

---

## Task 1: 更新 CLAUDE.md 模板添加主 SessionID 和调用约定

**Files:**
- Modify: `server/routes/sessions.js:80-91`

**Step 1: 查看现有 CLAUDE.md 生成逻辑**

```bash
cat server/routes/sessions.js | head -100
```

当前生成的是简单版本，需要更新为包含：
- 主 Session ID
- 所有 agent 信息（含 sessionId）
- 调用约定

**Step 2: 修改 CLAUDE.md 生成逻辑**

将 `server/routes/sessions.js:80-91` 替换为：

```javascript
// Generate initial CLAUDE.md with available agents
const agents = agentsService.getUserAgents(userId);
const agentsList = agents.map(a => `## ${a.name}
- sessionId: ${a.sessionId}
- 路径: ${a.sessionDir}
- 能力: ${a.capabilities}`).join('\n\n');

const claudeMdContent = `# 主 Session ID
【主 Session ID】: ${sessionId}

# Available Agents

你可以通过以下agent来完成特定任务：

${agentsList || '（暂无注册的Agent）'}

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID（所有调用都记录到这个 ID 的日志文件）
2. 在主 session 的日志文件 \`../${sessionId}/agent-calls.json\` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json

示例：
  # 在主 session 目录执行（需要先 cd 到主 session 目录）
  echo '{"action":"call_start","callerId":"aaa","targetAgent":"股票专家","targetSessionId":"bbb","context":"分析股票","timestamp":"2026-02-21T10:30:00Z"}' >> ../aaa/agent-calls.json
`;

fs.writeFileSync(path.join(projectDir, 'CLAUDE.md'), claudeMdContent);
```

**Step 3: 创建 agent-calls.json**

在同一文件添加：

```javascript
// Create empty agent-calls.json
const agentCallsContent = JSON.stringify({
    mainSessionId: sessionId,
    calls: []
}, null, 2);
fs.writeFileSync(path.join(projectDir, 'agent-calls.json'), agentCallsContent);
```

**Step 4: 提交**

```bash
git add server/routes/sessions.js
git commit -m "feat: add mainSessionID and call conventions to CLAUDE.md"
```

---

## Task 2: 更新 agents.js 注册时更新所有 session 的 CLAUDE.md

**Files:**
- Modify: `server/routes/agents.js:120-149`

**Step 1: 查看现有 updateAllSessionCLAUDE_md 函数**

```bash
cat server/routes/agents.js | tail -40
```

**Step 2: 修改 updateAllSessionCLAUDE_md 函数**

替换为包含主 SessionID 和调用约定的新版本：

```javascript
async function updateAllSessionCLAUDE_md(userId) {
    const sessionsDir = getUserSessionsDir(userId);
    const projectDir = getUserProjectDir(userId);
    const agents = agentsService.getUserAgents(userId);

    // Generate agents list
    const agentsList = agents.map(a => `## ${a.name}
- sessionId: ${a.sessionId}
- 路径: ${a.sessionDir}
- 能力: ${a.capabilities}`).join('\n\n');

    // Generate CLAUDE.md content
    const claudeMdTemplate = (mainSessionId) => `# 主 Session ID
【主 Session ID】: ${mainSessionId}

# Available Agents

你可以通过以下agent来完成特定任务：

${agentsList || '（暂无注册的Agent）'}

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 在主 session 的日志文件 \`../${mainSessionId}/agent-calls.json\` 中记录调用
3. 格式（使用 echo 追加 JSON 行）：
   - 调用前：echo '{"action":"call_start","callerId":"当前sessionId","targetAgent":"名称","targetSessionId":"目标sessionId","context":"调用上下文","timestamp":"ISO时间"}' >> ../{主SessionId}/agent-calls.json
   - 调用完成后：echo '{"action":"call_end","status":"completed","result":"结果摘要"}' >> ../{主SessionId}/agent-calls.json
`;

    // Update each session directory
    if (fs.existsSync(sessionsDir)) {
        const files = fs.readdirSync(sessionsDir).filter(f => f.endsWith('.json'));
        for (const file of files) {
            const sessionId = file.replace('.json', '');
            const sessionProjectDir = path.join(projectDir, sessionId);
            const claudeMdPath = path.join(sessionProjectDir, 'CLAUDE.md');
            const agentCallsPath = path.join(sessionProjectDir, 'agent-calls.json');

            if (fs.existsSync(sessionProjectDir)) {
                fs.writeFileSync(claudeMdPath, claudeMdTemplate(sessionId));
                // Ensure agent-calls.json exists
                if (!fs.existsSync(agentCallsPath)) {
                    fs.writeFileSync(agentCallsPath, JSON.stringify({
                        mainSessionId: sessionId,
                        calls: []
                    }, null, 2));
                }
            }
        }
    }
}
```

**Step 3: 提交**

```bash
git add server/routes/agents.js
git commit -m "feat: update CLAUDE.md with mainSessionID and call conventions"
```

---

## Task 3: 添加读取 agent-calls.json 的服务方法

**Files:**
- Modify: `server/services/claude.js`

**Step 1: 在 claude.js 中添加方法**

在类中添加读取调用日志的方法：

```javascript
// Get agent call logs for a session
getAgentCalls(userId, mainSessionId) {
    const projectDir = path.join(__dirname, '../../sessions', userId, mainSessionId, 'agent-calls.json');
    if (!fs.existsSync(projectDir)) {
        return { mainSessionId, calls: [] };
    }
    try {
        return JSON.parse(fs.readFileSync(projectDir, 'utf-8'));
    } catch (e) {
        console.error('[Claude] Error reading agent calls:', e);
        return { mainSessionId, calls: [] };
    }
}
```

**Step 2: 提交**

```bash
git add server/services/claude.js
git commit -m "feat: add getAgentCalls method"
```

---

## Task 4: 修改 chat.js 返回 agentCalls

**Files:**
- Modify: `server/routes/chat.js:220-240`

**Step 1: 查看 stream 结束时的处理**

在 `stream.on('close', ...)` 中添加返回 agentCalls：

```javascript
stream.on('close', async () => {
    // Add AI response to history
    const aiMsg = {
        role: 'assistant',
        content: fullResponse,
        timestamp: new Date().toISOString()
    };
    session.messages.push(aiMsg);
    session.updatedAt = new Date().toISOString();

    fs.writeFileSync(sessionPath, JSON.stringify(session, null, 2));

    // Get agent call logs
    const claudeService = require('../services/claude');
    const agentCalls = claudeService.getAgentCalls(userId, sessionId);

    // Clean up files
    files.forEach(f => {
        try {
            fs.unlinkSync(f.path);
        } catch (e) {}
    });

    res.write(`data: ${JSON.stringify({ type: 'done', message: aiMsg, agentCalls })}\n\n`);
    res.end();
});
```

**Step 2: 提交**

```bash
git add server/routes/chat.js
git commit -m "feat: return agentCalls in chat response"
```

---

## Task 5: 前端显示调用链路

**Files:**
- Modify: `public/js/chat.js`
- Modify: `public/js/ui.js`

**Step 1: 修改 chat.js 处理 agentCalls**

在处理 `done` 类型消息时：

```javascript
if (data.type === 'done') {
    const message = data.message;
    const agentCalls = data.agentCalls;

    // Add message to UI
    UI.appendMessage(message);

    // Display agent call chain if exists
    if (agentCalls && agentCalls.calls && agentCalls.calls.length > 0) {
        UI.displayAgentCallChain(agentCalls.calls);
    }

    // Scroll to bottom
    scrollToBottom();
}
```

**Step 2: 在 ui.js 添加 displayAgentCallChain 方法**

```javascript
// Display agent call chain
displayAgentCallChain(calls) {
    const container = document.getElementById('messages-container');

    // Build call chain string
    const chain = calls.map(call => call.targetAgent).join(' → ');
    const chainHtml = `
        <div class="agent-call-chain">
            <div class="chain-label">调用链路</div>
            <div class="chain-path">${chain}</div>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', chainHtml);
}
```

**Step 3: 添加 CSS 样式**

在 `public/css/style.css` 末尾添加：

```css
/* Agent call chain */
.agent-call-chain {
    padding: 12px 16px;
    margin: 8px 0;
    background: var(--bg-secondary);
    border-radius: 8px;
    border-left: 3px solid var(--accent-color);
}

.agent-call-chain .chain-label {
    font-size: 12px;
    color: var(--text-muted);
    margin-bottom: 4px;
}

.agent-call-chain .chain-path {
    font-size: 14px;
    color: var(--accent-color);
}
```

**Step 4: 提交**

```bash
git add public/js/chat.js public/js/ui.js public/css/style.css
git commit -m "feat: display agent call chain in frontend"
```

---

## Task 6: 验证测试

**Step 1: 启动服务器**

```bash
npm start
```

**Step 2: 测试流程**

1. 登录账号
2. 创建两个 session，分别注册为 agent（A、B）
3. 创建第三个 session 作为主对话
4. 在主 session 发送："请调用股票专家帮我分析"
5. 检查：
   - `sessions/{userId}/{mainSessionId}/agent-calls.json` 是否有记录
   - 前端是否显示调用链路

**Step 3: 提交**

```bash
git commit --allow-empty -m "test: verify auto agent call feature"
```

---

## 任务清单

- [ ] Task 1: 更新 CLAUDE.md 模板
- [ ] Task 2: 更新 agents.js 注册逻辑
- [ ] Task 3: 添加读取 agent-calls.json 方法
- [ ] Task 4: 修改 chat.js 返回 agentCalls
- [ ] Task 5: 前端显示调用链路
- [ ] Task 6: 验证测试
