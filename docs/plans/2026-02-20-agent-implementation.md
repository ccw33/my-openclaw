# Agent 功能实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 实现多Agent系统，每个session可注册为agent，其他agent可通过CLAUDE.md自主发现并调用

**Architecture:** 每个session有agentic开关，打开时调用AI生成agent名称和能力，注册到agents中心，注册/注销时更新所有session的CLAUDE.md

**Tech Stack:** Node.js + Express + Claude Code CLI

---

## Task 1: 创建 agents.json 存储文件

**Files:**
- Create: `server/data/agents.json`

**Step 1: 创建空白的 agents.json**

```json
{
  "agents": []
}
```

**Step 2: 提交**

```bash
git add server/data/agents.json
git commit -m "feat: add agents.json storage"
```

---

## Task 2: 创建 agents 服务模块

**Files:**
- Create: `server/services/agents.js`
- Test: 直接通过 API 测试

**Step 1: 创建 server/services/agents.js**

```javascript
const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '../data/agents.json');

function loadAgents() {
    try {
        const data = fs.readFileSync(DATA_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (err) {
        return { agents: [] };
    }
}

function saveAgents(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function getUserAgents(userId) {
    const data = loadAgents();
    return data.agents.filter(a => a.userId === userId);
}

function addAgent(agent) {
    const data = loadAgents();
    data.agents.push(agent);
    saveAgents(data);
}

function removeAgent(agentId, userId) {
    const data = loadAgents();
    data.agents = data.agents.filter(a => !(a.id === agentId && a.userId === userId));
    saveAgents(data);
}

function getAgentById(agentId, userId) {
    const data = loadAgents();
    return data.agents.find(a => a.id === agentId && a.userId === userId);
}

module.exports = {
    loadAgents,
    saveAgents,
    getUserAgents,
    addAgent,
    removeAgent,
    getAgentById
};
```

**Step 2: 测试服务模块**

```bash
node -e "const agents = require('./server/services/agents'); console.log(agents.loadAgents());"
```

**Step 3: 提交**

```bash
git add server/services/agents.js
git commit -m "feat: add agents service module"
```

---

## Task 3: 添加 generateAgentProfile 方法

**Files:**
- Modify: `server/services/claude.js`

**Step 1: 添加 generateAgentProfile 方法**

在 `server/services/claude.js` 的 ClaudeService 类中添加：

```javascript
async generateAgentProfile(messages) {
    const prompt = `请分析以下对话记录，生成一个agent描述。

要求：
1. name: 用2-4个中文字符生成一个简洁的agent名称（如"股票专家"、"小红书运营"）
2. capabilities: 用30-50个中文字符描述这个agent擅长做什么

对话记录：
${messages.map(m => `${m.role === 'user' ? '用户' : '助手'}: ${m.content}`).join('\n')}

请只返回JSON格式，不要其他内容：
{"name": "名称", "capabilities": "描述"}`;

    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            if (!killed) {
                claude.kill();
                reject(new Error('generateAgentProfile timeout'));
            }
        }, 30000);

        let killed = false;
        let output = '';

        const claude = spawn(this.claudePath, [
            '--print',
            '--dangerously-skip-permissions'
        ], {
            cwd: this.defaultSessionDir || process.cwd(),
            env: { ...process.env }
        });

        claude.stdout.on('data', (data) => {
            output += data.toString();
        });

        claude.on('close', (code) => {
            killed = true;
            clearTimeout(timeout);
            if (code === 0) {
                try {
                    const jsonMatch = output.match(/\{[\s\S]*\}/);
                    if (jsonMatch) {
                        const result = JSON.parse(jsonMatch[0]);
                        resolve({
                            name: result.name?.substring(0, 30) || 'Agent',
                            capabilities: result.capabilities?.substring(0, 200) || '多功能助手'
                        });
                    } else {
                        resolve({ name: 'Agent', capabilities: '多功能助手' });
                    }
                } catch (e) {
                    resolve({ name: 'Agent', capabilities: '多功能助手' });
                }
            } else {
                reject(new Error('generateAgentProfile failed'));
            }
        });

        claude.on('error', (err) => {
            killed = true;
            clearTimeout(timeout);
            reject(err);
        });

        claude.stdin.write(prompt);
        claude.stdin.end();
    });
}
```

