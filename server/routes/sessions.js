const express = require('express');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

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
                createdAt: sessionData.createdAt,
                updatedAt: sessionData.updatedAt,
                messageCount: sessionData.messages ? sessionData.messages.length : 0
            };
        })
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    res.json(files);
});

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

module.exports = router;
