const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const paths = require('../config/paths');
const logger = require('./logger');

class ClaudeService {
    constructor() {
        this.claudePath = 'claude'; // Assumes claude is in PATH
    }

    // Get session history
    getSessionHistory(userId, sessionId) {
        const sessionPath = paths.getSessionPath(userId, sessionId);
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

    // Get agent call logs for a session
    getAgentCalls(userId, mainSessionId) {
        const agentCallsPath = path.join(paths.getSessionDir(userId, mainSessionId), 'agent-calls.json');
        if (!fs.existsSync(agentCallsPath)) {
            return { mainSessionId, calls: [] };
        }
        try {
            return JSON.parse(fs.readFileSync(agentCallsPath, 'utf-8'));
        } catch (e) {
            console.error('[Claude] Error reading agent calls:', e);
            return { mainSessionId, calls: [] };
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

        // Add attachment info for Claude to analyze
        if (attachments && attachments.length > 0) {
            prompt += '\n\nPlease analyze the following attached files:\n';
            attachments.forEach(file => {
                // Use absolute path so Claude can find the file
                const absPath = path.isAbsolute(file.path) ? file.path : path.resolve(file.path);
                prompt += `- ${file.originalname}: ${absPath}\n`;
            });
        }

        return prompt;
    }

    // Get command arguments
    _getCommandArgs(shouldContinue = true) {
        const args = ['--print', '--dangerously-skip-permissions'];
        if (shouldContinue) {
            args.push('--continue');
        }
        return args;
    }

    // Build log string
    _buildLogString(cmdArgs, cwd, prompt, attachments) {
        const cmdStr = `claude ${cmdArgs.join(' ')}`;
        return {
            cmd: cmdStr,
            cwd: cwd,
            prompt: prompt.substring(0, 200),
            attachments: attachments ? attachments.map(f => f.originalname) : []
        };
    }

    // Get clean environment (filter out Claude Code related variables to avoid nested CLI issues)
    _getCleanEnv() {
        const cleanEnv = {};
        for (const [key, value] of Object.entries(process.env)) {
            // Filter out all Claude Code related environment variables
            if (!key.startsWith('CLAUDE_') &&
                key !== 'CLAUDE_SESSION_ID' &&
                !key.startsWith('CLAUDECODE') &&
                key !== 'CLAUDE_CODE_ENTRYPOINT' &&
                key !== 'CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC') {
                cleanEnv[key] = value;
            }
        }
        return cleanEnv;
    }

    // Unified spawn handler
    _spawnClaude(cmdArgs, prompt, cwd, options = {}) {
        const {
            onStdout = () => {},
            onStderr = () => {},
            timeout = 0 // 0 = no timeout
        } = options;

        return new Promise((resolve, reject) => {
            let fullResponse = '';
            let killed = false;

            const child = spawn(this.claudePath, cmdArgs, {
                cwd: cwd,
                env: this._getCleanEnv()
            });

            child.stdin.write(prompt);
            child.stdin.end();

            child.stdout.on('data', (data) => {
                const text = data.toString();
                fullResponse += text;
                onStdout(text);
            });

            child.stderr.on('data', (data) => {
                const text = data.toString();
                if (!text.includes('Thinking') && !text.includes('Anthropic')) {
                    onStderr(text);
                }
            });

            let timer;
            if (timeout > 0) {
                timer = setTimeout(() => {
                    if (!killed) {
                        child.kill();
                        if (fullResponse) {
                            resolve(fullResponse);
                        } else {
                            reject(new Error('Request timed out'));
                        }
                    }
                }, timeout);
            }

            child.on('close', (code) => {
                killed = true;
                clearTimeout(timer);
                console.log('[Claude] Closed with code:', code);
                resolve(fullResponse);
            });

            child.on('error', (err) => {
                killed = true;
                clearTimeout(timer);
                reject(err);
            });
        });
    }

    // Send message to Claude Code CLI
    async sendMessage(userId, sessionId, userMessage, attachments = [], projectDir = null, onChunk) {
        const prompt = this.buildPrompt(userMessage, [], attachments);
        const sessionDir = paths.getSessionDir(userId, sessionId);
        const cwd = projectDir || sessionDir;

        // Ensure session directory exists
        if (!fs.existsSync(cwd)) {
            fs.mkdirSync(cwd, { recursive: true });
        }

        const cmdArgs = this._getCommandArgs(true);

        // Log Claude request
        const logInfo = this._buildLogString(cmdArgs, cwd, prompt, attachments);
        logger.claude(sessionDir, `Command: ${logInfo.cmd}`, 'request');
        logger.claude(sessionDir, `Working dir: ${logInfo.cwd}`, 'request');
        logger.claude(sessionDir, `Prompt: ${logInfo.prompt}`, 'request');

        console.log('\n========== CLAUDE COMMAND ==========');
        console.log('[Claude] Command:', logInfo.cmd);
        console.log('[Claude] Working dir:', logInfo.cwd);
        console.log('[Claude] Prompt:', logInfo.prompt);
        if (logInfo.attachments.length > 0) {
            console.log('[Claude] Attachments:', logInfo.attachments);
        }
        console.log('=====================================\n');

        if (projectDir && !fs.existsSync(projectDir)) {
            logger.error(sessionDir, new Error('Project directory not found'), { projectDir });
            throw new Error('项目目录不存在');
        }

        return this._spawnClaude(cmdArgs, prompt, cwd, {
            onStdout: (text) => {
                logger.claude(sessionDir, text, 'stdout');
                if (onChunk) onChunk(text);
            },
            onStderr: (text) => {
                if (!text.includes('Thinking') && !text.includes('Anthropic')) {
                    logger.claude(sessionDir, text, 'stderr');
                    console.error('[Claude] stderr:', text);
                }
            }
        });
    }

    // Send message with SSE streaming
    sendMessageStream(userId, sessionId, userMessage, attachments = [], projectDir = null, requestId = null) {
        const prompt = this.buildPrompt(userMessage, [], attachments);
        const sessionDir = paths.getSessionDir(userId, sessionId);
        const cwd = projectDir || sessionDir;

        // Ensure session directory exists
        if (!fs.existsSync(cwd)) {
            fs.mkdirSync(cwd, { recursive: true });
        }

        // Use --continue for conversation context (was previously disabled)
        const cmdArgs = this._getCommandArgs(true);

        // Log Claude request
        const logInfo = this._buildLogString(cmdArgs, cwd, prompt, attachments);
        logger.claude(sessionDir, `Command (stream): ${logInfo.cmd}`, 'request');
        logger.claude(sessionDir, `Working dir: ${logInfo.cwd}`, 'request');
        logger.claude(sessionDir, `Prompt: ${logInfo.prompt}`, 'request');

        console.log('\n========== CLAUDE COMMAND (STREAM) ==========');
        console.log('[Claude] Command:', logInfo.cmd);
        console.log('[Claude] Working dir:', logInfo.cwd);
        console.log('[Claude] Prompt:', logInfo.prompt);
        if (logInfo.attachments.length > 0) {
            console.log('[Claude] Attachments:', logInfo.attachments);
        }
        console.log('==============================================\n');

        if (projectDir && !fs.existsSync(projectDir)) {
            logger.error(sessionDir, new Error('Project directory not found'), { projectDir });
            throw new Error('项目目录不存在');
        }

        let fullResponse = '';

        const child = spawn(this.claudePath, cmdArgs, {
            cwd: cwd,
            env: this._getCleanEnv()
        });

        console.log('[Claude] Starting stream...');
        child.stdin.write(prompt);
        child.stdin.end();

        child.stdout.on('data', (data) => {
            const text = data.toString();
            fullResponse += text;
            logger.claude(sessionDir, text, 'stdout');
            process.stdout.write(text);
        });

        child.stderr.on('data', (data) => {
            const text = data.toString();
            if (!text.includes('Thinking') && !text.includes('Anthropic')) {
                fullResponse += text;
                logger.claude(sessionDir, text, 'stderr');
                process.stderr.write(text);
            }
        });

        return {
            stream: child,
            response: new Promise((resolve, reject) => {
                child.on('close', (code) => {
                    console.log('[Claude stream] Closed:', code);
                    logger.claude(sessionDir, `Stream closed with code: ${code}`, 'close');
                    resolve(fullResponse);
                });
                child.on('error', (err) => {
                    logger.error(sessionDir, err, { type: 'stream_error' });
                    reject(err);
                });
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

    // Generate agent profile based on conversation
    async generateAgentProfile(messages) {
        if (!messages || messages.length === 0) {
            return { name: 'Agent', capabilities: '多功能助手' };
        }

        const conversationText = messages.map(m => `${m.role === 'user' ? '用户' : '助手'}: ${m.content}`).join('\n\n');
        const prompt = `请分析以下对话记录，生成一个agent描述。

要求：
1. name: 用2-4个中文字符生成一个简洁的agent名称（如"股票专家"、"小红书运营"）
2. capabilities: 用30-50个中文字符描述这个agent擅长做什么

对话记录：
${conversationText}

请只返回JSON格式，不要其他内容：
{"name": "名称", "capabilities": "描述"}`;

        return new Promise((resolve) => {
            let fullResponse = '';
            let killed = false;

            const claude = spawn(this.claudePath, [
                '--print',
                '--dangerously-skip-permissions'
            ], {
                cwd: this.defaultSessionDir,
                env: { ...process.env }
            });

            const timeout = setTimeout(() => {
                if (!killed) {
                    claude.kill();
                    resolve({ name: 'Agent', capabilities: '多功能助手' });
                }
            }, 30000);

            claude.stdout.on('data', (data) => {
                fullResponse += data.toString();
            });

            claude.on('close', (code) => {
                killed = true;
                clearTimeout(timeout);
                if (code === 0) {
                    try {
                        const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
                        if (jsonMatch) {
                            const result = JSON.parse(jsonMatch[0]);
                            resolve({
                                name: result.name?.substring(0, 30) || 'Agent',
                                capabilities: result.capabilities?.substring(0, 200) || '多功能助手'
                            });
                        } else {
                            resolve({ name: 'Agent', capabilities: '多功能助手' });
                        }
                    } catch (e) {
                        resolve({ name: 'Agent', capabilities: '多功能助手' });
                    }
                } else {
                    resolve({ name: 'Agent', capabilities: '多功能助手' });
                }
            });

            claude.on('error', (err) => {
                killed = true;
                clearTimeout(timeout);
                console.error('[Claude] Error generating agent profile:', err);
                resolve({ name: 'Agent', capabilities: '多功能助手' });
            });

            claude.stdin.write(prompt);
            claude.stdin.end();
        });
    }
}

module.exports = new ClaudeService();
