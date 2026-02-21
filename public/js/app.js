// Main App
const App = {
    currentUser: null,
    currentSessionId: null,
    isLoginMode: true,

    async init() {
        UI.init();
        this.bindEvents();
        await this.checkAuth();
    },

    bindEvents() {
        // Auth form
        UI.elements.authForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAuth();
        });

        UI.elements.authToggle.addEventListener('click', (e) => {
            e.preventDefault();
            this.isLoginMode = !this.isLoginMode;
            UI.setAuthMode(this.isLoginMode);
        });

        // New chat
        UI.elements.newChatBtn.addEventListener('click', () => {
            this.createNewSession();
        });

        // Send message
        UI.elements.sendBtn.addEventListener('click', () => {
            this.handleSend();
        });

        UI.elements.messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSend();
            }
        });

        // Auto-resize textarea
        UI.elements.messageInput.addEventListener('input', () => {
            UI.elements.messageInput.style.height = 'auto';
            UI.elements.messageInput.style.height = Math.min(UI.elements.messageInput.scrollHeight, 200) + 'px';
        });

        // File upload
        UI.elements.fileUpload.addEventListener('change', (e) => {
            for (const file of e.target.files) {
                Chat.addAttachment(file);
            }
            e.target.value = ''; // Reset
        });

        // Logout
        UI.elements.logoutBtn.addEventListener('click', () => {
            this.logout();
        });

        // Delete session
        UI.elements.deleteSessionBtn.addEventListener('click', () => {
            if (this.currentSessionId && confirm('确定要删除这个会话吗？')) {
                this.deleteCurrentSession();
            }
        });

        // Menu toggle button - mobile sidebar
        const menuToggleBtn = document.getElementById('menu-toggle-btn');
        const sidebar = document.querySelector('.sidebar');

        if (menuToggleBtn && sidebar) {
            menuToggleBtn.addEventListener('click', () => {
                sidebar.classList.toggle('open');
            });
        }

        // Agent toggle buttons (using event delegation)
        document.addEventListener('click', async (e) => {
            if (e.target.classList.contains('agent-toggle-btn')) {
                e.stopPropagation();
                const sessionId = e.target.dataset.sessionId;
                const isAgent = e.target.classList.contains('is-agent');

                try {
                    if (isAgent) {
                        await API.unregisterAgent(sessionId);
                        e.target.textContent = '⚪';
                        e.target.classList.remove('is-agent');
                    } else {
                        const agent = await API.registerAgent(sessionId);
                        e.target.textContent = '🤖';
                        e.target.classList.add('is-agent');
                    }
                } catch (err) {
                    alert(err.message || '操作失败');
                }
            }
        });

        // Agent center button
        const agentsCenterBtn = document.getElementById('agents-center-btn');
        if (agentsCenterBtn) {
            agentsCenterBtn.addEventListener('click', async () => {
                const modal = document.getElementById('agents-modal');
                const list = document.getElementById('agents-list');

                try {
                    const agents = await API.getAgents();
                    list.innerHTML = '';

                    if (agents.length === 0) {
                        list.innerHTML = '';
                    } else {
                        agents.forEach(agent => {
                            const card = document.createElement('div');
                            card.className = 'agent-card';
                            card.innerHTML = `
                                <h3>${agent.name}</h3>
                                <p>${agent.capabilities}</p>
                                <div class="agent-date">注册于: ${new Date(agent.createdAt).toLocaleDateString()}</div>
                            `;
                            list.appendChild(card);
                        });
                    }

                    modal.classList.add('show');
                } catch (err) {
                    alert(err.message || '加载失败');
                }
            });
        }

        // Close agent modal
        const closeAgentsModal = document.getElementById('close-agents-modal');
        if (closeAgentsModal) {
            closeAgentsModal.addEventListener('click', () => {
                document.getElementById('agents-modal').classList.remove('show');
            });
        }
    },

    async checkAuth() {
        try {
            const user = await API.getMe();
            this.currentUser = user;
            UI.elements.currentUsername.textContent = user.username;
            UI.hideAuthModal();
            await this.loadSessions();
        } catch (error) {
            UI.showAuthModal();
        }
    },

    async handleAuth() {
        const username = UI.elements.usernameInput.value.trim();
        const password = UI.elements.passwordInput.value;

        if (!username || !password) {
            alert('请输入用户名和密码');
            return;
        }

        try {
            let result;
            if (this.isLoginMode) {
                result = await API.login(username, password);
            } else {
                result = await API.register(username, password);
            }

            if (result.error) {
                alert(result.error);
                return;
            }

            this.currentUser = result.user;
            UI.elements.currentUsername.textContent = result.user.username;
            UI.hideAuthModal();
            UI.elements.usernameInput.value = '';
            UI.elements.passwordInput.value = '';
            await this.loadSessions();

        } catch (error) {
            alert('操作失败，请重试');
        }
    },

    async logout() {
        try {
            await API.logout();
            this.currentUser = null;
            this.currentSessionId = null;
            UI.showAuthModal();
            UI.clearMessages();
            UI.elements.sessionsList.innerHTML = '';
        } catch (error) {
            console.error('Logout error:', error);
        }
    },

    async loadSessions() {
        try {
            const sessions = await API.getSessions();
            const agents = await API.getAgents();
            const agentSessionIds = new Set(agents.map(a => a.sessionId));
            UI.renderSessions(sessions, agentSessionIds);
        } catch (error) {
            console.error('Load sessions error:', error);
        }
    },

    async createNewSession(firstMessage = null) {
        try {
            const session = await API.createSession(firstMessage);
            this.currentSessionId = session.id;
            UI.updateActiveSession(session.id);
            UI.clearMessages();
            UI.elements.chatTitle.textContent = session.title || session.projectDir || '新对话';
            await this.loadSessions();
        } catch (error) {
            console.error('Create session error:', error);
        }
    },

    async loadSession(sessionId) {
        try {
            // If there's a current session with messages, generate a new title before switching (non-blocking)
            if (this.currentSessionId && this.currentSessionId !== sessionId) {
                // First check if the current session has messages
                try {
                    const currentSession = await API.getSession(this.currentSessionId);
                    if (currentSession.messages && currentSession.messages.length > 0) {
                        API.updateSessionTitle(this.currentSessionId).then((result) => {
                            if (result && result.title) {
                                this.loadSessions();
                            }
                        }).catch(err => {
                            // Silently ignore errors
                        });
                    }
                } catch (err) {
                    // Silently ignore if we can't get the current session
                }
            }

            const session = await API.getSession(sessionId);
            this.currentSessionId = session.id;
            UI.updateActiveSession(sessionId);
            UI.elements.chatTitle.textContent = session.title;

            // Render messages
            UI.clearMessages();
            if (session.messages && session.messages.length > 0) {
                for (const msg of session.messages) {
                    UI.renderMessage(msg);
                }
            }

            // Load and display agent call chain
            try {
                const agentCalls = await API.getAgentCalls(sessionId);
                if (agentCalls && agentCalls.calls && agentCalls.calls.length > 0) {
                    UI.displayAgentCallChain(agentCalls.calls);
                }
            } catch (err) {
                console.log('No agent calls for this session');
            }
        } catch (error) {
            console.error('Load session error:', error);
        }
    },

    async deleteCurrentSession() {
        if (!this.currentSessionId) return;

        try {
            await API.deleteSession(this.currentSessionId);
            this.currentSessionId = null;
            UI.clearMessages();
            UI.elements.chatTitle.textContent = '新对话';
            await this.loadSessions();
        } catch (error) {
            console.error('Delete session error:', error);
        }
    },

    handleSend() {
        const message = UI.elements.messageInput.value.trim();
        if (!message) return;

        Chat.send(message);
    },

    removeAttachment(index) {
        Chat.removeAttachment(index);
    }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
