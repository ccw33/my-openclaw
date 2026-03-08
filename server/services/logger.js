const fs = require('fs');
const path = require('path');

class Logger {
    constructor() {
        this.logTypes = ['api', 'claude', 'error'];
    }

    // Get log file path
    _getLogPath(sessionDir, type, date) {
        const logDir = path.join(sessionDir, 'logs');
        return path.join(logDir, `${type}-${date}.log`);
    }

    // Ensure log directory exists
    _ensureLogDir(sessionDir) {
        const logDir = path.join(sessionDir, 'logs');
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
        }
        return logDir;
    }

    // Get current date string
    _getDateStr() {
        return new Date().toISOString().split('T')[0];
    }

    // Get current time string
    _getTimeStr() {
        return new Date().toISOString().split('T')[1].substring(0, 8);
    }

    // Get ISO timestamp
    _getTimestamp() {
        return new Date().toISOString();
    }

    // Write log entry (JSON format)
    _write(sessionDir, type, data) {
        const date = this._getDateStr();
        const logPath = this._getLogPath(sessionDir, type, date);

        this._ensureLogDir(sessionDir);

        const logEntry = JSON.stringify(data) + '\n';
        fs.appendFileSync(logPath, logEntry);
    }

    // API log
    api(sessionDir, method, endpoint, request = null, response = null, statusCode = null, requestId = null) {
        const data = {
            timestamp: this._getTimestamp(),
            type: 'api',
            method,
            endpoint,
            statusCode,
            requestId,
            request: request ? (typeof request === 'object' ? request : { message: String(request).substring(0, 1000) }) : undefined,
            response: response ? (typeof response === 'object' ? response : { message: String(response).substring(0, 1000) }) : undefined
        };

        // Console output (readable format)
        const consoleMsg = `[${this._getTimeStr()}] [API] ${requestId ? `[${requestId}] ` : ''}${method} ${endpoint} ${statusCode ? `[${statusCode}]` : ''}`;
        console.log(consoleMsg);

        // File output (JSON)
        this._write(sessionDir, 'api', data);
    }

    // Claude log
    claude(sessionDir, content, type = 'output', requestId = null) {
        const data = {
            timestamp: this._getTimestamp(),
            type: 'claude',
            subtype: type,
            content: String(content).substring(0, 5000),
            requestId
        };

        this._write(sessionDir, 'claude', data);
    }

    // Error log
    error(sessionDir, error, context = {}, requestId = null) {
        const errorMessage = error.message || String(error);
        const stack = error.stack || '';

        const data = {
            timestamp: this._getTimestamp(),
            type: 'error',
            message: errorMessage,
            stack: stack.substring(0, 2000),
            context,
            requestId
        };

        // Console output
        console.error(`[${this._getTimeStr()}] [ERROR] ${errorMessage}`);

        // File output
        this._write(sessionDir, 'error', data);
    }

    // Generic info log (for server-wide logs)
    info(type, message, context = {}) {
        const data = {
            timestamp: this._getTimestamp(),
            type: 'info',
            subtype: type,
            message,
            ...context
        };

        // Console output (simple format)
        console.log(`[${this._getTimeStr()}] [INFO] ${type}: ${message}`);

        // Don't write to file for server-wide logs (handled by express)
    }

    // Timer for stage tracking
    timer() {
        return new Timer();
    }

    // Read recent logs (last N lines)
    readLogs(sessionDir, type, days = 2) {
        const logs = [];
        const now = new Date();

        for (let i = 0; i < days; i++) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            const logPath = this._getLogPath(sessionDir, type, dateStr);

            if (fs.existsSync(logPath)) {
                const content = fs.readFileSync(logPath, 'utf-8');
                logs.push({ date: dateStr, content });
            }
        }

        return logs;
    }
}

// Timer class for stage tracking
class Timer {
    constructor() {
        this.start = Date.now();
        this.stages = [];
    }

    // Add a stage
    stage(name) {
        const now = Date.now();
        const duration = now - this.start;
        this.stages.push({ name, duration });
        this.start = now;
        return duration;
    }

    // Get all stages
    getStages() {
        return this.stages;
    }

    // Get total duration
    getTotal() {
        return this.stages.reduce((sum, s) => sum + s.duration, 0);
    }
}

module.exports = new Logger();
