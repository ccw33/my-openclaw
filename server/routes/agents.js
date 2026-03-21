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

// Get user .claude/skills directory
function getUserSkillsDir(userId) {
    return path.join(getUserProjectDir(userId), '.claude', 'skills');
}

// Update workspace/{userId}/.claude/skills/ with agent skills
function updateUserAgentSkills(userId) {
    const skillsDir = getUserSkillsDir(userId);
    const userDir = getUserProjectDir(userId);

    // Ensure skills directory exists
    if (!fs.existsSync(skillsDir)) {
        fs.mkdirSync(skillsDir, { recursive: true });
    }

    // Get all agents for this user
    const agents = agentsService.getUserAgents(userId);

    // Get existing skill directories
    const existingSkills = fs.existsSync(skillsDir)
        ? fs.readdirSync(skillsDir).filter(f => fs.statSync(path.join(skillsDir, f)).isDirectory())
        : [];

    // Remove skills for agents that no longer exist
    const agentNames = agents.map(a => a.name);
    for (const skill of existingSkills) {
        if (!agentNames.includes(skill)) {
            fs.rmSync(path.join(skillsDir, skill), { recursive: true, force: true });
            console.log('[Agents] Removed skill:', skill);
        }
    }

    // Create/update skills for each agent
    for (const agent of agents) {
        const skillDir = path.join(skillsDir, agent.name);
        const skillMdPath = path.join(skillDir, 'SKILL.md');

        // Create skill directory
        if (!fs.existsSync(skillDir)) {
            fs.mkdirSync(skillDir, { recursive: true });
        }

        // Generate skill content
        const skillContent = `---
name: ${agent.name}
description: ${agent.capabilities}
---

# 调用 ${agent.name} Agent

当用户的问题涉及${agent.capabilities}时，应自主判断如何调用此 agent，并根据上下文构建合适的 prompt。

调用方式：

\`\`\`bash
cd ~/.my-openclaw/workspace/${userId}/${agent.sessionId}
echo "<根据用户需求构建的prompt>" | claude --print --dangerously-skip-permissions --continue
\`\`\`

例如：如果用户说"帮我看看有什么股票可以投资"， 应该构建类似"分析当前A股市场的投资机会，推荐有潜力的股票"的 prompt。

调用完成后，必须记录到 agent-calls.jsonl：

\`\`\`bash
echo '{"caller_session":"\${CLAUDE_SESSION_ID}","agent_session":"${agent.sessionId}","agent_name":"${agent.name}","timestamp":"'$(date +%Y-%m-%dT%H:%M:%SZ%z)'"}' >> ~/.my-openclaw/workspace/${userId}/agent-calls.jsonl
\`\`\`

将结果返回给用户。
`;

        fs.writeFileSync(skillMdPath, skillContent);
        console.log('[Agents] Created/updated skill:', agent.name);
    }

    console.log('[Agents] Updated user skills:', { userId, agentsCount: agents.length });
}

// Update workspace/{userId}/agents.json and CLAUDE.md
function updateUserAgentFiles(userId) {
    const userDir = getUserProjectDir(userId);
    const agentsJsonPath = path.join(userDir, 'agents.json');
    const claudeMdPath = path.join(userDir, 'CLAUDE.md');
    const claudeDir = path.join(userDir, '.claude');
    const settingsPath = path.join(claudeDir, 'settings.json');

    // Ensure directory exists
    if (!fs.existsSync(userDir)) {
        fs.mkdirSync(userDir, { recursive: true });
    }
    if (!fs.existsSync(claudeDir)) {
        fs.mkdirSync(claudeDir, { recursive: true });
    }

    // Get all agents for this user
    const agents = agentsService.getUserAgents(userId);

    // Write agents.json
    const agentsData = {
        agents: agents.map(a => ({
            name: a.name,
            sessionId: a.sessionId,
            path: path.join('sessions', a.userId, a.sessionId),
            capabilities: a.capabilities
        }))
    };
    fs.writeFileSync(agentsJsonPath, JSON.stringify(agentsData, null, 2));

    // Write CLAUDE.md with agents info and call conventions
    const claudeMdContent = `# Available Agents

@agents.json

# 调用约定

当需要调用子 agent 时，使用以下方式记录调用日志：

1. 调用记录文件：\~/.my-openclaw/workspace/<user-id>/agent-calls.jsonl
2. 格式（使用 echo 追加 JSON 行）：
   - 调用前：
     \`\`\`bash
     echo '{"action":"call_start","caller_session":"<caller-session-id>","agent_session":"<agent-session-id>","agent_name":"<agent-name>","context":"<调用上下文>","timestamp":"'$(date +%Y-%m-%dT%H:%M:%SZ%z)'"}' >> ~/.my-openclaw/workspace/<user-id>/agent-calls.jsonl
     \`\`\`
   - 调用完成后：
     \`\`\`bash
     echo '{"action":"call_end","caller_session":"<caller-session-id>","agent_session":"<agent-session-id>","agent_name":"<agent-name>","status":"completed","result":"<结果摘要>","timestamp":"'$(date +%Y-%m-%dT%H:%M:%SZ%z)'"}' >> ~/.my-openclaw/workspace/<user-id>/agent-calls.jsonl
     \`\`\`

说明：
- <user-id>: 你的用户 ID
- <caller-session-id>: 当前主会话的 session ID
- <agent-session-id>: 要调用的 agent 的 session ID（从 agents.json 中获取）
- <agent-name>: 要调用的 agent 名称（从 agents.json 中获取）
`;
    fs.writeFileSync(claudeMdPath, claudeMdContent);

    // Write .claude/settings.json
    const settingsContent = {};
    fs.writeFileSync(settingsPath, JSON.stringify(settingsContent, null, 2));

    console.log('[Agents] Updated user agent files:', { userId, agentsCount: agents.length });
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

        // Update workspace/{userId}/agents.json and CLAUDE.md
        updateUserAgentFiles(userId);

        // Update workspace/{userId}/.claude/skills/
        updateUserAgentSkills(userId);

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

        // Update workspace/{userId}/agents.json and CLAUDE.md
        updateUserAgentFiles(userId);

        // Update workspace/{userId}/.claude/skills/
        updateUserAgentSkills(userId);

        res.json({ success: true });
    } catch (err) {
        console.error('[Agents] Error unregistering agent:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
