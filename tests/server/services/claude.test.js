const claudeService = require('../../../server/services/claude');

describe('ClaudeService', () => {
  describe('buildPrompt', () => {
    it('should build basic prompt', () => {
      const prompt = claudeService.buildPrompt('Hello');
      expect(prompt).toBe('Hello');
    });

    it('should handle empty message', () => {
      const prompt = claudeService.buildPrompt('');
      expect(prompt).toBe('');
    });

    it('should include attachments info', () => {
      const attachments = [
        { originalname: 'test.txt', path: '/uploads/test.txt' }
      ];
      const prompt = claudeService.buildPrompt('Hello', attachments);
      expect(prompt).toContain('Hello');
      expect(prompt).toContain('Attachments:');
      expect(prompt).toContain('test.txt');
    });

    it('should handle multiple attachments', () => {
      const attachments = [
        { originalname: 'file1.txt', path: '/uploads/file1.txt' },
        { originalname: 'file2.jpg', path: '/uploads/file2.jpg' }
      ];
      const prompt = claudeService.buildPrompt('Process these', attachments);
      expect(prompt).toContain('Attachments:');
      expect(prompt).toContain('file1.txt');
      expect(prompt).toContain('file2.jpg');
    });

    it('should handle empty attachments', () => {
      const prompt = claudeService.buildPrompt('Hello', []);
      expect(prompt).toBe('Hello');
    });
  });

  describe('sendMessage', () => {
    it('should exist as a function', () => {
      expect(typeof claudeService.sendMessage).toBe('function');
    });

    it('should accept userId, sessionId, message and attachments parameters', () => {
      // Test that the function can be called with expected parameters (won't actually execute)
      const fn = claudeService.sendMessage;
      expect(fn.length).toBeGreaterThanOrEqual(3); // Function should accept at least 3 required params
    });
  });

  describe('sendMessageStream', () => {
    it('should exist as a function for streaming', () => {
      expect(typeof claudeService.sendMessageStream).toBe('function');
    });

    it('should accept userId, sessionId, message and attachments parameters', () => {
      const fn = claudeService.sendMessageStream;
      expect(fn.length).toBeGreaterThanOrEqual(3);
    });
  });
});
