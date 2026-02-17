const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

class ClaudeService {
    constructor() {
        this.claudePath = 'claude'; // Assumes claude is in PATH
    }

    // Build prompt with context
    buildPrompt(userMessage, attachments = []) {
        let prompt = userMessage;

        if (attachments && attachments.length > 0) {
            prompt += '\n\nAttachments:\n';
            attachments.forEach(file => {
                prompt += `- ${file.originalname} (${file.path})\n`;
            });
        }

        return prompt;
    }

    // Send message to Claude Code CLI
    async sendMessage(userId, sessionId, userMessage, attachments = [], onChunk) {
        const prompt = this.buildPrompt(userMessage, attachments);

        console.log('[Claude] Running with stdin');

        return new Promise((resolve, reject) => {
            let fullResponse = '';
            let errorOutput = '';

            const claude = spawn(this.claudePath, ['--print'], {
                cwd: process.cwd(),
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
    sendMessageStream(userId, sessionId, userMessage, attachments = []) {
        const prompt = this.buildPrompt(userMessage, attachments);

        console.log('[Claude] Streaming with stdin');

        const child = spawn(this.claudePath, ['--print'], {
            cwd: process.cwd(),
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
}

module.exports = new ClaudeService();
