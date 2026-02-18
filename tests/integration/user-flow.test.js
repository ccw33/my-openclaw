const request = require('supertest');
const app = require('../server/testServer');
const fs = require('fs');
const path = require('path');

const usersFile = path.join(__dirname, '../../server/data/users.json');
const sessionsDir = path.join(__dirname, '../../server/data/sessions');

describe('User Flow Integration', () => {
  let agent;

  beforeEach(() => {
    // Clean up
    try {
      if (fs.existsSync(usersFile)) {
        fs.writeFileSync(usersFile, JSON.stringify([]));
      }
    } catch (err) {
      console.error('Cleanup users failed:', err);
    }
    try {
      if (fs.existsSync(sessionsDir)) {
        fs.rmSync(sessionsDir, { recursive: true, force: true });
      }
    } catch (err) {
      console.error('Cleanup sessions failed:', err);
    }

    agent = request.agent(app);
  });

  it('complete user journey: register -> create session -> list sessions -> delete session -> logout', async () => {
    // 1. Register (also logs in)
    const registerRes = await agent
      .post('/api/auth/register')
      .send({ username: 'flowuser', password: 'pass123' });
    expect(registerRes.status).toBe(200);
    expect(registerRes.body.success).toBe(true);

    // 2. Create session
    const sessionRes = await agent.post('/api/sessions');
    expect(sessionRes.status).toBe(200);
    const sessionId = sessionRes.body.id;
    expect(sessionId).toBeDefined();

    // 3. List sessions
    const listRes = await agent.get('/api/sessions');
    expect(listRes.status).toBe(200);
    expect(listRes.body.length).toBe(1);
    expect(listRes.body[0].id).toBe(sessionId);

    // 4. Get session details
    const getRes = await agent.get(`/api/sessions/${sessionId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.messages).toBeDefined();

    // 5. Delete session
    const deleteRes = await agent.delete(`/api/sessions/${sessionId}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);

    // 6. Verify session deleted
    const afterDeleteRes = await agent.get('/api/sessions');
    expect(afterDeleteRes.body.length).toBe(0);

    // 7. Logout
    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);

    // 8. Verify logout - should not access protected routes
    const afterLogoutRes = await agent.get('/api/sessions');
    expect(afterLogoutRes.status).toBe(401);
  }, 30000);

  it('should handle multiple sessions', async () => {
    // Register (also logs in)
    await agent.post('/api/auth/register').send({ username: 'multiusers', password: 'pass' });

    // Create multiple sessions
    await agent.post('/api/sessions');
    await agent.post('/api/sessions');
    await agent.post('/api/sessions');

    // List sessions
    const res = await agent.get('/api/sessions');
    expect(res.body.length).toBe(3);
  });
});
