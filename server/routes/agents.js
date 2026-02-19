const express = require('express');
const router = express.Router();
const agentsService = require('../services/agents');
const claudeService = require('../services/claude');
const fs = require('fs');
const path = require('path');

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

        if (!sessionId) {
            return res.status(400).json({ error: 'sessionId required' });
        }

        // Get session messages
        const sessionsDir = getUserSessionsDir(userId);
        const sessionPath = path.join(sessionsDir, `${sessionId}.json`);

        if (!fs.existsSync(sessionPath)) {
            return res.status(404).json({ error: 'Session not found' });
        }

        const session = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));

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

    // Generate CLAUDE.md content
    const claudeMdContent = `# Available Agents

你可以通过以下agent来完成特定任务：

${agents.map(a => `## ${a.name}
- 路径: ${a.sessionDir}
- 能力: ${a.capabilities}
`).join('\n')}`;

    // Update each session directory
    if (fs.existsSync(sessionsDir)) {
        const files = fs.readdirSync(sessionsDir).filter(f => f.endsWith('.json'));
        for (const file of files) {
            const sessionId = file.replace('.json', '');
            const sessionProjectDir = path.join(projectDir, sessionId);
            const claudeMdPath = path.join(sessionProjectDir, 'CLAUDE.md');

            if (fs.existsSync(sessionProjectDir)) {
                fs.writeFileSync(claudeMdPath, claudeMdContent);
            }
        }
    }
}

module.exports = router;
