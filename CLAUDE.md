# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

MyOpenClaw 是一个基于 Web 的 AI 聊天应用，使用 Claude Code CLI 作为后端引擎，提供类似 Cherry Studio 的 H5 聊天界面。支持会话管理、Agent 创建、项目目录绑定等核心功能。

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

# Run tests
npm test

# Run tests with coverage
npm test:coverage
```

## Architecture

```
my-openclaw/
├── server/
│   ├── index.js              # Express server entry
│   ├── routes/
│   │   ├── auth.js           # User registration/login
│   │   ├── sessions.js       # Chat session CRUD
│   │   ├── chat.js           # Message handling + Claude CLI integration
│   │   └── agents.js         # Agent registration/management
│   ├── services/
│   │   ├── claude.js         # Claude Code CLI spawn wrapper
│   │   └── agents.js         # Agent data persistence
│   └── data/
│       ├── users.json        # User credentials
│       ├── agents.json       # Registered agents
│       └── sessions/{userId}/ # Per-user session data
├── public/
│   ├── index.html            # Main HTML
│   ├── css/style.css        # Cherry Studio-like dark theme
│   └── js/
│       ├── app.js            # Main app logic
│       ├── api.js            # API client
│       ├── chat.js           # Chat handling
│       └── ui.js              # UI rendering
├── sessions/                  # Project directories for Claude CLI
│   └── {userId}/{sessionId}/ # Per-session project workspace
└── uploads/                   # File attachments
```

## Key Features

1. **User Authentication**: Registration/login with bcrypt password hashing
2. **Session Management**: Create, list, delete chat sessions
3. **Chat with Streaming**: SSE streaming for real-time AI responses
4. **Agent System**: Convert sessions to reusable agents with auto-generated profiles
5. **Project Directories**: Bind sessions to local project directories for context-aware assistance
6. **CLAUDE.md Auto-generation**: Auto-generate session context files for Claude Code

## API Endpoints

- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/sessions` - List all sessions
- `POST /api/sessions` - Create new session
- `DELETE /api/sessions/:id` - Delete session
- `POST /api/chat/message` - Send message (non-streaming)
- `POST /api/chat/stream` - Send message (SSE streaming)
- `GET /api/agents` - List user agents
- `POST /api/agents` - Register a session as agent
- `DELETE /api/agents/by-session/:sessionId` - Unregister agent

## Data Storage

- User data: `server/data/users.json`
- Agents: `server/data/agents.json`
- Sessions: `server/data/sessions/{userId}/{sessionId}.json`
- Project workspaces: `sessions/{userId}/{sessionId}/`
- File uploads: `uploads/{userId}/`

## IMPORTANT: Data Directories

**不要删除以下目录的任何数据文件（可以新增，不能删除）：**
- `server/data/` - 包含所有用户账号和会话数据
- `sessions/` - 包含每个会话的项目目录
- `uploads/` - 包含用户上传的文件附件

这些目录已被 `.gitignore` 忽略，但包含用户数据。删除后会导致用户账号和会话丢失。开发测试时可新增数据，严禁删除已有数据。
直接使用这个账号做开发测试：账号：test, 密码：test

## Development Workflow (Superpowers)

This project uses Superpowers for development. All new features and bug fixes must follow this workflow.

### The Basic Workflow
**brainstorming** - Activates before writing code. Refines rough ideas through questions, explores alternatives, presents design in sections for validation. Saves design document.
**using-git-worktrees** - Activates after design approval. Creates isolated workspace on new branch, runs project setup, verifies clean test baseline.
**writing-plans** - Activates with approved design. Breaks work into bite-sized tasks (2-5 minutes each). Every task has exact file paths, complete code, verification steps.
**subagent-driven-development** or **executing-plans** - Activates with plan. Dispatches fresh subagent per task with two-stage review (spec compliance, then code quality), or executes in batches with human checkpoints.
**test-driven-development** - Activates during implementation. Enforces RED-GREEN-REFACTOR: write failing test, watch it fail, write minimal code, watch it pass, commit. Deletes code written before tests.
**e2e-testing** - Activates after implementation. Create e2e test to verify the feature works as expected. save the testing script for regression in the future.
**requesting-code-review** - Activates between tasks. Reviews against plan, reports issues by severity. Critical issues block progress.
**finishing-a-development-branch** - Activates when tasks complete. Verifies tests, presents options (merge/PR/keep/discard), cleans up worktree.

The agent checks for relevant skills before any task. Mandatory workflows, not suggestions.

### TDD (Test-Driven Development)

All new features and bug fixes must follow RED-GREEN-REFACTOR cycle:

1. **RED** - Write failing test first
2. **GREEN** - Write minimal code to pass the test
3. **REFACTOR** - Clean up code while keeping tests green

**Rules:**
- NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST
- If code exists before test, delete it and start over
- Tests must use real code (mocks only if unavoidable)

### E2E Testing

This project uses Playwright for end-to-end testing.

**Running E2E Tests:**
```bash
# Start server first
npm start

# Run E2E tests (uses webapp-testing skill pattern)
npx playwright test
```

**E2E Test Structure:**
- Location: `tests/e2e/*.test.js`
- Always use `waitForLoadState('networkidle')` for dynamic apps
- Cleanup in `afterEach` to avoid test pollution

**Debugging E2E:**
Use webapp-testing skill for complex debugging

### Skills Library

**Testing**
- test-driven-development - RED-GREEN-REFACTOR cycle (includes testing anti-patterns reference)

**Debugging**
- systematic-debugging - 4-phase root cause process (includes root-cause-tracing, defense-in-depth, condition-based-waiting techniques)
- verification-before-completion - Ensure it's actually fixed

**Collaboration**
- brainstorming - Socratic design refinement
- writing-plans - Detailed implementation plans
- executing-plans - Batch execution with checkpoints
- dispatching-parallel-agents - Concurrent subagent workflows
- requesting-code-review - Pre-review checklist
- receiving-code-review - Responding to feedback
- using-git-worktrees - Parallel development branches
- finishing-a-development-branch - Merge/PR decision workflow
- subagent-driven-development - Fast iteration with two-stage review (spec compliance, then code quality)

**Meta**
- writing-skills - Create new skills following best practices
- using-superpowers - Introduction to the skills system

### Superpowers Philosophy

- **Test-Driven Development** - Write tests first, always
- **Systematic over ad-hoc** - Process over guessing
- **Complexity reduction** - Simplicity as primary goal
- **Evidence over claims** - Verify before declaring success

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
- **RED-GREEN-REFACTOR** - Write failing test first, then make it pass, then improve
