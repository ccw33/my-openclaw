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

        it('should render .jpg image attachment', () => {
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'Check this jpg',
                attachments: [
                    { filename: 'photo.jpg', path: 'uploads/photo.jpg', size: 2048 }
                ]
            };

            UI.renderMessage(message);

            const thumb = document.querySelector('.attachment-thumb');
            expect(thumb).toBeTruthy();
            expect(thumb.src).toContain('/uploads/photo.jpg');
        });

        it('should render .jpeg image attachment', () => {
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'Check this jpeg',
                attachments: [
                    { filename: 'image.jpeg', path: 'uploads/image.jpeg', size: 3072 }
                ]
            };

            UI.renderMessage(message);

            const thumb = document.querySelector('.attachment-thumb');
            expect(thumb).toBeTruthy();
            expect(thumb.src).toContain('/uploads/image.jpeg');
        });

        it('should render .gif image attachment', () => {
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'Check this gif',
                attachments: [
                    { filename: 'animation.gif', path: 'uploads/animation.gif', size: 4096 }
                ]
            };

            UI.renderMessage(message);

            const thumb = document.querySelector('.attachment-thumb');
            expect(thumb).toBeTruthy();
            expect(thumb.src).toContain('/uploads/animation.gif');
        });

        it('should render .webp image attachment', () => {
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'Check this webp',
                attachments: [
                    { filename: 'picture.webp', path: 'uploads/picture.webp', size: 5120 }
                ]
            };

            UI.renderMessage(message);

            const thumb = document.querySelector('.attachment-thumb');
            expect(thumb).toBeTruthy();
            expect(thumb.src).toContain('/uploads/picture.webp');
        });

        it('should render .bmp image attachment', () => {
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'Check this bmp',
                attachments: [
                    { filename: 'bitmap.bmp', path: 'uploads/bitmap.bmp', size: 6144 }
                ]
            };

            UI.renderMessage(message);

            const thumb = document.querySelector('.attachment-thumb');
            expect(thumb).toBeTruthy();
            expect(thumb.src).toContain('/uploads/bitmap.bmp');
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
            // Verify href attribute has correct URL transformation
            expect(fileLink.href).toContain('/uploads/document.pdf');
        });

        it('should transform URL path from uploads to /uploads', () => {
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'Check this',
                attachments: [
                    { filename: 'test.png', path: 'uploads/test.png', size: 1024 }
                ]
            };

            UI.renderMessage(message);

            const thumb = document.querySelector('.attachment-thumb');
            expect(thumb.src).toContain('/uploads/test.png');
        });

        it('should transform full server path to URL', () => {
            // Test with actual server path format from JSON data
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'Check this',
                attachments: [
                    {
                        filename: 'test.png',
                        path: '/Users/chenchaowen/Desktop/Project/my-openclaw/uploads/user123/filename.png',
                        size: 1024
                    }
                ]
            };

            UI.renderMessage(message);

            const thumb = document.querySelector('.attachment-thumb');
            // Should extract: /uploads/user123/filename.png
            expect(thumb.src).toContain('/uploads/user123/filename.png');
        });

        it('should render multiple attachments', () => {
            UI.elements.chatMessages.innerHTML = '';
            const message = {
                role: 'user',
                content: 'Check these files',
                attachments: [
                    { filename: 'image.png', path: 'uploads/image.png', size: 1024 },
                    { filename: 'document.pdf', path: 'uploads/document.pdf', size: 2048 },
                    { filename: 'photo.jpg', path: 'uploads/photo.jpg', size: 3072 }
                ]
            };

            UI.renderMessage(message);

            const thumbs = document.querySelectorAll('.attachment-thumb');
            const files = document.querySelectorAll('.attachment-file');

            // Should have 2 image thumbnails (png and jpg)
            expect(thumbs.length).toBe(2);
            // Should have 1 file link (pdf)
            expect(files.length).toBe(1);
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
