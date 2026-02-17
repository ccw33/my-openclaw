// MyOpenClaw - Frontend Application

class ChatApp {
  constructor() {
    this.conversations = [];
    this.currentConversation = null;
    this.ws = null;
    this.isConnected = false;
    this.isTyping = false;

    this.init();
  }

  async init() {
    this.bindEvents();
    this.connectWebSocket();
    await this.loadConversations();
  }

  bindEvents() {
    // New Chat Button
    document.getElementById('newChatBtn').addEventListener('click', () => {
      this.createNewConversation();
    });

    // Clear Chat Button
    document.getElementById('clearChatBtn').addEventListener('click', () => {
      this.clearCurrentChat();
    });

    // Message Input
    const messageInput = document.getElementById('messageInput');
    messageInput.addEventListener('input', () => {
      this.autoResizeTextarea(messageInput);
    });

    messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });

    // Send Button
    document.getElementById('sendBtn').addEventListener('click', () => {
      this.sendMessage();
    });
  }

  autoResizeTextarea(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
  }

  connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    this.ws.onopen = () => {
      console.log('WebSocket connected');
      this.isConnected = true;
      this.updateConnectionStatus();
    };

    this.ws.onmessage = (event) => {
      this.handleWebSocketMessage(JSON.parse(event.data));
    };

    this.ws.onclose = () => {
      console.log('WebSocket disconnected');
      this.isConnected = false;
      this.updateConnectionStatus();
      // Reconnect after 3 seconds
      setTimeout(() => this.connectWebSocket(), 3000);
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }

  updateConnectionStatus() {
    const statusDot = document.querySelector('.status-dot');
    if (statusDot) {
      statusDot.style.backgroundColor = this.isConnected ? 'var(--success)' : 'var(--error)';
    }
  }

  handleWebSocketMessage(data) {
    switch (data.type) {
      case 'conversation_created':
        this.currentConversation = data.conversation;
        this.loadConversation(data.conversation.id);
        break;

      case 'chunk':
        this.appendToLastMessage(data.content);
        break;

      case 'done':
        this.isTyping = false;
        this.removeTypingIndicator();
        break;

      case 'error':
        this.isTyping = false;
        this.removeTypingIndicator();
        this.showError(data.message);
        break;
    }
  }

  async loadConversations() {
    try {
      const response = await fetch('/api/conversations');
      this.conversations = await response.json();
      this.renderConversationsList();
    } catch (error) {
      console.error('Failed to load conversations:', error);
    }
  }

  async createNewConversation() {
    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const conversation = await response.json();

      this.conversations.unshift(conversation);
      this.currentConversation = conversation;
      this.renderConversationsList();
      this.clearMessages();
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  }

  async loadConversation(id) {
    try {
      const response = await fetch(`/api/conversations/${id}`);
      const conversation = await response.json();

      this.currentConversation = conversation;
      this.renderConversationsList();
      this.renderMessages(conversation.messages);
    } catch (error) {
      console.error('Failed to load conversation:', error);
    }
  }

  async deleteConversation(id, event) {
    event.stopPropagation();

    try {
      await fetch(`/api/conversations/${id}`, {
        method: 'DELETE'
      });

      this.conversations = this.conversations.filter(c => c.id !== id);

      if (this.currentConversation?.id === id) {
        this.currentConversation = null;
        this.clearMessages();
      }

      this.renderConversationsList();
    } catch (error) {
      console.error('Failed to delete conversation:', error);
    }
  }

  renderConversationsList() {
    const list = document.getElementById('conversationsList');

    if (this.conversations.length === 0) {
      list.innerHTML = '<div class="empty-conversations">No conversations yet</div>';
      return;
    }

    list.innerHTML = this.conversations.map(conv => `
      <div class="conversation-item ${this.currentConversation?.id === conv.id ? 'active' : ''}"
           data-id="${conv.id}">
        <span class="conversation-title">${this.escapeHtml(conv.title)}</span>
        <button class="conversation-delete" data-id="${conv.id}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
    `).join('');

    // Bind click events
    list.querySelectorAll('.conversation-item').forEach(item => {
      item.addEventListener('click', () => {
        this.loadConversation(item.dataset.id);
      });
    });

    list.querySelectorAll('.conversation-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.deleteConversation(btn.dataset.id, e);
      });
    });
  }

  clearMessages() {
    const container = document.getElementById('messagesContainer');
    container.innerHTML = `
      <div class="welcome-message" id="welcomeMessage">
        <div class="welcome-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
        </div>
        <h2>Welcome to MyOpenClaw</h2>
        <p>Start a conversation with Claude Code</p>
      </div>
    `;
  }

  renderMessages(messages) {
    const container = document.getElementById('messagesContainer');
    container.innerHTML = '';

    messages.forEach(msg => {
      this.appendMessage(msg.role, msg.content);
    });

    this.scrollToBottom();
  }

  appendMessage(role, content) {
    const container = document.getElementById('messagesContainer');
    const welcomeMessage = document.getElementById('welcomeMessage');
    if (welcomeMessage) {
      welcomeMessage.remove();
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;

    const avatarSvg = role === 'user'
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a10 10 0 1 0 10 10H12V2z"></path><path d="M12 2a10 10 0 0 1 10 10h-10V2z"></path></svg>';

    messageDiv.innerHTML = `
      <div class="message-avatar">${avatarSvg}</div>
      <div class="message-content">${this.formatMessage(content)}</div>
    `;

    container.appendChild(messageDiv);
    this.scrollToBottom();
  }

  appendToLastMessage(content) {
    const container = document.getElementById('messagesContainer');
    const lastMessage = container.querySelector('.message.assistant:last-child');

    if (lastMessage) {
      const contentDiv = lastMessage.querySelector('.message-content');
      contentDiv.innerHTML += this.escapeHtml(content);
      this.scrollToBottom();
    }
  }

  formatMessage(content) {
    // Escape HTML first
    let formatted = this.escapeHtml(content);

    // Format code blocks
    formatted = formatted.replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>');

    // Format inline code
    formatted = formatted.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Format bold
    formatted = formatted.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    // Format italic
    formatted = formatted.replace(/\*([^*]+)\*/g, '<em>$1</em>');

    // Format line breaks
    formatted = formatted.replace(/\n/g, '<br>');

    return formatted;
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  scrollToBottom() {
    const container = document.getElementById('messagesContainer');
    container.scrollTop = container.scrollHeight;
  }

  showTypingIndicator() {
    const container = document.getElementById('messagesContainer');
    const welcomeMessage = document.getElementById('welcomeMessage');
    if (welcomeMessage) {
      welcomeMessage.remove();
    }

    const indicator = document.createElement('div');
    indicator.className = 'message assistant';
    indicator.id = 'typingIndicator';
    indicator.innerHTML = `
      <div class="message-avatar">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 2a10 10 0 1 0 10 10H12V2z"></path>
          <path d="M12 2a10 10 0 0 1 10 10h-10V2z"></path>
        </svg>
      </div>
      <div class="typing-indicator">
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
      </div>
    `;

    container.appendChild(indicator);
    this.scrollToBottom();
  }

  removeTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) {
      indicator.remove();
    }
  }

  showError(message) {
    const container = document.getElementById('messagesContainer');
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = `Error: ${message}`;
    container.appendChild(errorDiv);
    this.scrollToBottom();
  }

  async sendMessage() {
    const input = document.getElementById('messageInput');
    const message = input.value.trim();

    if (!message || this.isTyping) return;

    // Create new conversation if none exists
    if (!this.currentConversation) {
      await this.createNewConversation();
    }

    // Add user message to UI
    this.appendMessage('user', message);
    input.value = '';
    this.autoResizeTextarea(input);

    // Show typing indicator
    this.isTyping = true;
    this.showTypingIndicator();

    // Send via WebSocket
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'chat',
        message: message,
        conversationId: this.currentConversation?.id
      }));
    } else {
      this.isTyping = false;
      this.removeTypingIndicator();
      this.showError('Connection lost. Please try again.');
    }
  }

  async clearCurrentChat() {
    if (!this.currentConversation) return;

    try {
      await fetch(`/api/conversations/${this.currentConversation.id}`, {
        method: 'DELETE'
      });

      this.conversations = this.conversations.filter(c => c.id !== this.currentConversation.id);
      this.currentConversation = null;
      this.clearMessages();
      this.renderConversationsList();
    } catch (error) {
      console.error('Failed to clear chat:', error);
    }
  }
}

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
  window.chatApp = new ChatApp();
});
