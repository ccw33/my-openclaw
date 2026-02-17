# MyOpenClaw TDD Test Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 为 MyOpenClaw 项目创建完整的测试套件，涵盖所有核心功能点

**Architecture:** 使用 Jest 作为测试框架，为每个功能模块编写单元测试和集成测试

**Tech Stack:** Jest, Supertest, Node.js

---

## Test Coverage Overview

| 模块 | 测试类型 | 优先级 |
|------|---------|--------|
| 认证模块 (auth) | 单元测试 | P0 |
| 会话管理 (sessions) | 单元测试 + 集成测试 | P0 |
| 聊天模块 (chat) | 集成测试 | P0 |
| Claude 服务 (claude.js) | 单元测试 (mock) | P1 |
| 前端 API (api.js) | E2E 测试 | P2 |

---

### Task 1: Setup Jest Test Framework

**Files:**
- Modify: `package.json`
- Create: `jest.config.js`
- Create: `tests/setup.js`

**Step 1: Add Jest dependencies**

```bash
npm install --save-dev jest supertest
```

**Step 2: Create jest.config.js**

```javascript
module.exports = {
  testEnvironment: 'node',
  coverageDirectory: 'coverage',
  collectCoverageFrom: [
    'server/**/*.js',
    '!server/data/**'
  ],
  testMatch: ['**/tests/**/*.test.js'],
  setupFilesAfterEnv: ['./tests/setup.js'],
  testTimeout: 10000
};
```

**Step 3: Create tests/setup.js**

```javascript
// Global test setup
const path = require('path');

// Set test environment
process.env.NODE_ENV = 'test';
process.env.PORT = 3001;
```

**Step 4: Verify setup**

Run: `npm test -- --version`
Expected: Jest version displayed

**Step 5: Commit**

```bash
git add package.json package-lock.json jest.config.js tests/setup.js
git commit -m "test: add Jest test framework"
```

---

### Task 2: Auth Module Tests

**Files:**
- Test: `tests/server/routes/auth.test.js`
- Modify: `server/routes/auth.js`

**Step 1: Write failing tests**

```javascript
// tests/server/routes/auth.test.js
const request = require('supertest');
const app = require('../../../server/index');

describe('Auth Routes', () => {
  describe('POST /api/auth/register', () => {
    it('should register a new user', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'testuser', password: 'testpass123' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.user.username).toBe('testuser');
    });

    it('should reject duplicate username', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({ username: 'duplicate', password: 'pass123' });
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'duplicate', password: 'pass123' });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('already exists');
    });

    it('should reject empty username/password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: '', password: '' });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({ username: 'loginuser', password: 'pass123' });
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'loginuser', password: 'pass123' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject invalid password', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({ username: 'authuser', password: 'correct' });
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'authuser', password: 'wrong' });
      expect(res.status).toBe(401);
    });

    it('should reject non-existent user', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'nobody', password: 'pass123' });
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return 401 when not logged in', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `npm test -- tests/server/routes/auth.test.js`
Expected: Tests fail (no test DB setup)

**Step 3: Add test database setup to tests/setup.js**

```javascript
const fs = require('fs');
const path = require('path');

// Clean test data before each test
const testDataDir = path.join(__dirname, '../../server/data');
const testUsersFile = path.join(testDataDir, 'users.json');

beforeEach(() => {
  // Backup existing data
  if (fs.existsSync(testUsersFile)) {
    fs.copyFileSync(testUsersFile, testUsersFile + '.backup');
  }
  // Reset users file
  fs.writeFileSync(testUsersFile, JSON.stringify([]));
});

afterEach(() => {
  // Restore data
  if (fs.existsSync(testUsersFile + '.backup')) {
    fs.copyFileSync(testUsersFile + '.backup', testUsersFile);
    fs.unlinkSync(testUsersFile + '.backup');
  }
});
```

**Step 4: Run tests again**

Run: `npm test -- tests/server/routes/auth.test.js`
Expected: Tests run (may have failures due to session)

**Step 5: Fix auth.js for testability**

Add session middleware configuration for tests in auth.js

**Step 6: Commit**

```bash
git add tests/server/routes/auth.test.js tests/setup.js
git commit -m "test: add auth module tests"
```

---

### Task 3: Sessions Module Tests

**Files:**
- Test: `tests/server/routes/sessions.test.js`

**Step 1: Write failing tests**

```javascript
// tests/server/routes/sessions.test.js
const request = require('supertest');
const app = require('../../../server/index');

