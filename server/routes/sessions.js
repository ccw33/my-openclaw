const express = require('express');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const agentsService = require('../services/agents');
const logger = require('../services/logger');
const paths = require('../config/paths');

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
    return path.join(paths.SESSIONS_DIR, userId);
}

// Get user project directory base
function getUserProjectDir(userId) {
    return path.join(paths.WORKSPACE_DIR, userId);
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

${agentsList || ''}

# 调用约定

当需要调用子 agent 时：
1. 从上方【主 Session ID】获取主 session 的 ID
2. 使用 curl 调用 API 记录调用日志：
   - 调用前：
     \`\`\`bash
     curl -X POST http://localhost:3000/api/sessions/{主SessionId}/agent-calls \
       -H "Content-Type: application/json" \
       -d '{"action":"call_start","callerId":"{主SessionId}","targetAgent":"Agent名称","targetSessionId":"目标sessionId","context":"调用上下文"}'
     \`\`\`
   - 调用完成后：
     \`\`\`bash
     curl -X POST http://localhost:3000/api/sessions/{主SessionId}/agent-calls \
       -H "Content-Type: application/json" \
       -d '{"action":"call_end","callerId":"{主SessionId}","targetAgent":"Agent名称","targetSessionId":"目标sessionId","status":"completed","result":"结果摘要"}'
     \`\`\`

示例（在主 session 目录执行）：
  # 调用股票专家 agent
  curl -X POST http://localhost:3000/api/sessions/aaa-bbb-ccc/agent-calls \
    -H "Content-Type: application/json" \
    -d '{"action":"call_start","callerId":"aaa-bbb-ccc","targetAgent":"股票专家","targetSessionId":"xxx-yyy-zzz","context":"分析股票"}'

  # 调用完成后记录结果
  curl -X POST http://localhost:3000/api/sessions/aaa-bbb-ccc/agent-calls \
    -H "Content-Type: application/json" \
    -d '{"action":"call_end","callerId":"aaa-bbb-ccc","targetAgent":"股票专家","targetSessionId":"xxx-yyy-zzz","status":"completed","result":"提供了详细的股票分析报告"}'

# 问题排查

当用户遇到问题需要排查时（如用户说"帮我看看为什么出错了"、"帮我排查问题"等），请使用 problem-solver skill：

1. 读取当前 session 目录下的日志文件（logs/目录下）
2. 分析错误原因
3. 提出修复方案并询问用户是否同意
4. 用户同意后执行修复并重启服务

日志文件位于当前目录的 logs/ 子目录下：
- error-YYYY-MM-DD.log - 错误日志
- api-YYYY-MM-DD.log - API 请求/响应日志
- claude-YYYY-MM-DD.log - Claude Code 输出日志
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

// Get agent calls for a session
router.get('/:id/agent-calls', (req, res) => {
    const userId = req.session.userId;
    const sessionId = req.params.id;

    const projectDir = getSessionProjectDir(userId, sessionId);
    const agentCallsPath = path.join(projectDir, 'agent-calls.json');

    if (!fs.existsSync(agentCallsPath)) {
        return res.json({ mainSessionId: sessionId, calls: [] });
    }

    try {
        const agentCalls = JSON.parse(fs.readFileSync(agentCallsPath, 'utf-8'));
        res.json(agentCalls);
    } catch (err) {
        console.error('[Sessions] Error reading agent calls:', err);
        res.json({ mainSessionId: sessionId, calls: [] });
    }
});

// Log an agent call (for Claude to call via curl)
router.post('/:id/agent-calls', (req, res) => {
    const userId = req.session.userId;
    const sessionId = req.params.id;
    const { action, callerId, targetAgent, targetSessionId, context, status, result } = req.body;

    const projectDir = getSessionProjectDir(userId, sessionId);
    const agentCallsPath = path.join(projectDir, 'agent-calls.json');

    let agentCalls = { mainSessionId: sessionId, calls: [] };

    // Read existing or create new
    if (fs.existsSync(agentCallsPath)) {
        try {
            agentCalls = JSON.parse(fs.readFileSync(agentCallsPath, 'utf-8'));
        } catch (err) {
            console.error('[Sessions] Error reading agent calls, creating new:', err);
        }
    }

    // Add new call entry
    const callEntry = {
        action,
        callerId,
        targetAgent,
        targetSessionId,
        context,
        status,
        result,
        timestamp: new Date().toISOString()
    };

    // Filter out undefined values
    Object.keys(callEntry).forEach(key => {
        if (callEntry[key] === undefined) delete callEntry[key];
    });

    agentCalls.calls.push(callEntry);

    // Ensure directory exists
    if (!fs.existsSync(projectDir)) {
        fs.mkdirSync(projectDir, { recursive: true });
    }

    fs.writeFileSync(agentCallsPath, JSON.stringify(agentCalls, null, 2));

    console.log('[Sessions] Agent call logged:', callEntry.action, '->', targetAgent);
    res.json({ success: true, call: callEntry });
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
