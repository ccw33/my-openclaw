// API module
const API = {
    baseUrl: '/api',

    // Auth
    async register(username, password) {
        const res = await fetch(`${this.baseUrl}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        return res.json();
    },

    async login(username, password) {
        const res = await fetch(`${this.baseUrl}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        return res.json();
    },

    async logout() {
        const res = await fetch(`${this.baseUrl}/auth/logout`, {
            method: 'POST'
        });
        return res.json();
    },

    async getMe() {
        const res = await fetch(`${this.baseUrl}/auth/me`);
        if (!res.ok) throw new Error('Not authenticated');
        return res.json();
    },

    // Sessions
    async getSessions() {
        const res = await fetch(`${this.baseUrl}/sessions`);
        return res.json();
    },

    async createSession(firstMessage = null) {
        const res = await fetch(`${this.baseUrl}/sessions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: firstMessage ? JSON.stringify({ firstMessage }) : undefined
        });
        return res.json();
    },

    async getSession(id) {
        const res = await fetch(`${this.baseUrl}/sessions/${id}`);
        return res.json();
    },

    async deleteSession(id) {
        const res = await fetch(`${this.baseUrl}/sessions/${id}`, {
            method: 'DELETE'
        });
        return res.json();
    },

    async updateSessionTitle(id) {
        const res = await fetch(`${this.baseUrl}/sessions/${id}/title`, {
            method: 'PUT'
        });
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        return res.json();
    },

    // Chat
    async sendMessage(sessionId, message, attachments = []) {
        const formData = new FormData();
        formData.append('sessionId', sessionId);
        formData.append('message', message);

        attachments.forEach(file => {
            formData.append('attachments', file);
        });

        const res = await fetch(`${this.baseUrl}/chat/message`, {
            method: 'POST',
            body: formData
        });
        return res.json();
    },

    // Stream chat (SSE)
    async streamMessage(sessionId, message, attachments = [], onChunk, onDone, onError) {
        const formData = new FormData();
        formData.append('sessionId', sessionId);
        formData.append('message', message);

        attachments.forEach(file => {
            formData.append('attachments', file);
        });

        const response = await fetch(`${this.baseUrl}/chat/stream`, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ error: 'Request failed' }));
            onError(error.error || 'Request failed');
            return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            // Parse SSE events
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    try {
                        const data = JSON.parse(line.slice(6));
                        if (data.type === 'chunk') {
                            onChunk(data.content);
                        } else if (data.type === 'done') {
                            onDone(data.message, data.agentCalls);
                        } else if (data.type === 'error') {
                            onError(data.error);
                        }
                    } catch (e) {
                        console.error('SSE parse error:', e);
                    }
                }
            }
        }
    },

    // Agents
    async getAgents() {
        const res = await fetch(`${this.baseUrl}/agents`);
        return res.json();
    },

    async registerAgent(sessionId) {
        const res = await fetch(`${this.baseUrl}/agents`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId })
        });
        return res.json();
    },

    async unregisterAgent(sessionId) {
        const res = await fetch(`${this.baseUrl}/agents/by-session/${sessionId}`, {
            method: 'DELETE'
        });
        return res.json();
    },

    // Agent calls
    async getAgentCalls(sessionId) {
        const res = await fetch(`${this.baseUrl}/sessions/${sessionId}/agent-calls`);
        return res.json();
    }
};
