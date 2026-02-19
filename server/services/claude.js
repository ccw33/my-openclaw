const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

class ClaudeService {
    constructor() {
        this.claudePath = 'claude'; // Assumes claude is in PATH
    }

    // Get session history
    getSessionHistory(userId, sessionId) {
        const sessionPath = path.join(__dirname, '../data/sessions', userId, `${sessionId}.json`);
        if (!fs.existsSync(sessionPath)) {
            return [];
        }
        try {
            const session = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));
            return session.messages || [];
        } catch (e) {
            console.error('[Claude] Error loading session history:', e);
            return [];
        }
    }

    // Build prompt with context
    buildPrompt(userMessage, history = [], attachments = []) {
        let prompt = '';

        // Add conversation history
        if (history.length > 0) {
            prompt += 'Conversation history:\n';
            history.forEach(msg => {
                prompt += `${msg.role}: ${msg.content}\n`;
            });
            prompt += '\n';
        }

        prompt += `Current message: ${userMessage}`;

        if (attachments && attachments.length > 0) {
            prompt += '\n\nAttachments:\n';
            attachments.forEach(file => {
                prompt += `- ${file.originalname} (${file.path})\n`;
            });
        }

        return prompt;
    }

    // Send message to Claude Code CLI
    async sendMessage(userId, sessionId, userMessage, attachments = [], projectDir = null, onChunk) {
        const prompt = this.buildPrompt(userMessage, [], attachments);

        console.log('[Claude] Running with stdin');

        // Determine working directory
        const cwd = projectDir || process.cwd();

        // Check if project directory exists
        if (projectDir && !fs.existsSync(projectDir)) {
            throw new Error('项目目录不存在');
        }

        return new Promise((resolve, reject) => {
            let fullResponse = '';
            let errorOutput = '';

            const claude = spawn(this.claudePath, [
                '--print',
                '--dangerously-skip-permissions',
                '--continue'
            ], {
                cwd: cwd,
                env: { ...process.env }
            });

            // Write prompt to stdin
            claude.stdin.write(prompt);
            claude.stdin.end();

            claude.stdout.on('data', (data) => {
                const text = data.toString();
                fullResponse += text;
                if (onChunk) {
                    onChunk(text);
                }
            });

            claude.stderr.on('data', (data) => {
                const text = data.toString();
                // Skip info messages
                if (!text.includes('Thinking') && !text.includes('Anthropic')) {
                    errorOutput += text;
                }
            });

            claude.on('close', (code) => {
                console.log('[Claude] Closed with code:', code);
                resolve(fullResponse);
            });

            claude.on('error', (err) => {
                console.error('[Claude] Error:', err);
                reject(err);
            });

            // Timeout after 5 minutes
            setTimeout(() => {
                claude.kill();
                if (fullResponse) {
                    resolve(fullResponse);
                } else {
                    reject(new Error('Request timed out'));
                }
            }, 5 * 60 * 1000);
        });
    }

    // Send message with SSE streaming
    sendMessageStream(userId, sessionId, userMessage, attachments = [], projectDir = null) {
        const prompt = this.buildPrompt(userMessage, [], attachments);

        console.log('[Claude] Streaming with stdin');

        // Determine working directory
        const cwd = projectDir || process.cwd();

        // Check if project directory exists
        if (projectDir && !fs.existsSync(projectDir)) {
            throw new Error('项目目录不存在');
        }

        const child = spawn(this.claudePath, [
            '--print',
            '--dangerously-skip-permissions',
            '--continue'
        ], {
            cwd: cwd,
            env: { ...process.env }
        });

        // Write prompt to stdin
        child.stdin.write(prompt);
        child.stdin.end();

        let fullResponse = '';

        child.stdout.on('data', (data) => {
            const text = data.toString();
            fullResponse += text;
        });

        child.stderr.on('data', (data) => {
            const text = data.toString();
            // Skip thinking/info messages from stderr
            if (!text.includes('Thinking') && !text.includes('Anthropic')) {
                fullResponse += text;
            }
        });

        return {
            stream: child,
            response: new Promise((resolve, reject) => {
                child.on('close', (code) => {
                    console.log('[Claude stream] Closed:', code);
                    resolve(fullResponse);
                });
                child.on('error', reject);
            })
        };
    }

    // Generate session title based on conversation
    async generateTitle(messages, projectDir = null) {
        if (!messages || messages.length === 0) {
            return '新对话';
        }

        // Build a summary prompt
        const conversationText = messages.map(msg => `${msg.role === 'user' ? '用户' : 'AI'}: ${msg.content}`).join('\n\n');
        const prompt = `请根据以下对话内容，用最多10个中文字概括这个对话的主题。仅返回标题，不要任何其他内容。\n\n对话内容：\n${conversationText}\n\n标题：`;

        const cwd = projectDir || process.cwd();

        // Check if project directory exists
        if (projectDir && !fs.existsSync(projectDir)) {
            console.error('[Claude] Project directory not found:', projectDir);
            return '新对话';
        }

        return new Promise((resolve) => {
            let fullResponse = '';

            const claude = spawn(this.claudePath, [
                '--print',
                '--dangerously-skip-permissions'
            ], {
                cwd: cwd,
                env: { ...process.env }
            });

            claude.stdin.write(prompt);
            claude.stdin.end();

            claude.stdout.on('data', (data) => {
                fullResponse += data.toString();
            });

            claude.stderr.on('data', (data) => {
                const text = data.toString();
                // Skip thinking info
                if (!text.includes('Thinking') && !text.includes('Anthropic')) {
                    console.error('[Claude] stderr:', text);
                }
            });

            claude.on('close', (code) => {
                // Clean up the title
                const title = fullResponse.trim().substring(0, 50);
                resolve(title || '新对话');
            });

            claude.on('error', (err) => {
                console.error('[Claude] Error generating title:', err);
                resolve('新对话');
            });

            // Timeout after 30 seconds
            setTimeout(() => {
                claude.kill();
                resolve(fullResponse.trim() || '新对话');
            }, 30 * 1000);
        });
    }
}

module.exports = new ClaudeService();
