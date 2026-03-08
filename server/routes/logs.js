const express = require('express');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const paths = require('../config/paths');

const router = express.Router();
const logsFile = path.join(paths.DATA_DIR, 'logs.json');

// Ensure logs file exists
if (!fs.existsSync(logsFile)) {
    fs.writeFileSync(logsFile, JSON.stringify({ logs: [] }, null, 2));
}

// Helper to read logs
function getLogs() {
    return JSON.parse(fs.readFileSync(logsFile, 'utf-8'));
}

// Helper to save logs
function saveLogs(data) {
    fs.writeFileSync(logsFile, JSON.stringify(data, null, 2));
}

// Receive logs from frontend
router.post('/', (req, res) => {
    try {
        const { logs } = req.body;

        if (!Array.isArray(logs) || logs.length === 0) {
            return res.status(400).json({ error: 'Invalid logs data' });
        }

        console.log('[Logs] 收到前端日志:', logs.length, '条');

        const data = getLogs();

        // Add logs with unique IDs
        const newLogs = logs.map(log => ({
            id: uuidv4(),
            ...log,
            createdAt: new Date().toISOString()
        }));

        data.logs = [...newLogs, ...data.logs].slice(0, 1000); // Keep latest 1000 logs

        saveLogs(data);

        res.json({ success: true, count: newLogs.length });
    } catch (error) {
        console.error('[Logs] 保存日志失败:', error);
        res.status(500).json({ error: 'Failed to save logs' });
    }
});

// Get logs (for debugging, should be protected in production)
router.get('/', (req, res) => {
    try {
        const data = getLogs();
        res.json(data);
    } catch (error) {
        console.error('[Logs] 读取日志失败:', error);
        res.status(500).json({ error: 'Failed to read logs' });
    }
});

// Clear logs
router.delete('/', (req, res) => {
    try {
        saveLogs({ logs: [] });
        res.json({ success: true });
    } catch (error) {
        console.error('[Logs] 清空日志失败:', error);
        res.status(500).json({ error: 'Failed to clear logs' });
    }
});

module.exports = router;
