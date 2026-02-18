# Session 项目目录实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 每个 session 对应独立的项目目录，Claude Code CLI 在各自目录运行并通过 `--continue` 继承对话历史

**Architecture:** Session 创建时生成 UUID 目录，消息发送时使用 `--continue` 继续对话

**Tech Stack:** Node.js, Express, Claude Code CLI

---

## Task 1: Session 创建时创建项目目录

**Files:**
- Modify: `server/routes/sessions.js:62-89`

**Step 1: 修改 sessions.js 的 POST 路由，添加项目目录创建**

```javascript
// Create new session
router.post('/', (req, res) => {
    const userId = req.session.userId;
    const sessionsDir = getUserSessionsDir(userId);

    if (!fs.existsSync(sessionsDir)) {
        fs.mkdirSync(sessionsDir, { recursive: true });
    }

    const sessionId = uuidv4();

    // Create project directory for this session
    const projectDir = getSessionProjectDir(userId, sessionId);
    if (!fs.existsSync(projectDir)) {
        fs.mkdirSync(projectDir, { recursive: true });
    }

    const session = {
        id: sessionId,
        projectDir: sessionId,  // 使用 sessionId 作为项目目录名
        title: 'New Chat',
        messages: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    const sessionPath = path.join(sessionsDir, `${sessionId}.json`);
    fs.writeFileSync(sessionPath, JSON.stringify(session, null, 2));

    res.json({
        id: session.id,
        projectDir: session.projectDir,
        title: session.title,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        messageCount: 0
    });
});
```

**Step 2: 添加删除 session 时删除项目目录**

```javascript
// Delete session
router.delete('/:id', (req, res) => {
    const userId = req.session.userId;
    const sessionId = req.params.id;
    const sessionPath = path.join(getUserSessionsDir(userId), `${sessionId}.json`);

    if (!fs.existsSync(sessionPath)) {
        return res.status(404).json({ error: 'Session not found' });
    }

    // Delete project directory
    const projectDir = getSessionProjectDir(userId, sessionId);
    if (fs.existsSync(projectDir)) {
        fs.rmSync(projectDir, { recursive: true, force: true });
    }

    fs.unlinkSync(sessionPath);
    res.json({ success: true });
});
```

**Step 3: 运行测试验证**

Run: 启动服务器并测试创建 session，验证目录已创建

---

## Task 2: 修改 Claude 服务支持项目目录

**Files:**
- Modify: `server/services/claude.js:50-105` (sendMessage)
- Modify: `server/services/claude.js:107-147` (sendMessageStream)

**Step 1: 修改 sendMessage 方法**

修改 `server/services/claude.js` 的 `sendMessage` 方法：

```javascript
// Send message to Claude Code CLI
async sendMessage(userId, sessionId, userMessage, attachments = [], projectDir = null) {
    const prompt = this.buildPrompt(userMessage, attachments);

    console.log('[Claude] Running with stdin');

    // Determine working directory
    const cwd = projectDir || process.cwd();

    // Check if project directory exists
    if (projectDir && !fs.existsSync(projectDir)) {
        throw new Error('项目目录不存在');
    }

    return new Promise((resolve, reject) => {
        let fullResponse = '';
        let errorOutput = '';

        const claude = spawn(this.claudePath, [
            '--print',
            '--dangerously-skip-permissions',
            '--continue'
        ], {
            cwd: cwd,
            env: { ...process.env }
        });

        // Write prompt to stdin
        claude.stdin.write(prompt);
        claude.stdin.end();

        claude.stdout.on('data', (data) => {
            const text = data.toString();
            fullResponse += text;
            if (onChunk) {
                onChunk(text);
            }
        });

        claude.stderr.on('data', (data) => {
            const text = data.toString();
            // Skip info messages
            if (!text.includes('Thinking') && !text.includes('Anthropic')) {
                errorOutput += text;
            }
        });

        claude.on('close', (code) => {
            console.log('[Claude] Closed with code:', code);
            resolve(fullResponse);
        });

        claude.on('error', (err) => {
            console.error('[Claude] Error:', err);
            reject(err);
        });

        // Timeout after 5 minutes
        setTimeout(() => {
            claude.kill();
            if (fullResponse) {
                resolve(fullResponse);
            } else {
                reject(new Error('Request timed out'));
            }
        }, 5 * 60 * 1000);
    });
}
```

