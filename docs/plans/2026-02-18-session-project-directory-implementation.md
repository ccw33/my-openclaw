# Session 项目目录实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 每个 session 对应一个独立的项目目录，Claude CLI 在该目录下执行以加载项目上下文。

**Architecture:** 创建 sessions/{userId}/{sessionName}/ 目录结构，用 Claude CLI 总结用户第一条消息的意图来命名目录。

**Tech Stack:** Node.js, Express, Claude Code CLI

---

## Task 1: 添加意图总结服务方法

**Files:**
- Modify: `server/services/claude.js:1-151`

**Step 1: 添加 summarizeIntent 方法**

在 `ClaudeService` 类中添加新方法：

```javascript
// Summarize user intent from first message
async summarizeIntent(userMessage) {
    const prompt = `用一句话总结以下用户请求的核心意图（不超过30个字符，直接返回总结，不要任何前缀或解释）：${userMessage}`;

    return new Promise((resolve, reject) => {
        let result = '';
        const claude = spawn(this.claudePath, ['--print'], {
            cwd: process.cwd(),
            env: { ...process.env }
        });

        claude.stdin.write(prompt);
        claude.stdin.end();

        claude.stdout.on('data', (data) => {
            result += data.toString();
        });

        claude.on('close', () => {
            // Clean up result: remove quotes, trim, limit to 30 chars
            let name = result.trim().replace(/^["']|["']$/g, '').substring(0, 30);
            // Remove illegal characters for directory names
            name = name.replace(/[\\/:*?"<>|]/g, '');
            resolve(name || '新对话');
        });

        claude.on('error', reject);

        setTimeout(() => {
            claude.kill();
            resolve('新对话');
        }, 30000);
    });
}
```

**Step 2: 添加 getProjectDir 方法**

```javascript
// Get project directory for a session
getProjectDir(userId, projectDirName) {
    return path.join(__dirname, '../../sessions', userId, projectDirName);
}
```

**Step 3: 添加 generateUniqueDirName 方法**

```javascript
// Generate unique directory name to avoid conflicts
async generateUniqueDirName(userId, baseName) {
    const baseDir = path.join(__dirname, '../../sessions', userId);
    let dirName = baseName;
    let counter = 0;

    while (fs.existsSync(path.join(baseDir, dirName))) {
        counter++;
        dirName = `${baseName}-${counter}`;
    }

    return dirName;
}
```

**Step 4: 运行测试验证**

Run: `node -e "const cs = require('./server/services/claude'); cs.summarizeIntent('帮我写一个计算器').then(console.log)"`
Expected: 输出总结的名称

**Step 5: Commit**

```bash
git add server/services/claude.js
git commit -m "feat: 添加意图总结和项目目录方法"
```

---

## Task 2: 修改 Session 创建逻辑

**Files:**
- Modify: `server/routes/sessions.js:52-79`

**Step 1: 添加获取项目目录路径的函数**

在 `sessions.js` 文件顶部添加：

```javascript
// Get user project directory base
function getUserProjectDir(userId) {
    return path.join(__dirname, '../../sessions', userId);
}

// Get session project directory path
function getSessionProjectDir(userId, projectDirName) {
    return path.join(getUserProjectDir(userId), projectDirName);
}
```

**Step 2: 修改创建 session 的路由**

将创建 session 的 POST 路由改为异步，并添加目录创建逻辑：

```javascript
// Create new session
router.post('/', async (req, res) => {
    const userId = req.session.userId;
    const { firstMessage } = req.body; // Optional: pass first message to summarize

    const sessionsDir = getUserSessionsDir(userId);
    if (!fs.existsSync(sessionsDir)) {
        fs.mkdirSync(sessionsDir, { recursive: true });
    }

    const sessionId = uuidv4();
    let projectDirName = '新对话';

    // If first message provided, summarize intent
    if (firstMessage) {
        try {
            const claudeService = require('../services/claude');
            projectDirName = await claudeService.summarizeIntent(firstMessage);
            projectDirName = await claudeService.generateUniqueDirName(userId, projectDirName);
        } catch (e) {
            console.error('Error summarizing intent:', e);
            projectDirName = '新对话';
        }
    }

    // Create project directory
    const projectDir = getSessionProjectDir(userId, projectDirName);
    if (!fs.existsSync(projectDir)) {
        fs.mkdirSync(projectDir, { recursive: true });
    }

    const session = {
        id: sessionId,
        projectDir: projectDirName,
        title: projectDirName,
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

**Step 3: Commit**

```bash
git add server/routes/sessions.js
git commit -m "feat: 创建session时生成项目目录"
```

---

## Task 3: 修改 Session 删除逻辑

**Files:**
- Modify: `server/routes/sessions.js:122-133`

**Step 1: 修改删除 session 的路由**

```javascript
// Delete session
router.delete('/:id', (req, res) => {
    const userId = req.session.userId;
    const sessionId = req.params.id;
    const sessionPath = path.join(getUserSessionsDir(userId), `${sessionId}.json`);

    if (!fs.existsSync(sessionPath)) {
        return res.status(404).json({ error: 'Session not found' });
    }

    // Read session to get project directory name
    const session = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));

    // Delete session file
    fs.unlinkSync(sessionPath);

    // Delete project directory
    if (session.projectDir) {
        const projectDir = getSessionProjectDir(userId, session.projectDir);
        if (fs.existsSync(projectDir)) {
            fs.rmSync(projectDir, { recursive: true, force: true });
        }
    }

    res.json({ success: true });
});
```

**Step 2: Commit**

```bash
git add server/routes/sessions.js
git commit -m "feat: 删除session时删除项目目录"
```

---

## Task 4: 修改 Chat 路由传递项目目录

**Files:**
- Modify: `server/routes/chat.js:79-84` 和 `server/routes/chat.js:163-168`

**Step 1: 修改非流式消息处理**

在 `/message` 路由中，获取 session 的 projectDir 并传递给 claudeService：

```javascript
// Get project directory
const projectDir = session.projectDir
    ? path.join(__dirname, '../../sessions', userId, session.projectDir)
    : null;

