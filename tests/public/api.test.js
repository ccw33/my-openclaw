// Mock fetch for browser API tests
global.fetch = jest.fn();

describe('API Module', () => {
  let API;

  beforeAll(() => {
    // Read and evaluate the API module to make it work in Node.js
    const fs = require('fs');
    const path = require('path');
    const apiCode = fs.readFileSync(path.join(__dirname, '../../public/js/api.js'), 'utf8');

    // Create a mock self/global context for the API module
    const mockContext = {
      fetch: global.fetch
    };

    // Execute the API code and extract the API object
    const wrappedCode = `
      (function(fetch) {
        ${apiCode}
        return API;
      })
    `;
    const createAPI = eval(wrappedCode);
    API = createAPI(global.fetch);
  });

  beforeEach(() => {
    fetch.mockReset();
  });

  describe('register', () => {
    it('should call register endpoint', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true, user: { id: '1', username: 'test' } })
      });

      const result = await API.register('testuser', 'pass123');

      expect(fetch).toHaveBeenCalledWith(
        '/api/auth/register',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'testuser', password: 'pass123' })
        })
      );
      expect(result.success).toBe(true);
    });

    it('should handle registration error', async () => {
      fetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: 'Username already exists' })
      });

      const result = await API.register('testuser', 'pass123');
      expect(result.error).toContain('already exists');
    });
  });

  describe('login', () => {
    it('should call login endpoint', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true, user: { id: '1' } })
      });

      const result = await API.login('testuser', 'pass123');

      expect(fetch).toHaveBeenCalledWith(
        '/api/auth/login',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'testuser', password: 'pass123' })
        })
      );
      expect(result.success).toBe(true);
    });

    it('should handle login error', async () => {
      fetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: 'Invalid credentials' })
      });

      const result = await API.login('testuser', 'wrongpass');
      expect(result.error).toContain('Invalid');
    });
  });

  describe('logout', () => {
    it('should call logout endpoint', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true })
      });

      const result = await API.logout();

      expect(fetch).toHaveBeenCalledWith(
        '/api/auth/logout',
        expect.objectContaining({ method: 'POST' })
      );
      expect(result.success).toBe(true);
    });
  });

  describe('getMe', () => {
    it('should fetch current user', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ id: '1', username: 'testuser' })
      });

      const result = await API.getMe();

      expect(fetch).toHaveBeenCalledWith('/api/auth/me');
      expect(result.username).toBe('testuser');
    });

    it('should throw error when not authenticated', async () => {
      fetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve({ error: 'Not authenticated' })
      });

      await expect(API.getMe()).rejects.toThrow('Not authenticated');
    });
  });

  describe('getSessions', () => {
    it('should fetch sessions list', async () => {
      const mockSessions = [
        { id: '1', title: 'Chat 1' },
        { id: '2', title: 'Chat 2' }
      ];
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockSessions)
      });

      const result = await API.getSessions();

      expect(fetch).toHaveBeenCalledWith('/api/sessions');
      expect(result).toEqual(mockSessions);
    });
  });

  describe('createSession', () => {
    it('should create a new session', async () => {
      const mockSession = { id: 'new-id', title: 'New Chat' };
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockSession)
      });

      const result = await API.createSession();

      expect(fetch).toHaveBeenCalledWith(
        '/api/sessions',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        })
      );
      expect(result.id).toBe('new-id');
    });
  });

  describe('getSession', () => {
    it('should fetch a single session', async () => {
      const mockSession = { id: '1', title: 'Chat 1', messages: [] };
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockSession)
      });

      const result = await API.getSession('1');

      expect(fetch).toHaveBeenCalledWith('/api/sessions/1');
      expect(result.id).toBe('1');
    });
  });

  describe('deleteSession', () => {
    it('should delete a session', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true })
      });

      const result = await API.deleteSession('1');

      expect(fetch).toHaveBeenCalledWith(
        '/api/sessions/1',
        expect.objectContaining({ method: 'DELETE' })
      );
      expect(result.success).toBe(true);
    });
  });

  describe('sendMessage', () => {
    it('should send message with FormData', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({ success: true, message: 'Hello' })
      };
      fetch.mockResolvedValueOnce(mockResponse);

      const result = await API.sendMessage('session-1', 'Hello', []);

      expect(fetch).toHaveBeenCalledWith(
        '/api/chat/message',
        expect.objectContaining({ method: 'POST' })
      );
      expect(result.success).toBe(true);
    });

    it('should send message with attachments', async () => {
      const mockFile = new Blob(['test'], { type: 'text/plain' });
      mockFile.name = 'test.txt';

      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({ success: true })
      };
      fetch.mockResolvedValueOnce(mockResponse);

      await API.sendMessage('session-1', 'Hello', [mockFile]);

      expect(fetch).toHaveBeenCalledWith(
        '/api/chat/message',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  describe('streamMessage', () => {
    it('should stream message and return fetch response', async () => {
      const mockFetchResponse = {
        ok: true
      };
      fetch.mockResolvedValueOnce(mockFetchResponse);

      const result = await API.streamMessage('session-1', 'Hello', []);

      expect(fetch).toHaveBeenCalledWith(
        '/api/chat/stream',
        expect.objectContaining({ method: 'POST' })
      );
      expect(result.ok).toBe(true);
    });
  });
});