注意：在类开头添加 `defaultSessionDir` 属性：
```javascript
this.defaultSessionDir = path.join(__dirname, '../../sessions');
```

**Step 2: 提交**

```bash
git add server/services/claude.js
git commit -m "feat: add generateAgentProfile method"
```

---

## Task 4: 创建 agents API 路由

**Files:**
- Create: `server/routes/agents.js`

**Step 1: 创建 server/routes/agents.js**

```javascript
const express = require('express');
const router = express.Router();
const agentsService = require('../services/agents');
const claudeService = require('../services/claude');
const sessionService = require('../services/session');
const fs = require('fs');
const path = require('path');

// 获取当前用户所有agent
router.get('/', async (req, res) => {
    try {
        const userId = req.session.userId;
        const agents = agentsService.getUserAgents(userId);
        res.json(agents);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 注册agent（打开开关）
router.post('/', async (req, res) => {
    try {
        const userId = req.session.userId;
        const { sessionId } = req.body;

        if (!sessionId) {
            return res.status(400).json({ error: 'sessionId required' });
        }

        // 获取session消息
        const session = await sessionService.getSession(userId, sessionId);
        if (!session) {
            return res.status(404).json({ error: 'Session not found' });
        }

        if (session.messages.length === 0) {
            return res.status(400).json({ error: 'No messages in session' });
        }

        // 生成agent profile
        const claude = new claudeService.ClaudeService();
        const profile = await claude.generateAgentProfile(session.messages);

        const agent = {
            id: require('crypto').randomUUID(),
            userId,
            sessionId,
            sessionDir: path.join(__dirname, '../../sessions', userId, sessionId),
            name: profile.name,
            capabilities: profile.capabilities,
            createdAt: new Date().toISOString()
        };

        // 保存agent
        agentsService.addAgent(agent);

        // 更新所有session的CLAUDE.md
        await updateAllSessionCLAUDE_md(userId);

        res.json(agent);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 注销agent（关闭开关）
router.delete('/:id', async (req, res) => {
    try {
        const userId = req.session.userId;
        const { id } = req.params;

        const agent = agentsService.getAgentById(id, userId);
        if (!agent) {
            return res.status(404).json({ error: 'Agent not found' });
        }

        agentsService.removeAgent(id, userId);

        // 更新所有session的CLAUDE.md
        await updateAllSessionCLAUDE_md(userId);

        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 更新所有session的CLAUDE.md
async function updateAllSessionCLAUDE_md(userId) {
    const sessionsDir = path.join(__dirname, '../../sessions', userId);
    const agents = agentsService.getUserAgents(userId);

    // 生成CLAUDE.md内容
    const claudeMdContent = `# Available Agents

你可以通过以下agent来完成特定任务：

${agents.map(a => `## ${a.name}
- 路径: ${a.sessionDir}
- 能力: ${a.capabilities}
`).join('\n')}`;

    // 更新每个session目录
    if (fs.existsSync(sessionsDir)) {
        const sessions = fs.readdirSync(sessionsDir);
        for (const sessionId of sessions) {
            const sessionDir = path.join(sessionsDir, sessionId);
            const claudeMdPath = path.join(sessionDir, 'CLAUDE.md');
            fs.writeFileSync(claudeMdPath, claudeMdContent);
        }
    }
}

module.exports = router;
```

**Step 2: 提交**

```bash
git add server/routes/agents.js
git commit -m "feat: add agents API routes"
```

---

## Task 5: 注册 agents 路由

**Files:**
- Modify: `server/index.js`

**Step 1: 添加路由注册**

在 `server/index.js` 中添加：

```javascript
const agentsRouter = require('./routes/agents');

// 在其他路由注册后添加
app.use('/api/agents', agentsRouter);
```

**Step 2: 提交**

```bash
git add server/index.js
git commit -m "feat: register agents routes"
```

---

## Task 6: 添加前端 API 调用

**Files:**
- Modify: `public/js/api.js`

**Step 1: 添加 agent API 方法**

在 `public/js/api.js` 末尾添加：

```javascript
// Agent APIs
async function getAgents() {
    const response = await fetch('/api/agents', { credentials: 'include' });
    if (!response.ok) throw new Error('Failed to get agents');
    return response.json();
}

async function registerAgent(sessionId) {
    const response = await fetch('/api/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ sessionId })
    });
    if (!response.ok) throw new Error('Failed to register agent');
    return response.json();
}

async function unregisterAgent(agentId) {
    const response = await fetch(`/api/agents/${agentId}`, {
        method: 'DELETE',
        credentials: 'include'
    });
    if (!response.ok) throw new Error('Failed to unregister agent');
    return response.json();
}
```

