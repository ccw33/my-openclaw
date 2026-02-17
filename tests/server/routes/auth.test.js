const request = require('supertest');
const app = require('../testServer');
const fs = require('fs');
const path = require('path');

const usersFile = path.join(__dirname, '../../../server/data/users.json');

beforeEach(() => {
  // Clean users file before each test
  try {
    if (fs.existsSync(usersFile)) {
      fs.writeFileSync(usersFile, JSON.stringify([]));
    }
  } catch (err) {
    console.error('Cleanup failed:', err);
  }
});

// Helper function for registering users
const registerUser = (username, password) => {
  return request(app)
    .post('/api/auth/register')
    .send({ username, password });
};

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

  describe('POST /api/auth/logout', () => {
    it('should logout successfully', async () => {
      const agent = request.agent(app);
      await agent.post('/api/auth/register').send({ username: 'logoutuser', password: 'pass123' });

      const res = await agent.post('/api/auth/logout');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
