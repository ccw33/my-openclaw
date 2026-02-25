const express = require('express');
const session = require('express-session');
const path = require('path');
const authRoutes = require('./routes/auth');
const sessionsRoutes = require('./routes/sessions');
const chatRoutes = require('./routes/chat');
const agentsRoutes = require('./routes/agents');
const logsRoutes = require('./routes/logs');

const app = express();
const HOST = process.env.HOST || '::'; // :: is IPv6 equivalent of 0.0.0.0
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ type: 'application/json' }));
app.use(express.urlencoded({ extended: true, type: 'application/x-www-form-urlencoded' }));
app.use(express.static(path.join(__dirname, '../public')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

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
