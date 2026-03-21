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

// Get agent calls for a session (reads from workspace/{userId}/agent-calls.jsonl)
router.get('/:id/agent-calls', (req, res) => {
    const userId = req.session.userId;
    const sessionId = req.params.id;

    // Read from workspace/{userId}/agent-calls.jsonl
    const userProjectDir = getUserProjectDir(userId);
    const agentCallsPath = path.join(userProjectDir, 'agent-calls.jsonl');

    if (!fs.existsSync(agentCallsPath)) {
        return res.json({ mainSessionId: sessionId, calls: [] });
    }

    try {
        const content = fs.readFileSync(agentCallsPath, 'utf-8');
        const lines = content.trim().split('\n').filter(line => line.trim());
        const calls = lines.map(line => {
            try {
                return JSON.parse(line);
            } catch (e) {
                console.error('[Sessions] Error parsing agent call line:', e);
                return null;
            }
        }).filter(c => c !== null);

        // Filter calls for this session
        const filteredCalls = calls.filter(call =>
            call.caller_session === sessionId || call.agent_session === sessionId
        );

        res.json({ mainSessionId: sessionId, calls: filteredCalls });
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
