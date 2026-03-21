// Chat module
const Chat = {
    attachments: [],

    async send(message) {
        if (!App.currentSessionId) {
            await App.createNewSession(message);
        }

        const sessionId = App.currentSessionId;

        // Keep attachments reference before clearing
        const attachmentsToSend = [...this.attachments];

        // Add user message to UI immediately with attachments
        UI.renderMessage({
            role: 'user',
            content: message,
            attachments: attachmentsToSend.map(f => ({
                filename: f.name,
                path: URL.createObjectURL(f)
            }))
        });

        // Clear input and attachments
        UI.clearInput();
        this.attachments = [];
        UI.renderAttachments([]);
        UI.setInputEnabled(false);

        // Show typing indicator
        UI.showTypingIndicator();

        // Create placeholder for streaming response
        const placeholderId = 'ai-response-' + Date.now();
        UI.renderPlaceholderMessage('assistant', placeholderId);
        const placeholderMsg = document.getElementById(placeholderId);
        const contentDiv = placeholderMsg ? placeholderMsg.querySelector('.message-content') : null;

        let fullContent = '';

        // Handle streaming chunk
        const handleChunk = (chunk) => {
            fullContent += chunk;
            if (contentDiv) {
                contentDiv.innerHTML = UI.formatMarkdown(fullContent);
                UI.elements.chatMessages.scrollTop = UI.elements.chatMessages.scrollHeight;
            }
        };

        // Handle completion
        const handleDone = (message, agentCalls) => {
            UI.hideTypingIndicator();
            UI.setInputEnabled(true);

            // Refresh sessions list
            App.loadSessions();

            // Display agent call chain if exists
            if (agentCalls && agentCalls.calls && agentCalls.calls.length > 0) {
                UI.displayAgentCallChain(agentCalls.calls);
            }
        };

        // Handle error
        const handleError = (error) => {
            console.error('Chat error:', error);
            UI.hideTypingIndicator();
            UI.setInputEnabled(true);

            // Show error message
            UI.renderMessage({
                role: 'assistant',
                content: `抱歉，发生错误：${error}`
            });
        };

        // Send to API with streaming callbacks
        API.streamMessage(sessionId, message, attachmentsToSend, handleChunk, handleDone, handleError);
    },

    addAttachment(file) {
        this.attachments.push(file);
        UI.renderAttachments(this.attachments);
    },

    removeAttachment(index) {
        this.attachments.splice(index, 1);
        UI.renderAttachments(this.attachments);
    }
};
