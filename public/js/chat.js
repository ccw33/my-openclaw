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

        // Show typing indicator only (placeholder will be created on first chunk)
        UI.showTypingIndicator();
        let placeholderId = null;

        try {
            // Send to API with streaming
            const response = await API.streamMessage(sessionId, message, attachmentsToSend);

            if (!response.ok) {
                throw new Error('Failed to send message');
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            let fullContent = '';

            while (true) {
                const { done, value } = await reader.read();

                if (done) break;

                buffer += decoder.decode(value, { stream: true });

                // Process complete SSE messages
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const data = JSON.parse(line.slice(6));

                            if (data.type === 'chunk') {
                                fullContent += data.content;
                                UI.hideTypingIndicator();

                                // Create placeholder on first chunk (to avoid updating historical messages)
                                if (!placeholderId) {
                                    placeholderId = 'ai-response-' + Date.now();
                                    UI.renderPlaceholderMessage('assistant', placeholderId);
                                }

                                // Update placeholder message
                                const placeholderMsg = document.getElementById(placeholderId);
                                if (placeholderMsg) {
                                    const contentDiv = placeholderMsg.querySelector('.message-content');
                                    contentDiv.innerHTML = UI.formatMarkdown(fullContent);
                                    UI.elements.chatMessages.scrollTop = UI.elements.chatMessages.scrollHeight;
                                }
                            } else if (data.type === 'done') {
                                UI.hideTypingIndicator();

                                // Ensure placeholder exists (in case no chunk was received)
                                if (!placeholderId && fullContent) {
                                    placeholderId = 'ai-response-' + Date.now();
                                    UI.renderPlaceholderMessage('assistant', placeholderId);
                                    const placeholderMsg = document.getElementById(placeholderId);
                                    if (placeholderMsg) {
                                        const contentDiv = placeholderMsg.querySelector('.message-content');
                                        contentDiv.innerHTML = UI.formatMarkdown(fullContent);
                                    }
                                }

                                // Refresh sessions list
                                App.loadSessions();

                                // Display agent call chain if exists
                                if (data.agentCalls && data.agentCalls.calls && data.agentCalls.calls.length > 0) {
                                    UI.displayAgentCallChain(data.agentCalls.calls);
                                }
                            } else if (data.type === 'error') {
                                throw new Error(data.error);
                            }
                        } catch (e) {
                            // Skip invalid JSON
                        }
                    }
                }
            }

            // Final cleanup
            UI.hideTypingIndicator();
            UI.setInputEnabled(true);

        } catch (error) {
            console.error('Chat error:', error);
            UI.hideTypingIndicator();
            UI.setInputEnabled(true);

            // Show error message
            UI.renderMessage({
                role: 'assistant',
                content: `抱歉，发生错误：${error.message}`
            });
        }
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
