# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

MyOpenClaw 是一个基于 Web 的 AI 聊天应用，使用 Claude Code CLI 作为后端引擎，提供类似 Cherry Studio 的 H5 聊天界面。

## Tech Stack

- **Frontend**: Vanilla JavaScript + CSS3 (H5)
- **Backend**: Node.js + Express
- **AI Engine**: Claude Code CLI (`claude --print`)
- **Auth**: Session-based + bcrypt
- **Data Storage**: Local filesystem (JSON)

## Commands

```bash
# Start development server
npm start
# Server runs on http://localhost:3000
```

## Architecture

```
my-openclaw/
├── server/
│   ├── index.js           # Express server entry
│   ├── routes/
│   │   ├── auth.js        # User registration/login
│   │   ├── sessions.js   # Chat session CRUD
│   │   └── chat.js       # Message handling + Claude CLI integration
│   └── services/
│       └── claude.js     # Claude Code CLI spawn wrapper
├── public/
│   ├── index.html         # Main HTML
│   ├── css/style.css      # Cherry Studio-like dark theme
│   └── js/
│       ├── app.js         # Main app logic
│       ├── api.js         # API client
│       ├── chat.js        # Chat handling
│       └── ui.js          # UI rendering
└── uploads/               # File attachments
```

## Development Workflow (Superpowers)

This project uses Superpowers for development. All new features and bug fixes must follow this workflow:

1. **brainstorming** - Before any implementation, discuss design with user
2. **writing-plans** - Create implementation plan with specific tasks
3. **test-driven-development** - Write tests first, then implement
4. **systematic-debugging** - For fixing issues
5. **using-git-worktrees** - For feature branches
6. **finishing-a-development-branch** - For merging/finishing work

### Using Superpowers Commands

```bash
/brainstorm          # Start design discussion
/write-plan <topic>  # Create implementation plan
/execute-plan        # Execute current plan
```

### Key Superpowers Principles

- **Always brainstorm before coding** - Never start implementing without design approval
- **One question at a time** - During design discussion, ask single focused questions
- **YAGNI** - Remove unnecessary features from designs
- **Incremental validation** - Get user approval after each design section

## API Endpoints

- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/sessions` - List all sessions
- `POST /api/sessions` - Create new session
- `DELETE /api/sessions/:id` - Delete session
- `POST /api/chat/stream` - Send message (SSE streaming)

## Data Storage

- User data: `server/data/users.json`
- Sessions: `server/data/sessions/{userId}/{sessionId}.json`
- File uploads: `uploads/{userId}/`
