const express = require('express');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const agentsService = require('../services/agents');

const router = express.Router();

// Middleware to check auth
function requireAuth(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    next();
}

router.use(requireAuth);

// Get user sessions directory
function getUserSessionsDir(userId) {
    return path.join(__dirname, '../data/sessions', userId);
}

// Get user project directory base
function getUserProjectDir(userId) {
    return path.join(__dirname, '../../sessions', userId);
}

// Get session project directory path
function getSessionProjectDir(userId, projectDirName) {
    return path.join(getUserProjectDir(userId), projectDirName);
}

// Get all sessions
router.get('/', (req, res) => {
    const userId = req.session.userId;
    const sessionsDir = getUserSessionsDir(userId);

    if (!fs.existsSync(sessionsDir)) {
        fs.mkdirSync(sessionsDir, { recursive: true });
        return res.json([]);
    }

    const files = fs.readdirSync(sessionsDir)
        .filter(f => f.endsWith('.json'))
        .map(f => {
            const sessionPath = path.join(sessionsDir, f);
            const sessionData = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));
            return {
                id: sessionData.id,
                title: sessionData.title || 'New Chat',
                projectDir: sessionData.projectDir,
                createdAt: sessionData.createdAt,
                updatedAt: sessionData.updatedAt,
                messageCount: sessionData.messages ? sessionData.messages.length : 0
            };
        })
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    res.json(files);
});

// Create new session
router.post('/', (req, res) => {
    const userId = req.session.userId;
    const sessionsDir = getUserSessionsDir(userId);

    if (!fs.existsSync(sessionsDir)) {
        fs.mkdirSync(sessionsDir, { recursive: true });
    }

    const sessionId = uuidv4();
    const projectDir = getSessionProjectDir(userId, sessionId);

    // Create project directory
    if (!fs.existsSync(projectDir)) {
        fs.mkdirSync(projectDir, { recursive: true });
    }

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

    // Create empty agent-calls.json
    const agentCallsContent = JSON.stringify({
        mainSessionId: sessionId,
        calls: []
    }, null, 2);
    fs.writeFileSync(path.join(projectDir, 'agent-calls.json'), agentCallsContent);

    const session = {
        id: sessionId,
        title: 'New Chat',
        messages: [],
        projectDir: sessionId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    const sessionPath = path.join(sessionsDir, `${sessionId}.json`);
    fs.writeFileSync(sessionPath, JSON.stringify(session, null, 2));

    res.json({
        id: session.id,
        title: session.title,
        projectDir: session.projectDir,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        messageCount: 0
    });
});

// Get session by ID
router.get('/:id', (req, res) => {
    const userId = req.session.userId;
    const sessionId = req.params.id;
    const sessionPath = path.join(getUserSessionsDir(userId), `${sessionId}.json`);

    if (!fs.existsSync(sessionPath)) {
        return res.status(404).json({ error: 'Session not found' });
    }

    const session = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));
    res.json(session);
});

// Generate new title for session (must come before /:id route)
router.put('/:id/title', async (req, res) => {
    const userId = req.session.userId;
    const sessionId = req.params.id;
    const sessionPath = path.join(getUserSessionsDir(userId), `${sessionId}.json`);

    if (!fs.existsSync(sessionPath)) {
        return res.status(404).json({ error: 'Session not found' });
    }

    const session = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));

    if (!session.messages || session.messages.length === 0) {
        return res.json({ title: session.title });
    }

    const projectDir = getSessionProjectDir(userId, sessionId);

    try {
        const claudeService = require('../services/claude');
        const newTitle = await claudeService.generateTitle(session.messages, projectDir);

        session.title = newTitle;
        session.updatedAt = new Date().toISOString();
        fs.writeFileSync(sessionPath, JSON.stringify(session, null, 2));

        res.json({ title: newTitle });
    } catch (error) {
        console.error('[Session] Error generating title:', error);
        res.status(500).json({ error: 'Failed to generate title' });
    }
});

// Update session (add message, rename, etc.)
router.put('/:id', (req, res) => {
    const userId = req.session.userId;
    const sessionId = req.params.id;
    const sessionPath = path.join(getUserSessionsDir(userId), `${sessionId}.json`);

    if (!fs.existsSync(sessionPath)) {
        return res.status(404).json({ error: 'Session not found' });
    }

    const session = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));

    if (req.body.title) {
        session.title = req.body.title;
    }

    if (req.body.messages) {
        session.messages = req.body.messages;
    }

    session.updatedAt = new Date().toISOString();

    fs.writeFileSync(sessionPath, JSON.stringify(session, null, 2));
    res.json(session);
});

// Delete session
router.delete('/:id', (req, res) => {
    const userId = req.session.userId;
    const sessionId = req.params.id;
    const sessionPath = path.join(getUserSessionsDir(userId), `${sessionId}.json`);

    if (!fs.existsSync(sessionPath)) {
        return res.status(404).json({ error: 'Session not found' });
    }

    // Delete project directory first
    const projectDir = getSessionProjectDir(userId, sessionId);
    if (fs.existsSync(projectDir)) {
        fs.rmSync(projectDir, { recursive: true, force: true });
    }

    fs.unlinkSync(sessionPath);
    res.json({ success: true });
});

module.exports = router;