**Step 2: 修改 sendMessageStream 方法**

```javascript
// Send message with SSE streaming
sendMessageStream(userId, sessionId, userMessage, attachments = [], projectDir = null) {
    const prompt = this.buildPrompt(userMessage, attachments);

    console.log('[Claude] Streaming with stdin');

    // Determine working directory
    const cwd = projectDir || process.cwd();

    // Check if project directory exists
    if (projectDir && !fs.existsSync(projectDir)) {
        throw new Error('项目目录不存在');
    }

    const child = spawn(this.claudePath, [
        '--print',
        '--dangerously-skip-permissions',
        '--continue'
    ], {
        cwd: cwd,
        env: { ...process.env }
    });

    // Write prompt to stdin
    child.stdin.write(prompt);
    child.stdin.end();

    let fullResponse = '';

    child.stdout.on('data', (data) => {
        const text = data.toString();
        fullResponse += text;
    });

    child.stderr.on('data', (data) => {
        const text = data.toString();
        // Skip thinking/info messages from stderr
        if (!text.includes('Thinking') && !text.includes('Anthropic')) {
            fullResponse += text;
        }
    });

    return {
        stream: child,
        response: new Promise((resolve, reject) => {
            child.on('close', (code) => {
                console.log('[Claude stream] Closed:', code);
                resolve(fullResponse);
            });
            child.on('error', reject);
        })
    };
}
```

**Step 3: 运行测试验证**

Run: 启动服务器并发送消息，验证 Claude 在项目目录下运行

---

## Task 3: 修改 Chat 路由传递项目目录

**Files:**
- Modify: `server/routes/chat.js:78-90` (message 路由)
- Modify: `server/routes/chat.js:168-174` (stream 路由)

**Step 1: 修改 POST /message 路由**

当前代码已获取 projectDir（第 78-81 行），需要将其传递给 claudeService：

```javascript
// Get project directory
const projectDir = session.projectDir
    ? path.join(__dirname, '../../sessions', userId, session.projectDir)
    : null;

// Verify project directory exists
if (projectDir && !fs.existsSync(projectDir)) {
    return res.status(404).json({ error: '项目目录不存在' });
}

// Get AI response
const aiResponse = await claudeService.sendMessage(
    userId,
    sessionId,
    message,
    files,
    projectDir
);
```

**Step 2: 修改 POST /stream 路由**

在获取 session 后添加目录验证，并传递给 sendMessageStream：

```javascript
// Get project directory
const projectDir = session.projectDir
    ? path.join(__dirname, '../../sessions', userId, session.projectDir)
    : null;

// Verify project directory exists
if (projectDir && !fs.existsSync(projectDir)) {
    res.write(`data: ${JSON.stringify({ error: '项目目录不存在' })}\n\n`);
    res.end();
    return;
}

// Get AI response with streaming
const { stream, response } = claudeService.sendMessageStream(
    userId,
    sessionId,
    message,
    files,
    projectDir
);
```

---

## Task 4: 验证完整流程

**Step 1: 启动服务器**

```bash
npm start
```

**Step 2: 创建新 session，验证目录创建**

创建后检查 `sessions/{userId}/{sessionId}/` 目录是否存在

**Step 3: 发送消息，验证对话继续**

发送消息后检查 `.claude/` 目录是否创建

**Step 4: 多次发送消息，验证上下文继承**

---

## 实现顺序

1. Task 1: Session 创建时创建项目目录
2. Task 2: Claude 服务支持项目目录
3. Task 3: Chat 路由传递项目目录
4. Task 4: 验证完整流程
