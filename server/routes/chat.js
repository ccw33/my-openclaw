const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const claudeService = require('../services/claude');
const sessionService = require('../services/session');
const paths = require('../config/paths');
const logger = require('../services/logger');

const router = express.Router();

// Middleware to check auth
function requireAuth(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    next();
}

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const userId = req.session.userId || 'anonymous';
        const uploadsDir = path.join(__dirname, '../../uploads', userId);
        if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
        }
        cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
        // Keep original filename (with timestamp to avoid conflicts)
        // Decode from latin1 and re-encode to ensure UTF-8 handling
        const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
        const uniqueName = `${Date.now()}-${uuidv4()}-${originalName}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

router.use(requireAuth);

// Send message with file attachments
router.post('/message', upload.array('attachments', 5), async (req, res) => {
    const requestId = uuidv4();
    const timer = logger.timer();

    try {
        const { sessionId, message } = req.body;
        const userId = req.session.userId;
        const files = req.files || [];
        const sessionDir = paths.getSessionDir(userId, sessionId);

        // Log API request
        timer.stage('start');
        logger.api(sessionDir, 'POST', '/api/chat/message', { message: message?.substring(0, 200), files: files.map(f => f.originalname) }, null, requestId);

        if (!message || !sessionId) {
            logger.error(sessionDir, new Error('Missing message or sessionId'), { sessionId: !!sessionId, hasMessage: !!message }, requestId);
            return res.status(400).json({ error: 'Message and session ID required' });
        }

        timer.stage('validate');

        // Load session using service
        const session = sessionService.loadSession(userId, sessionId);
        timer.stage('load_session');

        // Add user message to history using service
        const userMsg = sessionService.buildUserMessage(message, files);
        session.messages.push(userMsg);

        // Update session title if it's the first message
        if (session.messages.length === 1) {
            const title = message.substring(0, 50) + (message.length > 50 ? '...' : '');
            session.title = title;
        }

        // Get project directory using paths config
        const projectDir = paths.getWorkspacePath(userId, session.projectDir);

        // Verify project directory exists
        if (projectDir && !fs.existsSync(projectDir)) {
            logger.error(sessionDir, new Error('Project directory not found'), { projectDir }, requestId);
            return res.status(404).json({ error: '项目目录不存在' });
        }

        timer.stage('prepare');

        // Get AI response
        const aiResponse = await claudeService.sendMessage(
            userId,
            sessionId,
            message,
            files,
            projectDir
        );
        timer.stage('claude_call');

        // Add AI response to history using service
        const aiMsg = sessionService.buildAssistantMessage(aiResponse);
        session.messages.push(aiMsg);

        // Save session using service
        sessionService.saveSession(userId, session);
        timer.stage('save_session');

        // Log timing
        const stages = timer.getStages();
        const total = timer.getTotal();
        logger.api(sessionDir, 'POST', '/api/chat/message', null, { stages, totalDuration: total }, 200, requestId);

        res.json({
            userMessage: userMsg,
            assistantMessage: aiMsg,
            session: {
                id: session.id,
                title: session.title
            }
        });
    } catch (error) {
        logger.error(sessionDir, error, { endpoint: '/api/chat/message' }, requestId);
        res.status(500).json({ error: error.message || 'Failed to get response' });
    }
});

// Stream response (SSE)
router.post('/stream', upload.array('attachments', 5), async (req, res) => {
    const requestId = uuidv4();
    const timer = logger.timer();

    try {
        const { sessionId, message } = req.body;
        const userId = req.session.userId;
        const files = req.files || [];
        const sessionDir = paths.getSessionDir(userId, sessionId);

        // Log API request
        timer.stage('start');
        logger.api(sessionDir, 'POST', '/api/chat/stream', { message: message?.substring(0, 200), files: files.map(f => f.originalname) }, null, requestId);

        if (!message || !sessionId) {
            logger.error(sessionDir, new Error('Missing message or sessionId'), { sessionId: !!sessionId, hasMessage: !!message }, requestId);
            return res.status(400).json({ error: 'Message and session ID required' });
        }

        timer.stage('validate');

        // Set headers for SSE
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        // Load session using service
        const session = sessionService.loadSession(userId, sessionId);
        timer.stage('load_session');

        // Add user message to history using service
        const userMsg = sessionService.buildUserMessage(message, files);
        session.messages.push(userMsg);

        // Send user message confirmation
        res.write(`data: ${JSON.stringify({ type: 'user', message: userMsg })}\n\n`);

        // Get project directory using paths config
        const projectDir = paths.getWorkspacePath(userId, session.projectDir);

        // Verify project directory exists
        if (projectDir && !fs.existsSync(projectDir)) {
            logger.error(sessionDir, new Error('Project directory not found'), { projectDir }, requestId);
            res.write(`data: ${JSON.stringify({ error: '项目目录不存在' })}\n\n`);
            res.end();
            return;
        }

        timer.stage('prepare');

        // Get AI response with streaming
        const { stream, response } = claudeService.sendMessageStream(
            userId,
            sessionId,
            message,
            files,
            projectDir,
            requestId
        );
        timer.stage('claude_stream_start');

        let fullResponse = '';

        stream.stdout.on('data', (data) => {
            const text = data.toString();
            fullResponse += text;
            res.write(`data: ${JSON.stringify({ type: 'chunk', content: text })}\n\n`);
        });

        stream.stderr.on('data', (data) => {
            const text = data.toString();
            fullResponse += text;
            res.write(`data: ${JSON.stringify({ type: 'chunk', content: text })}\n\n`);
        });

        stream.on('close', async () => {
            timer.stage('claude_stream_end');

            // Add AI response to history using service
            const aiMsg = sessionService.buildAssistantMessage(fullResponse);
            session.messages.push(aiMsg);

            // Ensure session has id
            if (!session.id) {
                session.id = sessionId;
            }

            // Save session using service
            sessionService.saveSession(userId, session);
            timer.stage('save_session');

            // Get agent call logs
            const agentCalls = claudeService.getAgentCalls(userId, sessionId);

            // Log timing
            const stages = timer.getStages();
            const total = timer.getTotal();
            logger.api(sessionDir, 'POST', '/api/chat/stream', null, { stages, totalDuration: total }, 200, requestId);

            res.write(`data: ${JSON.stringify({ type: 'done', message: aiMsg, agentCalls })}\n\n`);
            res.end();
        });

        stream.on('error', (error) => {
            logger.error(sessionDir, error, { type: 'stream_error' }, requestId);
            res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
            res.end();
        });

    } catch (error) {
        logger.error(sessionDir, error, { endpoint: '/api/chat/stream' }, requestId);
        res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
        res.end();
    }
});

module.exports = router;
