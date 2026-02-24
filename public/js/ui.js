// UI module
const UI = {
    elements: {},

    init() {
        this.elements = {
            authModal: document.getElementById('auth-modal'),
            authForm: document.getElementById('auth-form'),
            authTitle: document.getElementById('auth-title'),
            authBtn: document.getElementById('auth-btn'),
            authToggle: document.getElementById('toggle-auth'),
            usernameInput: document.getElementById('username'),
            passwordInput: document.getElementById('password'),
            app: document.getElementById('app'),
            sessionsList: document.getElementById('sessions-list'),
            chatMessages: document.getElementById('chat-messages'),
            messageInput: document.getElementById('message-input'),
            sendBtn: document.getElementById('send-btn'),
            newChatBtn: document.getElementById('new-chat-btn'),
            logoutBtn: document.getElementById('logout-btn'),
            chatTitle: document.getElementById('chat-title'),
            currentUsername: document.getElementById('current-username'),
            deleteSessionBtn: document.getElementById('delete-session-btn'),
            fileUpload: document.getElementById('file-upload'),
            attachmentsPreview: document.getElementById('attachments-preview')
        };

        this.initImagePreviewModal();
    },

    // Image preview modal
    initImagePreviewModal() {
        // Check if modal already exists
        if (document.getElementById('image-preview-modal')) {
            return;
        }

        const modal = document.createElement('div');
        modal.id = 'image-preview-modal';
        modal.className = 'image-preview-modal';
        modal.innerHTML = '<img src="" alt="Preview">';
        document.body.appendChild(modal);

        // Close on click
        modal.addEventListener('click', () => this.hideImagePreview());

        // Close on ESC - use named function so it can be removed if needed
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                this.hideImagePreview();
            }
        };
        document.addEventListener('keydown', handleEscape);
    },

    showImagePreview(url) {
        const modal = document.getElementById('image-preview-modal');
        if (modal) {
            modal.querySelector('img').src = url;
            modal.classList.add('active');
        }
    },

    hideImagePreview() {
        const modal = document.getElementById('image-preview-modal');
        if (modal) {
            modal.classList.remove('active');
        }
    },

    showAuthModal() {
        this.elements.authModal.style.display = 'flex';
        this.elements.app.style.display = 'none';
    },

    hideAuthModal() {
        this.elements.authModal.style.display = 'none';
        this.elements.app.style.display = 'flex';
    },

    setAuthMode(isLogin) {
        if (isLogin) {
            this.elements.authTitle.textContent = '登录';
            this.elements.authBtn.textContent = '登录';
            this.elements.authToggle.innerHTML = '还没有账号？<a href="#" id="toggle-auth">注册</a>';
        } else {
            this.elements.authTitle.textContent = '注册';
            this.elements.authBtn.textContent = '注册';
            this.elements.authToggle.innerHTML = '已有账号？<a href="#" id="toggle-auth">登录</a>';
        }
    },

    renderSessions(sessions, agentSessionIds = new Set()) {
        const list = this.elements.sessionsList;
        list.innerHTML = '';

        sessions.forEach(session => {
            const item = document.createElement('div');
            item.className = 'session-item';
            item.dataset.id = session.id;

            const title = document.createElement('span');
            title.className = 'session-title';
            title.textContent = session.title;

            // Agent toggle button
            const agentBtn = document.createElement('button');
            agentBtn.className = 'agent-toggle-btn';
            agentBtn.dataset.sessionId = session.id;
            agentBtn.title = '注册为Agent';
            if (agentSessionIds.has(session.id)) {
                agentBtn.textContent = '🤖';
                agentBtn.classList.add('is-agent');
            } else {
                agentBtn.textContent = '⚪';
            }

            item.appendChild(title);
            item.appendChild(agentBtn);

            if (session.id === App.currentSessionId) {
                item.classList.add('active');
            }

            item.addEventListener('click', (e) => {
                if (!e.target.classList.contains('agent-toggle-btn')) {
                    App.loadSession(session.id);
                }
            });

            list.appendChild(item);
        });
    },

    updateActiveSession(sessionId) {
        const items = this.elements.sessionsList.querySelectorAll('.session-item');
        items.forEach(item => {
            item.classList.remove('active');
            if (item.dataset.id === sessionId) {
                item.classList.add('active');
            }
        });
    },

    clearMessages() {
        this.elements.chatMessages.innerHTML = `
            <div class="welcome-message">
                <h2>欢迎使用 MyOpenClaw</h2>
                <p>开始一个新对话或从左侧选择一个会话</p>
            </div>
        `;
    },

    renderMessage(message) {
        const container = this.elements.chatMessages;
        const div = document.createElement('div');
        div.className = `message ${message.role}`;

        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = message.role === 'user' ? '👤' : '🤖';

        // Create a wrapper to keep content and attachments together
        const contentWrapper = document.createElement('div');
        contentWrapper.className = 'message-content-wrapper';

        const content = document.createElement('div');
        content.className = 'message-content';
        content.innerHTML = this.formatMarkdown(message.content);
        contentWrapper.appendChild(content);

        // Render attachments if present
        if (message.attachments && message.attachments.length > 0) {
            const attachmentsDiv = document.createElement('div');
            attachmentsDiv.className = 'message-attachments';

            message.attachments.forEach(att => {
                // Skip attachments without required properties
                if (!att.path || !att.filename) return;

                // Convert server path to URL path
                // Server path: /Users/.../uploads/userId/filename.png
                // URL path: /uploads/userId/filename.png
                // Also handle blob URLs (from URL.createObjectURL) and relative paths
                let url = att.path;
                if (url.startsWith('blob:')) {
                    // Blob URL - keep as is
                } else if (url.includes('uploads/')) {
                    // Extract everything after 'uploads/'
                    const idx = url.indexOf('uploads/');
                    const relativePath = url.substring(idx);
                    url = '/' + relativePath;
                } else if (url.startsWith('uploads/')) {
                    url = '/' + url;
                }

                const isImage = /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(att.filename);

                if (isImage) {
                    const img = document.createElement('img');
                    img.className = 'attachment-thumb';
                    img.src = url;
                    img.alt = att.filename;
                    img.onclick = () => this.showImagePreview(url);
                    attachmentsDiv.appendChild(img);
                } else {
                    const fileLink = document.createElement('a');
                    fileLink.className = 'attachment-file';
                    fileLink.href = url;
                    // Encode filename for proper download with non-ASCII characters
                    // Use original filename for download attribute (not encoded)
                    fileLink.download = att.filename;

                    // Use DOM methods instead of innerHTML to prevent XSS
                    const fileIcon = document.createElement('span');
                    fileIcon.className = 'file-icon';
                    fileIcon.textContent = '📄';
                    const fileNameSpan = document.createElement('span');
                    fileNameSpan.className = 'file-name';
                    fileNameSpan.textContent = att.filename;
                    fileLink.appendChild(fileIcon);
                    fileLink.appendChild(fileNameSpan);

                    attachmentsDiv.appendChild(fileLink);
                }
            });

            contentWrapper.appendChild(attachmentsDiv);
        }

        div.appendChild(avatar);
        div.appendChild(contentWrapper);

        container.appendChild(div);

        // Scroll to bottom
        container.scrollTop = container.scrollHeight;
    },

    // Render placeholder message with ID for later update
    renderPlaceholderMessage(role, id) {
        const container = this.elements.chatMessages;
        const div = document.createElement('div');
        div.className = `message ${role}`;
        div.id = id;

        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = role === 'user' ? '👤' : '🤖';

        const content = document.createElement('div');
        content.className = 'message-content';
        content.innerHTML = ''; // Empty initially

        div.appendChild(avatar);
        div.appendChild(content);
        container.appendChild(div);

        // Scroll to bottom
        container.scrollTop = container.scrollHeight;
    },

    // Display agent call chain
    displayAgentCallChain(calls) {
        const container = this.elements.chatMessages;

        // Prevent duplicate display
        if (container.querySelector('.agent-call-chain')) {
            return;
        }

        // Build call chain string
        const chain = calls.map(call => call.targetAgent).join(' → ');
        const chainHtml = `
            <div class="agent-call-chain">
                <div class="chain-label">调用链路</div>
                <div class="chain-path">${chain}</div>
            </div>
        `;

        container.insertAdjacentHTML('beforeend', chainHtml);

        // Scroll to bottom
        container.scrollTop = container.scrollHeight;
    },

    showTypingIndicator() {
        const container = this.elements.chatMessages;
        const indicator = document.createElement('div');
        indicator.className = 'message assistant typing';
        indicator.id = 'typing-indicator';

        indicator.innerHTML = `
            <div class="message-avatar">🤖</div>
            <div class="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
            </div>
        `;

        container.appendChild(indicator);
        container.scrollTop = container.scrollHeight;
    },

    hideTypingIndicator() {
        const indicator = document.getElementById('typing-indicator');
        if (indicator) {
            indicator.remove();
        }
    },

    updateLastMessage(content) {
        const messages = this.elements.chatMessages.querySelectorAll('.message.assistant');
        const lastMsg = messages[messages.length - 1];

        if (lastMsg) {
            const contentDiv = lastMsg.querySelector('.message-content');
            contentDiv.innerHTML = this.formatMarkdown(content);
        }
    },

    // Initialize markdown-it with options
    md: null,

    initMarkdown() {
        this.md = window.markdownit({
            html: false,        // Disable HTML tags in source
            linkify: true,     // Auto-convert URL to links
            typographer: true, // Enable smart quotes and dashes
            breaks: true       // Convert \n to <br>
        });
    },

    formatMarkdown(text) {
        if (!text) return '';

        // Initialize markdown-it if not already done
        if (!this.md) {
            this.initMarkdown();
        }

        // Use markdown-it to render
        return this.md.render(text);
    },

    setInputEnabled(enabled) {
        this.elements.messageInput.disabled = !enabled;
        this.elements.sendBtn.disabled = !enabled;
        this.elements.fileUpload.disabled = !enabled;
    },

    clearInput() {
        this.elements.messageInput.value = '';
        this.elements.messageInput.style.height = 'auto';
    },

    renderAttachments(files) {
        const preview = this.elements.attachmentsPreview;
        preview.innerHTML = '';

        files.forEach((file, index) => {
            const item = document.createElement('div');
            item.className = 'attachment-item';
            item.innerHTML = `
                <span>📎 ${file.name}</span>
                <span class="remove" data-index="${index}">✕</span>
            `;
            preview.appendChild(item);
        });

        // Add remove handlers
        preview.querySelectorAll('.remove').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.dataset.index);
                App.removeAttachment(index);
            });
        });
    }
};
