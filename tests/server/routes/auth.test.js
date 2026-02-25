const request = require('supertest');
const app = require('../testServer');
const fs = require('fs');
const path = require('path');

// Mock fs module for testing
jest.mock('fs', () => ({
    existsSync: jest.fn(),
    writeFileSync: jest.fn(),
    readFileSync: jest.fn(),
    mkdirSync: jest.fn()
}));

const usersFile = path.join(__dirname, '../../../server/data/users.json');

// Setup mock before each test
beforeEach(() => {
    // Reset all mocks
    fs.existsSync.mockReset();
    fs.writeFileSync.mockReset();
    fs.readFileSync.mockReset();
    fs.mkdirSync.mockReset();

    // Default mock implementations
    fs.existsSync.mockReturnValue(true);
    fs.readFileSync.mockReturnValue(JSON.stringify([]));
});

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
            // First call returns empty array (no existing user)
            fs.readFileSync.mockReturnValueOnce(JSON.stringify([]));

            await request(app)
                .post('/api/auth/register')
                .send({ username: 'duplicate', password: 'pass123' });

            // Second call returns array with existing user
            fs.readFileSync.mockReturnValueOnce(JSON.stringify([
                { username: 'duplicate', password: 'hashed' }
            ]));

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
            const hashedPassword = require('bcryptjs').hashSync('pass123', 10);
            fs.readFileSync.mockReturnValueOnce(JSON.stringify([
                { username: 'loginuser', password: hashedPassword }
            ]));

            const res = await request(app)
                .post('/api/auth/login')
                .send({ username: 'loginuser', password: 'pass123' });
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
        });

        it('should reject invalid password', async () => {
            const hashedPassword = require('bcryptjs').hashSync('correct', 10);
            fs.readFileSync.mockReturnValueOnce(JSON.stringify([
                { username: 'authuser', password: hashedPassword }
            ]));

            const res = await request(app)
                .post('/api/auth/login')
                .send({ username: 'authuser', password: 'wrong' });
            expect(res.status).toBe(401);
        });

        it('should reject non-existent user', async () => {
            fs.readFileSync.mockReturnValueOnce(JSON.stringify([]));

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
            fs.readFileSync.mockReturnValueOnce(JSON.stringify([]));

            await agent.post('/api/auth/register').send({ username: 'logoutuser', password: 'pass123' });

            const res = await agent.post('/api/auth/logout');
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
        });
    });
});
