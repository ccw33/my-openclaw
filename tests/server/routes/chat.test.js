const request = require('supertest');
const app = require('../testServer');
const fs = require('fs');
const path = require('path');

const usersFile = path.join(__dirname, '../../../server/data/users.json');
const sessionsDir = path.join(__dirname, '../../../server/data/sessions');

describe('Chat Routes', () => {
  let agent;

  beforeEach(() => {
    // Clean users
    try {
      if (fs.existsSync(usersFile)) {
        fs.writeFileSync(usersFile, JSON.stringify([]));
      }
    } catch (err) {
      console.error('Cleanup users failed:', err);
    }

    // Clean sessions
    try {
      if (fs.existsSync(sessionsDir)) {
        fs.rmSync(sessionsDir, { recursive: true, force: true });
      }
    } catch (err) {
      console.error('Cleanup sessions failed:', err);
    }

    agent = request.agent(app);
  });

  const registerAndLogin = async (username, password) => {
    await agent.post('/api/auth/register').send({ username, password });
  };

  describe('POST /api/chat/message', () => {
    it('should reject without sessionId', async () => {
      await registerAndLogin('user1', 'pass123');
      const res = await agent
        .post('/api/chat/message')
        .send({ message: 'Hello' });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('required');
    });

    it('should reject without message', async () => {
      await registerAndLogin('user2', 'pass123');
      const sessionRes = await agent.post('/api/sessions');
      const res = await agent
        .post('/api/chat/message')
        .send({ sessionId: sessionRes.body.id });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/chat/stream', () => {
    it('should reject without sessionId', async () => {
      await registerAndLogin('user3', 'pass123');
      const res = await agent
        .post('/api/chat/stream')
        .send({ message: 'Hello' });
      expect(res.status).toBe(400);
    });

    it('should reject without message', async () => {
      await registerAndLogin('user4', 'pass123');
      const sessionRes = await agent.post('/api/sessions');
      const res = await agent
        .post('/api/chat/stream')
        .send({ sessionId: sessionRes.body.id });
      expect(res.status).toBe(400);
    });

    it('should accept valid request and return stream', async () => {
      await registerAndLogin('user5', 'pass123');
      const sessionRes = await agent.post('/api/sessions');
      const res = await agent
        .post('/api/chat/stream')
        .send({ sessionId: sessionRes.body.id, message: 'Hi' });
      expect(res.status).toBe(200);
    }, 30000);
  });
});
