const express = require('express');
const router = express.Router();
const agentsService = require('../services/agents');
const claudeService = require('../services/claude');
const fs = require('fs');
const path = require('path');
const paths = require('../config/paths');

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

// Get all agents for current user
router.get('/', (req, res) => {
    try {
        const userId = req.session.userId;
        const agents = agentsService.getUserAgents(userId);
        res.json(agents);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Register agent (turn on switch)
router.post('/', async (req, res) => {
    try {
        const userId = req.session.userId;
        const { sessionId } = req.body;

        console.log('[Agents] Register attempt:', { userId, sessionId });

        if (!sessionId) {
            return res.status(400).json({ error: 'sessionId required' });
        }

        // Get session messages
        const sessionsDir = getUserSessionsDir(userId);
        const sessionPath = path.join(sessionsDir, `${sessionId}.json`);

        console.log('[Agents] Session path:', sessionPath);
        console.log('[Agents] Session exists:', fs.existsSync(sessionPath));

        if (!fs.existsSync(sessionPath)) {
            return res.status(404).json({ error: 'Session not found' });
        }

        const session = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));
        console.log('[Agents] Session messages count:', session.messages ? session.messages.length : 0);

        if (!session.messages || session.messages.length === 0) {
            return res.status(400).json({ error: 'No messages in session' });
        }

        // Check if already registered
        const existingAgents = agentsService.getUserAgents(userId);
        if (existingAgents.some(a => a.sessionId === sessionId)) {
            return res.status(400).json({ error: 'Session already registered as agent' });
        }

        // Generate agent profile
        const profile = await claudeService.generateAgentProfile(session.messages);

        const agent = {
            id: require('crypto').randomUUID(),
            userId,
            sessionId,
            sessionDir: path.join(getUserProjectDir(userId), sessionId),
            name: profile.name,
            capabilities: profile.capabilities,
            createdAt: new Date().toISOString()
        };

        // Save agent
        agentsService.addAgent(agent);

        // Update all session CLAUDE.md files
        await updateAllSessionCLAUDE_md(userId);

        res.json(agent);
    } catch (err) {
        console.error('[Agents] Error registering agent:', err);
        res.status(500).json({ error: err.message });
    }
});

// Unregister agent (turn off switch) - accepts sessionId
router.delete('/by-session/:sessionId', async (req, res) => {
    try {
        const userId = req.session.userId;
        const { sessionId } = req.params;

        const agents = agentsService.getUserAgents(userId);
        const agent = agents.find(a => a.sessionId === sessionId);

        if (!agent) {
            return res.status(404).json({ error: 'Agent not found' });
        }

        agentsService.removeAgent(agent.id, userId);

        // Update all session CLAUDE.md files
        await updateAllSessionCLAUDE_md(userId);

        res.json({ success: true });
    } catch (err) {
        console.error('[Agents] Error unregistering agent:', err);
        res.status(500).json({ error: err.message });
    }
});

// Update all session CLAUDE.md files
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

${agentsList || ''}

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

module.exports = router;
