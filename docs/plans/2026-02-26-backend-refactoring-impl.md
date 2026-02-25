# 后端轻量级重构实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 对后端代码进行轻量级重构，消除重复代码，提取路径常量，添加统一错误处理，保持 API 行为完全不变。

**Architecture:** 通过抽取共享函数和配置常量来消除代码重复，添加中间件层统一错误处理。所有改动均为轻量级，不改变现有架构。

**Tech Stack:** Node.js, Express, Jest

---

## 任务清单

### Task 1: 创建路径配置模块

**Files:**
- Create: `server/config/paths.js`

**Step 1: 创建 config 目录和 paths.js 文件**

```bash
mkdir -p server/config
```

**Step 2: 编写路径配置模块**

```javascript
const path = require('path');

const DATA_DIR = path.join(__dirname, '../data');
const SESSIONS_DIR = path.join(DATA_DIR, 'sessions');
const UPLOADS_DIR = path.join(__dirname, '../uploads');
const WORKSPACE_DIR = path.join(__dirname, '../../sessions');

module.exports = {
    DATA_DIR,
    SESSIONS_DIR,
    UPLOADS_DIR,
    WORKSPACE_DIR,

    getSessionPath(userId, sessionId) {
        return path.join(SESSIONS_DIR, userId, `${sessionId}.json`);
    },

    getUploadPath(userId) {
        return path.join(UPLOADS_DIR, userId);
    },

    getWorkspacePath(userId, projectDir) {
        if (!projectDir) return null;
        return path.join(WORKSPACE_DIR, userId, projectDir);
    }
};
```

**Step 3: Commit**

```bash
git add server/config/paths.js
git commit -m "refactor: add paths configuration module"
```

---

### Task 2: 创建统一错误处理中间件

**Files:**
- Create: `server/middleware/errorHandler.js`

**Step 1: 创建 middleware 目录和 errorHandler.js 文件**

```bash
mkdir -p server/middleware
```

**Step 2: 编写错误处理中间件**

```javascript
function errorHandler(err, req, res, next) {
    console.error('[Error]', err);

    const status = err.status || err.statusCode || 500;
    const message = err.message || 'Internal server error';

    // 避免在生产环境泄露敏感信息
    const errorResponse = process.env.NODE_ENV === 'production' && status >= 500
        ? { error: 'Internal server error' }
        : { error: message };

    res.status(status).json(errorResponse);
}

module.exports = errorHandler;
```

**Step 3: 在 index.js 中注册中间件**

**Modify:** `server/index.js`

在文件末尾 `app.listen` 之前添加:

```javascript
// Error handling
const errorHandler = require('./middleware/errorHandler');
app.use(errorHandler);
```

**Step 4: Commit**

```bash
git add server/middleware/errorHandler.js server/index.js
git commit -m "refactor: add unified error handler middleware"
```

---

### Task 3: 创建 Session 服务模块

**Files:**
- Create: `server/services/session.js`

**Step 1: 编写 session 服务模块**

```javascript
const fs = require('fs');
const path = require('path');
const paths = require('../config/paths');

/**
 * 加载 session
 */
function loadSession(userId, sessionId) {
    const sessionPath = paths.getSessionPath(userId, sessionId);

    if (!fs.existsSync(sessionPath)) {
        const error = new Error('Session not found');
        error.status = 404;
        throw error;
    }

    try {
        const session = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));
        return session;
    } catch (e) {
        const error = new Error('Failed to load session');
        error.status = 500;
        throw error;
    }
}

/**
 * 保存 session
 */
function saveSession(session) {
    const sessionPath = paths.getSessionPath(session.userId, session.id);
    const sessionDir = path.dirname(sessionPath);

    if (!fs.existsSync(sessionDir)) {
        fs.mkdirSync(sessionDir, { recursive: true });
    }

    session.updatedAt = new Date().toISOString();
    fs.writeFileSync(sessionPath, JSON.stringify(session, null, 2));
}

/**
 * 验证 session 是否存在
 */
function validateSession(userId, sessionId) {
    const sessionPath = paths.getSessionPath(userId, sessionId);
    return fs.existsSync(sessionPath);
}

/**
 * 构建用户消息对象
 */
function buildUserMessage(message, files = []) {
    return {
        role: 'user',
        content: message,
        attachments: files.map(f => ({
            filename: Buffer.from(f.originalname, 'latin1').toString('utf8'),
            path: f.path,
            size: f.size
        })),
        timestamp: new Date().toISOString()
    };
}

/**
 * 构建 AI 响应消息对象
 */
function buildAssistantMessage(content) {
    return {
        role: 'assistant',
        content,
        timestamp: new Date().toISOString()
    };
}

module.exports = {
    loadSession,
    saveSession,
    validateSession,
    buildUserMessage,
    buildAssistantMessage
};
```