**Step 2: 在文件开头导出**

找到 `const API = {` 那一行，添加：

```javascript
const API = {
    // ... 现有方法
    getAgents,
    registerAgent,
    unregisterAgent
};
```

**Step 3: 提交**

```bash
git add public/js/api.js
git commit -m "feat: add agent API methods"
```

---

## Task 7: 添加前端 UI

**Files:**
- Modify: `public/index.html`

**Step 1: 添加 agent 开关 UI**

在 session 列表项中添加 agent 开关（找到 sessions-list 相关代码）：

在每个 session 项中添加：
```html
<button class="agent-toggle-btn" data-session-id="${session.id}" title="注册为Agent">
    ${session.isAgent ? '🤖' : '⚪'}
</button>
```

**Step 2: 添加 agent 中心入口**

在侧边栏 header 或 footer 添加：

```html
<button id="agents-center-btn" class="btn-secondary">🤖 Agent中心</button>
```

**Step 3: 提交**

```bash
git add public/index.html
git commit -m "feat: add agent UI elements"
```

---

## Task 8: 处理 agent 开关事件

**Files:**
- Modify: `public/js/app.js`

**Step 1: 添加 agent 开关处理**

在 `initEventListeners` 方法中添加：

```javascript
// Agent 开关按钮
document.querySelectorAll('.agent-toggle-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const sessionId = btn.dataset.sessionId;
        const isAgent = btn.classList.contains('is-agent');

        try {
            if (isAgent) {
                await API.unregisterAgent(sessionId);
                btn.textContent = '⚪';
                btn.classList.remove('is-agent');
            } else {
                await API.registerAgent(sessionId);
                btn.textContent = '🤖';
                btn.classList.add('is-agent');
            }
        } catch (err) {
            alert(err.message);
        }
    });
});
```

**Step 2: 添加 agent 状态检查**

在加载 session 列表时，检查哪些 session 已经是 agent：

```javascript
async loadSessions() {
    const sessions = await API.getSessions();
    const agents = await API.getAgents();
    const agentSessionIds = new Set(agents.map(a => a.sessionId));

    // 渲染时传递 isAgent 状态
    UI.renderSessions(sessions, agentSessionIds);
}
```

**Step 3: 更新 UI.renderSessions 支持 agent 状态**

修改 `public/js/ui.js` 中的 `renderSessions` 方法，添加 agent 状态渲染

**Step 4: 提交**

```bash
git add public/js/app.js public/js/ui.js
git commit -m "feat: handle agent toggle events"
```

---

## Task 9: 添加初始 CLAUDE.md 生成

**Files:**
- Modify: `server/routes/sessions.js`

**Step 1: 在创建 session 时生成 CLAUDE.md**

在创建 session 的逻辑中添加：

```javascript
// 创建 session 目录
const sessionDir = path.join(SESSIONS_DIR, userId, sessionId);
fs.mkdirSync(sessionDir, { recursive: true });

// 生成初始 CLAUDE.md
const agents = agentsService.getUserAgents(userId);
const claudeMdContent = `# Available Agents

你可以通过以下agent来完成特定任务：

${agents.length > 0 ? agents.map(a => `## ${a.name}
- 路径: ${a.sessionDir}
- 能力: ${a.capabilities}
`).join('\n') : '（暂无注册的Agent）'}`;

fs.writeFileSync(path.join(sessionDir, 'CLAUDE.md'), claudeMdContent);
```

**Step 2: 提交**

```bash
git add server/routes/sessions.js
git commit -m "feat: generate CLAUDE.md when creating session"
```

---

## Task 10: 验证测试

**Step 1: 启动服务器**

```bash
npm start
```

**Step 2: 测试流程**
1. 登录账号
2. 创建新 session
3. 发送几条消息（如股票相关）
4. 点击 agent 开关
5. 检查 agents.json 是否有数据
6. 创建另一个 session
7. 检查新 session 目录下 CLAUDE.md 是否包含 agent 信息

**Step 3: 提交**

```bash
git commit --allow-empty -m "test: verify agent registration works"
```
