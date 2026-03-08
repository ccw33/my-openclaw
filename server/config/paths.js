const path = require('path');
const os = require('os');

const HOME_DIR = os.homedir();

const DATA_DIR = path.join(HOME_DIR, '.my-openclaw', 'data');
const SESSIONS_DIR = path.join(DATA_DIR, 'sessions');
const UPLOADS_DIR = path.join(HOME_DIR, '.my-openclaw', 'uploads');
const WORKSPACE_DIR = path.join(HOME_DIR, '.my-openclaw', 'workspace');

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
