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
 * @param {string} userId - 用户 ID
 * @param {object} session - session 对象
 */
function saveSession(userId, session) {
    const sessionPath = paths.getSessionPath(userId, session.id);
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
