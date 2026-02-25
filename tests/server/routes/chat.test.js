const request = require('supertest');
const app = require('../testServer');
const fs = require('fs');
const path = require('path');

// Mock fs module for testing
jest.mock('fs', () => ({
    existsSync: jest.fn(),
    writeFileSync: jest.fn(),
    readFileSync: jest.fn(),
    mkdirSync: jest.fn(),
    rmSync: jest.fn()
}));

const usersFile = path.join(__dirname, '../../../server/data/users.json');
const sessionsDir = path.join(__dirname, '../../../server/data/sessions');

describe('Chat Routes', () => {
    let agent;

    beforeEach(() => {
        // Reset all mocks
        fs.existsSync.mockReset();
        fs.writeFileSync.mockReset();
        fs.readFileSync.mockReset();
        fs.mkdirSync.mockReset();
        fs.rmSync.mockReset();

        // Default mock implementations
        fs.existsSync.mockReturnValue(true);
        fs.readFileSync.mockReturnValue(JSON.stringify([]));
        fs.mkdirSync.mockImplementation(() => {});
        fs.rmSync.mockImplementation(() => {});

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

        // Note: Actual stream test requires Claude CLI and is skipped to avoid timeout
        // it('should accept valid request and return stream', ...)
    });
});
