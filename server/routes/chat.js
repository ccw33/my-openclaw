const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const claudeService = require('../services/claude');
const sessionService = require('../services/session');
const paths = require('../config/paths');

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
    try {
        console.log('\n========== API REQUEST ==========');
        console.log('[API] POST /api/chat/message');
        console.log('[API] sessionId:', req.body.sessionId);
        console.log('[API] message:', req.body.message?.substring(0, 100));
        console.log('[API] files:', req.files?.map(f => f.originalname));



        const { sessionId, message } = req.body;
        const userId = req.session.userId;
        const files = req.files || [];

        if (!message || !sessionId) {
            return res.status(400).json({ error: 'Message and session ID required' });
        }

        // Load session using service
        const session = sessionService.loadSession(userId, sessionId);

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
            return res.status(404).json({ error: '项目目录不存在' });
        }

        // Get AI response
        const aiResponse = await claudeService.sendMessage(
            userId,
            sessionId,
            message,
            files,
            projectDir
        );

        // Add AI response to history using service
        const aiMsg = sessionService.buildAssistantMessage(aiResponse);
        session.messages.push(aiMsg);

        // Save session using service
        sessionService.saveSession(session);

        res.json({
            userMessage: userMsg,
            assistantMessage: aiMsg,
            session: {
                id: session.id,
                title: session.title
            }
        });
    } catch (error) {
        console.error('Chat error:', error);
        res.status(500).json({ error: error.message || 'Failed to get response' });
    }
});

// Stream response (SSE)
router.post('/stream', upload.array('attachments', 5), async (req, res) => {
    try {
        console.log('\n========== API REQUEST ==========');
        console.log('[API] POST /api/chat/stream');
        console.log('[API] sessionId:', req.body.sessionId);
        console.log('[API] message:', req.body.message?.substring(0, 100));
        console.log('[API] files:', req.files?.map(f => f.originalname));

        const { sessionId, message } = req.body;
        const userId = req.session.userId;
        const files = req.files || [];

        if (!message || !sessionId) {
            return res.status(400).json({ error: 'Message and session ID required' });
        }

        // Set headers for SSE
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        // Load session using service
        const session = sessionService.loadSession(userId, sessionId);

        // Add user message to history using service
        const userMsg = sessionService.buildUserMessage(message, files);
        session.messages.push(userMsg);

        // Send user message confirmation
        res.write(`data: ${JSON.stringify({ type: 'user', message: userMsg })}\n\n`);

        // Get project directory using paths config
        const projectDir = paths.getWorkspacePath(userId, session.projectDir);

        // Verify project directory exists
        if (projectDir && !fs.existsSync(projectDir)) {
            res.write(`data: ${JSON.stringify({ error: '项目目录不存在' })}\n\n`);
            res.end();
            return;
        }

        // Get AI response with streaming
        const { stream, response } = claudeService.sendMessageStream(
            userId,
            sessionId,
            message,
            files,
            projectDir
        );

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
            // Add AI response to history using service
            const aiMsg = sessionService.buildAssistantMessage(fullResponse);
            session.messages.push(aiMsg);

            // Save session using service
            sessionService.saveSession(session);

            // Get agent call logs
            const claudeService = require('../services/claude');
            const agentCalls = claudeService.getAgentCalls(userId, sessionId);

            res.write(`data: ${JSON.stringify({ type: 'done', message: aiMsg, agentCalls })}\n\n`);
            res.end();
        });

        stream.on('error', (error) => {
            res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
            res.end();
        });

    } catch (error) {
        console.error('Stream error:', error);
        res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
        res.end();
    }
});

module.exports = router;
