const path = require('path');

const DATA_DIR = path.join(__dirname, '../data');
const SESSIONS_DIR = path.join(DATA_DIR, 'sessions');
const UPLOADS_DIR = path.join(__dirname, '../uploads');
const WORKSPACE_DIR = path.join(__dirname, '../../sessions');

module.exports = {
    DATA_DIR,
    SESSIONS_DIR,
    UPLOADS_DIR,
    WORKSPACE_DIR,

    getSessionPath(userId, sessionId) {
        return path.join(SESSIONS_DIR, userId, `${sessionId}.json`);
    },

    getUploadPath(userId) {
        return path.join(UPLOADS_DIR, userId);
    },

    getWorkspacePath(userId, projectDir) {
        if (!projectDir) return null;
        return path.join(WORKSPACE_DIR, userId, projectDir);
    },

    getSessionDir(userId, sessionId) {
        return path.join(WORKSPACE_DIR, userId, sessionId);
    }
};
