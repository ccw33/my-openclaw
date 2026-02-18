const request = require('supertest');
const app = require('../testServer');
const fs = require('fs');
const path = require('path');

const usersFile = path.join(__dirname, '../../../server/data/users.json');
const sessionsDir = path.join(__dirname, '../../../server/data/sessions');

describe('Sessions Routes', () => {
  let agent;

  beforeEach(() => {
    // Clean users
    try {
      if (fs.existsSync(usersFile)) {
        fs.writeFileSync(usersFile, JSON.stringify([]));
      }
    } catch (err) {}

    // Clean sessions
    try {
      if (fs.existsSync(sessionsDir)) {
        fs.rmSync(sessionsDir, { recursive: true, force: true });
      }
    } catch (err) {}

    agent = request.agent(app);
  });

  // Register and login helper
  const registerAndLogin = async (username, password) => {
    await agent.post('/api/auth/register').send({ username, password });
  };

  describe('GET /api/sessions', () => {
    it('should return empty array for new user', async () => {
      await registerAndLogin('user1', 'pass123');
      const res = await agent.get('/api/sessions');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(0);
    });

    it('should return 401 when not authenticated', async () => {
      const res = await request(app).get('/api/sessions');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/sessions', () => {
    it('should create a new session', async () => {
      await registerAndLogin('user2', 'pass123');
      const res = await agent.post('/api/sessions');
      expect(res.status).toBe(200);
      expect(res.body.id).toBeDefined();
      expect(res.body.title).toBe('New Chat');
    });

    it('should return 401 when not authenticated', async () => {
      const res = await request(app).post('/api/sessions');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/sessions/:id', () => {
    it('should return session by id', async () => {
      await registerAndLogin('user3', 'pass123');
      const createRes = await agent.post('/api/sessions');
      const sessionId = createRes.body.id;

      const res = await agent.get(`/api/sessions/${sessionId}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(sessionId);
      expect(res.body.messages).toBeDefined();
    });

    it('should return 404 for non-existent session', async () => {
      await registerAndLogin('user4', 'pass123');
      const res = await agent.get('/api/sessions/non-existent-id');
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/sessions/:id', () => {
    it('should delete existing session', async () => {
      await registerAndLogin('user5', 'pass123');
      const createRes = await agent.post('/api/sessions');
      const sessionId = createRes.body.id;

      const res = await agent.delete(`/api/sessions/${sessionId}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should return 404 for non-existent session', async () => {
      await registerAndLogin('user6', 'pass123');
      const res = await agent.delete('/api/sessions/non-existent-id');
      expect(res.status).toBe(404);
    });
  });
});
