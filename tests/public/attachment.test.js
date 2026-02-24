/**
 * @jest-environment jsdom
 */

// Mock fetch and DOM for UI tests
global.fetch = jest.fn();

// Mock markdownit
window.markdownit = () => ({
    render: (text) => text
});

// Mock DOM setup
const mockDOM = () => {
    document.body.innerHTML = `
        <div id="chat-messages"></div>
        <div id="auth-modal"></div>
        <div id="app"></div>
        <div id="sessions-list"></div>
        <div id="message-input"></div>
        <div id="send-btn"></div>
        <div id="new-chat-btn"></div>
        <div id="logout-btn"></div>
        <div id="chat-title"></div>
        <div id="current-username"></div>
        <div id="delete-session-btn"></div>
        <div id="file-upload"></div>
        <div id="attachments-preview"></div>
    `;
    // Add image preview modal container for testing
    const modal = document.createElement('div');
    modal.id = 'image-preview-modal';
    modal.className = 'image-preview-modal';
    modal.innerHTML = '<img src="" alt="Preview">';
    document.body.appendChild(modal);
};

describe('UI Module - Attachments', () => {
    let UI;

    beforeAll(() => {
        mockDOM();
        const fs = require('fs');
        const path = require('path');
        const uiCode = fs.readFileSync(path.join(__dirname, '../../public/js/ui.js'), 'utf8');

        // Create UI module by executing code in a function and extracting UI
        // The code defines `const UI = {...}`, so we need to extract it
        const wrappedCode = `
            ${uiCode}
            return UI;
        `;
        const createUI = new Function(wrappedCode);
        UI = createUI();
        UI.init();
    });

    beforeEach(() => {
        mockDOM();
        UI.init();
    });

    describe('renderMessage with attachments', () => {
        it('should render image attachment as thumbnail', () => {
            const message = {
                role: 'user',
                content: 'Check this image',
                attachments: [
                    { filename: 'test.png', path: 'uploads/test.png', size: 1024 }
                ]
            };

            UI.renderMessage(message);

            const thumb = document.querySelector('.attachment-thumb');
            expect(thumb).toBeTruthy();
            expect(thumb.src).toContain('/uploads/test.png');
        });

        it('should render file attachment with icon and name', () => {
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'See this file',
                attachments: [
                    { filename: 'document.pdf', path: 'uploads/document.pdf', size: 2048 }
                ]
            };

            UI.renderMessage(message);

            const fileLink = document.querySelector('.attachment-file');
            expect(fileLink).toBeTruthy();
            const fileName = fileLink.querySelector('.file-name');
            expect(fileName.textContent).toBe('document.pdf');
        });

        it('should not render attachments section when no attachments', () => {
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'Just text'
            };

            UI.renderMessage(message);

            const attachments = document.querySelector('.message-attachments');
            expect(attachments).toBeFalsy();
        });
    });

    describe('image preview modal', () => {
        it('should show modal with image on showImagePreview', () => {
            UI.showImagePreview('/uploads/test.png');

            const modal = document.getElementById('image-preview-modal');
            expect(modal.classList.contains('active')).toBe(true);
            expect(modal.querySelector('img').src).toContain('/uploads/test.png');
        });

        it('should hide modal on hideImagePreview', () => {
            // First show the modal
            UI.showImagePreview('/uploads/test.png');
            UI.hideImagePreview();

            const modal = document.getElementById('image-preview-modal');
            expect(modal.classList.contains('active')).toBe(false);
        });
    });
});