**Step 2: Commit**

```bash
git add server/services/session.js
git commit -m "refactor: add session service module"
```

---

### Task 4: 重构 chat.js 路由

**Files:**
- Modify: `server/routes/chat.js`

**Step 1: 读取现有 chat.js 文件**

确认需要修改的部分，导入新的 session 服务:

```javascript
// 在文件顶部添加
const sessionService = require('../services/session');
const paths = require('../config/paths');
```

**Step 2: 重构 /message 路由**

将原有的 session 加载和消息构建逻辑替换为调用 service:

```javascript
// 删除重复的 session 加载代码，替换为:
const session = sessionService.loadSession(userId, sessionId);

// 删除重复的用户消息构建代码，替换为:
const userMsg = sessionService.buildUserMessage(message, files);

// 删除重复的 session 保存代码，替换为:
session.messages.push(userMsg);
session.messages.push(aiMsg);
sessionService.saveSession(session);

// 删除原有的项目目录验证代码，替换为:
const projectDir = paths.getWorkspacePath(userId, session.projectDir);
if (projectDir && !fs.existsSync(projectDir)) {
    return res.status(404).json({ error: '项目目录不存在' });
}
```

**Step 3: 重构 /stream 路由**

同样替换为调用 service:

```javascript
// 删除重复的 session 加载代码，替换为:
const session = sessionService.loadSession(userId, sessionId);

// 删除重复的用户消息构建代码，替换为:
const userMsg = sessionService.buildUserMessage(message, files);

// 删除重复的项目目录验证代码，替换为:
const projectDir = paths.getWorkspacePath(userId, session.projectDir);
if (projectDir && !fs.existsSync(projectDir)) {
    res.write(`data: ${JSON.stringify({ error: '项目目录不存在' })}\n\n`);
    res.end();
    return;
}

// 删除重复的 session 保存代码，替换为:
session.messages.push(aiMsg);
sessionService.saveSession(session);
```

**Step 4: 运行测试验证**

```bash
npm test -- tests/server/routes/chat.test.js
```

**Step 5: Commit**

```bash
git add server/routes/chat.js
git commit -m "refactor: refactor chat routes to use session service"
```

---

### Task 5: 重构 claude.js 服务

**Files:**
- Modify: `server/services/claude.js`

**Step 1: 添加配置导入**

在文件顶部添加:

```javascript
const paths = require('../config/paths');
```

**Step 2: 添加私有方法**

在类中添加以下私有方法:

```javascript
// 获取命令参数
_getCommandArgs(continue = true) {
    const args = ['--print', '--dangerously-skip-permissions'];
    if (continue) {
        args.push('--continue');
    }
    return args;
}

// 构建日志字符串
_buildLogString(cmdArgs, cwd, prompt, attachments) {
    const cmdStr = `claude ${cmdArgs.join(' ')}`;
    return {
        cmd: cmdStr,
        cwd: cwd,
        prompt: prompt.substring(0, 200),
        attachments: attachments ? attachments.map(f => f.originalname) : []
    };
}

// 统一的 spawn 处理
_spawnClaude(cmdArgs, prompt, cwd, options = {}) {
    const {
        onStdout = () => {},
        onStderr = () => {},
        timeout = 5 * 60 * 1000
    } = options;

    return new Promise((resolve, reject) => {
        let fullResponse = '';
        let killed = false;

        const child = spawn(this.claudePath, cmdArgs, {
            cwd: cwd,
            env: { ...process.env }
        });

        child.stdin.write(prompt);
        child.stdin.end();

        child.stdout.on('data', (data) => {
            const text = data.toString();
            fullResponse += text;
            onStdout(text);
        });

        child.stderr.on('data', (data) => {
            const text = data.toString();
            if (!text.includes('Thinking') && !text.includes('Anthropic')) {
                onStderr(text);
            }
        });

        const timer = setTimeout(() => {
            if (!killed) {
                child.kill();
                if (fullResponse) {
                    resolve(fullResponse);
                } else {
                    reject(new Error('Request timed out'));
                }
            }
        }, timeout);

        child.on('close', (code) => {
            killed = true;
            clearTimeout(timer);
            console.log('[Claude] Closed with code:', code);
            resolve(fullResponse);
        });

        child.on('error', (err) => {
            killed = true;
            clearTimeout(timer);
            reject(err);
        });
    });
}
```