describe('Sessions Routes', () => {
  let agent;
  let testUser = { username: 'sessionuser', password: 'pass123' };

  beforeEach(async () => {
    agent = request.agent(app);
    await agent.post('/api/auth/register').send(testUser);
    await agent.post('/api/auth/login').send(testUser);
  });

  describe('GET /api/sessions', () => {
    it('should return empty array for new user', async () => {
      const res = await agent.get('/api/sessions');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('should return 401 when not authenticated', async () => {
      const res = await request(app).get('/api/sessions');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/sessions', () => {
    it('should create a new session', async () => {
      const res = await agent.post('/api/sessions');
      expect(res.status).toBe(200);
      expect(res.body.id).toBeDefined();
      expect(res.body.title).toBe('New Chat');
    });
  });

  describe('DELETE /api/sessions/:id', () => {
    it('should delete existing session', async () => {
      const createRes = await agent.post('/api/sessions');
      const sessionId = createRes.body.id;

      const res = await agent.delete(`/api/sessions/${sessionId}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should return 404 for non-existent session', async () => {
      const res = await agent.delete('/api/sessions/nonexistent-id');
      expect(res.status).toBe(404);
    });
  });
});
```

**Step 2: Run tests**

Run: `npm test -- tests/server/routes/sessions.test.js`
Expected: Tests execute

**Step 3: Commit**

```bash
git add tests/server/routes/sessions.test.js
git commit -m "test: add sessions module tests"
```

---

### Task 4: Chat Module Tests

**Files:**
- Test: `tests/server/routes/chat.test.js`

**Step 1: Write failing tests**

```javascript
// tests/server/routes/chat.test.js
const request = require('supertest');
const app = require('../../../server/index');

describe('Chat Routes', () => {
  let agent;
  let testUser = { username: 'chatuser', password: 'pass123' };

  beforeEach(async () => {
    agent = request.agent(app);
    await agent.post('/api/auth/register').send(testUser);
    await agent.post('/api/auth/login').send(testUser);
  });

  describe('POST /api/chat/message', () => {
    it('should reject without sessionId', async () => {
      const res = await agent
        .post('/api/chat/message')
        .send({ message: 'Hello' });
      expect(res.status).toBe(400);
    });

    it('should reject without message', async () => {
      const sessionRes = await agent.post('/api/sessions');
      const res = await agent
        .post('/api/chat/message')
        .send({ sessionId: sessionRes.body.id });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/chat/stream', () => {
    it('should reject without sessionId', async () => {
      const res = await agent
        .post('/api/chat/stream')
        .send({ message: 'Hello' });
      expect(res.status).toBe(400);
    });

    it('should accept valid request', async () => {
      const sessionRes = await agent.post('/api/sessions');
      const res = await agent
        .post('/api/chat/stream')
        .send({ sessionId: sessionRes.body.id, message: 'Hi' });
      expect(res.status).toBe(200);
    }, 30000);
  });
});
```

**Step 2: Run tests**

Run: `npm test -- tests/server/routes/chat.test.js`
Expected: Tests execute

**Step 3: Commit**

```bash
git add tests/server/routes/chat.test.js
git commit -m "test: add chat module tests"
```

---

### Task 5: Claude Service Tests (with mocks)

**Files:**
- Test: `tests/server/services/claude.test.js`

**Step 1: Write failing tests**

```javascript
// tests/server/services/claude.test.js
const claudeService = require('../../../server/services/claude');

describe('ClaudeService', () => {
  describe('buildPrompt', () => {
    it('should build basic prompt', () => {
      const prompt = claudeService.buildPrompt('Hello');
      expect(prompt).toBe('Hello');
    });

    it('should include attachments info', () => {
      const attachments = [
        { originalname: 'test.txt', path: '/uploads/test.txt' }
      ];
      const prompt = claudeService.buildPrompt('Hello', attachments);
      expect(prompt).toContain('Attachments:');
      expect(prompt).toContain('test.txt');
    });
  });

  describe('sendMessage', () => {
    it('should reject invalid userId', async () => {
      await expect(
        claudeService.sendMessage('', 'session1', 'test', [])
      ).rejects.toThrow();
    });
  });
});
```

**Step 2: Run tests**

Run: `npm test -- tests/server/services/claude.test.js`
Expected: Tests run

**Step 3: Commit**

```bash
git add tests/server/services/claude.test.js
git commit -m "test: add Claude service tests"
```

---

### Task 6: Frontend JavaScript Tests

**Files:**
- Test: `tests/public/api.test.js`
- Test: `tests/public/ui.test.js`

**Step 1: Write API tests**

```javascript
// tests/public/api.test.js
// Mock fetch for browser API tests
global.fetch = jest.fn();

describe('API Module', () => {
  beforeEach(() => {
    fetch.mockReset();
  });

  describe('register', () => {
    it('should call register endpoint', async () => {
      fetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true, user: { id: '1' } })
      });

      const result = await API.register('user', 'pass');
      expect(fetch).toHaveBeenCalledWith(
        '/api/auth/register',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'user', password: 'pass' })
        })
      );
      expect(result.success).toBe(true);
    });
  });

  describe('sendMessage', () => {
    it('should send message with formData', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        body: { getReader: () => ({ read: () => Promise.resolve({ done: true }) }) }
      });

      await API.sendMessage('session1', 'Hello', []);
      expect(fetch).toHaveBeenCalledWith(
        '/api/chat/message',
        expect.any(Object)
      );
    });
  });
});
```

**Step 2: Run tests**

Run: `npm test -- tests/public/`
Expected: Tests run

**Step 3: Commit**

```bash
git add tests/public/
git commit -m "test: add frontend JavaScript tests"
```

---

### Task 7: Integration Test - Full User Flow

**Files:**
- Test: `tests/integration/user-flow.test.js`

**Step 1: Write integration test**

```javascript
// tests/integration/user-flow.test.js
const request = require('supertest');
const app = require('../../server/index');

describe('User Flow Integration', () => {
  it('complete user journey', async () => {
    const agent = request.agent(app);

    // 1. Register
    const registerRes = await agent
      .post('/api/auth/register')
      .send({ username: 'flowuser', password: 'pass123' });
    expect(registerRes.status).toBe(200);

    // 2. Create session
    const sessionRes = await agent.post('/api/sessions');
    expect(sessionRes.status).toBe(200);
    const sessionId = sessionRes.body.id;

    // 3. Get sessions list
    const listRes = await agent.get('/api/sessions');
    expect(listRes.body.length).toBeGreaterThan(0);

    // 4. Delete session
    const deleteRes = await agent.delete(`/api/sessions/${sessionId}`);
    expect(deleteRes.status).toBe(200);

    // 5. Logout
    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
  }, 30000);
});
```

**Step 2: Run integration tests**

Run: `npm test -- tests/integration/
Expected: Integration tests pass

**Step 3: Commit**

```bash
git add tests/integration/
git commit -m "test: add integration tests"
```

---

## Execution Options

**Plan complete and saved to `docs/plans/2026-02-18-myopenclaw-tdd-tests.md`.**

### Two execution options:

**1. Subagent-Driven (this session)** - Dispatch fresh subagent per task, review between tasks, fast iteration

**2. Parallel Session (separate)** - Open new session with executing-plans, batch execution with checkpoints

**Which approach?**

If **Subagent-Driven** chosen:
- **REQUIRED SUB-SKILL:** Use superpowers:subagent-driven-development
- Stay in this session
- Fresh subagent per task + code review

If **Parallel Session** chosen:
- **REQUIRED SUB-SKILL:** Use executing-plans in new session