// Get AI response
const aiResponse = await claudeService.sendMessage(
    userId,
    sessionId,
    message,
    files,
    projectDir  // 新增参数
);
```

**Step 2: 修改流式消息处理**

在 `/stream` 路由中做同样修改：

```javascript
// Get project directory
const projectDir = session.projectDir
    ? path.join(__dirname, '../../sessions', userId, session.projectDir)
    : null;

// Get AI response with streaming
const { stream, response } = claudeService.sendMessageStream(
    userId,
    sessionId,
    message,
    files,
    projectDir  // 新增参数
);
```

**Step 3: Commit**

```bash
git add server/routes/chat.js
git commit -m "feat: 传递项目目录给claude service"
```

---

## Task 5: 修改 Claude Service 支持 cwd 参数

**Files:**
- Modify: `server/services/claude.js:51-105` 和 `server/services/claude.js:108-147`

**Step 1: 修改 sendMessage 方法**

在方法签名中添加 `cwd` 参数，并使用它：

```javascript
async sendMessage(userId, sessionId, userMessage, attachments = [], projectDir = null, onChunk) {
    const prompt = this.buildPrompt(userMessage, attachments);
    const workingDir = projectDir || process.cwd();

    console.log('[Claude] Running with cwd:', workingDir);

    return new Promise((resolve, reject) => {
        // ... 现有代码 ...

        const claude = spawn(this.claudePath, ['--print'], {
            cwd: workingDir,  // 使用传入的目录
            env: { ...process.env }
        });

        // ... 其余代码 ...
    });
}
```

**Step 2: 修改 sendMessageStream 方法**

同样添加 `projectDir` 参数：

```javascript
sendMessageStream(userId, sessionId, userMessage, attachments = [], projectDir = null) {
    const prompt = this.buildPrompt(userMessage, attachments);
    const workingDir = projectDir || process.cwd();

    console.log('[Claude] Streaming with cwd:', workingDir);

    const child = spawn(this.claudePath, ['--print'], {
        cwd: workingDir,  // 使用传入的目录
        env: { ...process.env }
    });

    // ... 其余代码 ...
}
```

**Step 3: 运行测试验证**

Start server and test creating a new session with a first message.

**Step 4: Commit**

```bash
git add server/services/claude.js
git commit -m "feat: claude service支持cwd参数"
```

---

## Task 6: 前端创建 Session 时传递第一条消息

**Files:**
- Modify: `public/js/chat.js`

**Step 1: 查找创建 session 的代码**

查看前端如何调用创建 session 的 API。

**Step 2: 修改创建 session 调用**

在用户发送第一条消息时，需要：
1. 先创建 session 并传递第一条消息
2. 获取返回的 projectDir
3. 然后发送消息

这需要修改前端的聊天逻辑。需要在 `sendMessage` 之前先创建 session（如果还没有 sessionId）。

具体修改需要查看前端代码结构后确定。

**Step 3: Commit**

```bash
git add public/js/chat.js
git commit -m "feat: 前端创建session时传递第一条消息"
```

---

## 执行顺序

1. Task 1: 添加意图总结服务方法
2. Task 2: 修改 Session 创建逻辑
3. Task 3: 修改 Session 删除逻辑
4. Task 4: 修改 Chat 路由传递项目目录
5. Task 5: 修改 Claude Service 支持 cwd 参数
6. Task 6: 前端创建 Session 时传递第一条消息

---

## 注意事项

1. 命名冲突处理已经在 `generateUniqueDirName` 方法中处理
2. 删除目录时使用 `fs.rmSync` 带 `force: true` 避免错误
3. 所有路径使用 `path.join` 确保跨平台兼容