**Step 3: 重构 sendMessage 方法**

使用新的私有方法重构:

```javascript
async sendMessage(userId, sessionId, userMessage, attachments = [], projectDir = null, onChunk) {
    const prompt = this.buildPrompt(userMessage, [], attachments);
    const cwd = projectDir || process.cwd();
    const cmdArgs = this._getCommandArgs(true);

    console.log('\n========== CLAUDE COMMAND ==========');
    const logInfo = this._buildLogString(cmdArgs, cwd, prompt, attachments);
    console.log('[Claude] Command:', logInfo.cmd);
    console.log('[Claude] Working dir:', logInfo.cwd);
    console.log('[Claude] Prompt:', logInfo.prompt);
    if (logInfo.attachments.length > 0) {
        console.log('[Claude] Attachments:', logInfo.attachments);
    }
    console.log('=====================================\n');

    if (projectDir && !fs.existsSync(projectDir)) {
        throw new Error('项目目录不存在');
    }

    return this._spawnClaude(cmdArgs, prompt, cwd, {
        onStdout: (text) => {
            if (onChunk) onChunk(text);
        },
        onStderr: (text) => {
            console.error('[Claude] stderr:', text);
        }
    });
}
```

**Step 4: 重构 sendMessageStream 方法**

同样使用私有方法重构:

```javascript
sendMessageStream(userId, sessionId, userMessage, attachments = [], projectDir = null) {
    const prompt = this.buildPrompt(userMessage, [], attachments);
    const cwd = projectDir || process.cwd();
    const cmdArgs = this._getCommandArgs(true);

    console.log('\n========== CLAUDE COMMAND (STREAM) ==========');
    const logInfo = this._buildLogString(cmdArgs, cwd, prompt, attachments);
    console.log('[Claude] Command:', logInfo.cmd);
    console.log('[Claude] Working dir:', logInfo.cwd);
    console.log('[Claude] Prompt:', logInfo.prompt);
    if (logInfo.attachments.length > 0) {
        console.log('[Claude] Attachments:', logInfo.attachments);
    }
    console.log('==============================================\n');

    if (projectDir && !fs.existsSync(projectDir)) {
        throw new Error('项目目录不存在');
    }

    let fullResponse = '';

    const child = spawn(this.claudePath, cmdArgs, {
        cwd: cwd,
        env: { ...process.env }
    });

    child.stdin.write(prompt);
    child.stdin.end();

    child.stdout.on('data', (data) => {
        const text = data.toString();
        fullResponse += text;
    });

    child.stderr.on('data', (data) => {
        const text = data.toString();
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

**Step 5: 运行测试验证**

```bash
npm test -- tests/server/services/claude.test.js
```

**Step 6: Commit**

```bash
git add server/services/claude.js
git commit -m "refactor: refactor claude service with shared methods"
```

---

### Task 6: 全面测试验证

**Step 1: 运行所有测试**

```bash
npm test
```

确保所有测试通过。

**Step 2: 手动功能测试**

1. 启动服务器: `npm start`
2. 登录测试账号 (test/test)
3. 创建新会话
4. 发送消息验证
5. 测试文件上传
6. 测试流式响应

**Step 3: Commit**

```bash
git add -A
git commit -m "refactor: complete backend refactoring - all tests pass"
```

---

## 验证检查清单

- [ ] `server/config/paths.js` 创建完成
- [ ] `server/middleware/errorHandler.js` 创建完成
- [ ] `server/services/session.js` 创建完成
- [ ] `server/routes/chat.js` 重构完成
- [ ] `server/services/claude.js` 重构完成
- [ ] 所有测试通过 (`npm test`)
- [ ] API 行为验证通过
