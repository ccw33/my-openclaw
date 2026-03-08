const express = require('express');
const session = require('express-session');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const authRoutes = require('./routes/auth');
const sessionsRoutes = require('./routes/sessions');
const chatRoutes = require('./routes/chat');
const agentsRoutes = require('./routes/agents');
const logsRoutes = require('./routes/logs');
const logger = require('./services/logger');
const paths = require('./config/paths');

const app = express();
const HOST = process.env.HOST || '::'; // :: is IPv6 equivalent of 0.0.0.0
const PORT = process.env.PORT || 3000;

// Request tracking middleware
app.use((req, res, next) => {
    const requestId = uuidv4();
    req.requestId = requestId;
    res.setHeader('X-Request-ID', requestId);

    const startTime = Date.now();
    const userId = req.session?.userId || 'anonymous';

    // Skip logging for static resources (css, js, images, favicon)
    const isStaticResource = /\.(css|js|ico|png|jpg|jpeg|gif|svg|woff|woff2|ttf|eot)$/i.test(req.path);
    const shouldLog = !isStaticResource || res.statusCode >= 400;

    // Log request
    if (shouldLog) {
        logger.info('http_request', `${req.method} ${req.path}`, {
            requestId,
            userId,
            method: req.method,
            url: req.url,
            query: Object.keys(req.query).length ? req.query : undefined
        });
    }

    // Log response on finish
    const originalEnd = res.end;
    res.end = function(chunk, encoding) {
        const duration = Date.now() - startTime;
        if (shouldLog) {
            logger.info('http_response', `${req.method} ${req.path} - ${res.statusCode}`, {
                requestId,
                userId,
                method: req.method,
                url: req.url,
                statusCode: res.statusCode,
                duration
            });
        }
        originalEnd.call(this, chunk, encoding);
    };

    next();
});

// Ensure required directories exist
const fs = require('fs');
[paths.DATA_DIR, paths.SESSIONS_DIR, paths.UPLOADS_DIR, paths.WORKSPACE_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// Middleware
app.use(express.json({ type: 'application/json' }));
app.use(express.urlencoded({ extended: true, type: 'application/x-www-form-urlencoded' }));
app.use(express.static(path.join(__dirname, '../public')));
app.use('/uploads', express.static(paths.UPLOADS_DIR));

// Session configuration
app.use(session({
    secret: 'my-openclaw-secret-key-2024',
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionsRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/agents', agentsRoutes);
app.use('/api/logs', logsRoutes);

// Serve frontend
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Error handling
const errorHandler = require('./middleware/errorHandler');
app.use(errorHandler);

app.listen(PORT, HOST, () => {
    console.log(`MyOpenClaw server running on http://${HOST}:${PORT}`);
});
